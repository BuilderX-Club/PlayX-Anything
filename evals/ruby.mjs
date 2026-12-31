import assert from "node:assert/strict";
import fs from "node:fs";
import { transformSync } from "esbuild";
import { Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const source = fs.readFileSync("examples/canopy-lock/pose.ts", "utf8");
const moduleCode = transformSync(source, {
  format: "esm",
  loader: "ts",
}).code.replace('"three"', JSON.stringify(import.meta.resolve("three")));
const { createPose } = await import(
  "data:text/javascript;base64," + Buffer.from(moduleCode).toString("base64")
);
// Strip only the material references in memory so Node can sample the actual
// skinned meshes, bind transforms and clips without a browser image decoder.
export async function load() {
  const buf = fs.readFileSync("examples/canopy-lock/loop/Ruby.glb");
  const n = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + n));
  json.materials = json.materials.map(() => ({}));
  const stripped = Buffer.from(JSON.stringify(json));
  assert(stripped.length <= n);
  buf.fill(32, 20, 20 + n);
  stripped.copy(buf, 20);
  const gltf = await new GLTFLoader().parseAsync(
    buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length),
    "",
  );
  const { scene, animations } = gltf;
  const animate = createPose(scene, animations);
  const head = scene.getObjectByName("head");
  const neck = scene.getObjectByName("neck");
  const base = head.getWorldQuaternion(new Quaternion());
  const meshes = [];
  scene.traverse((m) => {
    if (m.isSkinnedMesh) meshes.push(m);
  });
  const skin = meshes.sort(
    (a, b) =>
      b.geometry.attributes.position.count -
      a.geometry.attributes.position.count,
  )[0];
  const vert = new Vector3();
  let nose = 0,
    max = -Infinity;
  for (let i = 0; i < skin.geometry.attributes.position.count; i++) {
    const z = skin.geometry.attributes.position.getZ(i);
    if (z > max) {
      max = z;
      nose = i;
    }
  }
  function sample() {
    scene.updateMatrixWorld(true);
    const q = head.getWorldQuaternion(new Quaternion());
    const h = head.getWorldPosition(new Vector3());
    const joint = neck.getWorldPosition(new Vector3());
    const tip = skin
      .getVertexPosition(nose, vert)
      .clone()
      .applyMatrix4(skin.matrixWorld);
    return { rotation: (base.angleTo(q) * 180) / Math.PI, tip, head: h, joint };
  }
  return { animate, sample, animations, skin, meshes, scene };
}
