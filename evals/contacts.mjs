import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import { Vector3 } from "three";
import { load } from "./ruby.mjs";
import { motionKit } from "../skills/playx-anything/assets/motion.js";
import {
  contactReport,
  run,
} from "../skills/playx-anything/scripts/quality.mjs";
import { readRelease } from "../skills/playx-anything/scripts/evidence.mjs";
import { readInput, inspect } from "../src/core.js";
import { seal } from "../src/offline.js";
import { digest } from "../skills/playx-anything/scripts/project.mjs";

// The same relative-coordinate check works on a held prop and a planted foot.
// The example-specific adapter owns scale, active intervals and tolerances.
export function toolSamples(miss = false) {
  const kit = motionKit({ seed: 17 }),
    grip = [18, 7];
  return {
    unit: "px",
    tracks: [
      {
        name: "tool",
        tolerance: 0.5,
        samples: Array.from({ length: 24 }, (_, i) => {
          const anchor = [40 + i * 1.8, 58 + Math.cos(i / 7) * 4];
          const prop = kit.attach(anchor, grip, i / 15, 1 + i * 0.01);
          return {
            time: i / 60,
            point: prop.at(miss && i === 12 ? [18, 10] : grip),
            anchor,
            active: i > 2 && i < 20,
          };
        }),
      },
    ],
  };
}
export async function footSamples() {
  const code = buildSync({
    entryPoints: ["examples/canopy-lock/valley/land.ts"],
    bundle: true,
    format: "esm",
    write: false,
  }).outputFiles[0].text;
  const { Explore } = await import(
    "data:text/javascript;base64," + Buffer.from(code).toString("base64")
  );
  const { scene, meshes, animate } = await load();
  const lowest = new Map();
  for (const mesh of meshes) {
    const { position, skinWeight, skinIndex } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++)
      for (let j = 0; j < 4; j++) {
        if (skinWeight.getComponent(i, j) <= 0.5) continue;
        const name = mesh.skeleton.bones[skinIndex.getComponent(i, j)].name;
        if (!name.startsWith("digit_")) continue;
        const id = name.slice(6, 8),
          y = position.getY(i);
        if (!lowest.has(id) || lowest.get(id).y > y)
          lowest.set(id, { mesh, i, y });
      }
  }
  if (lowest.size !== 4) throw Error("Expected four contact points");
  const tracks = [];
  scene.scale.setScalar(1.62);
  for (const [index, mode] of ["idle", "walk", "run"].entries()) {
    const g = new Explore();
    g.x = 0.8;
    g.z = -8;
    g.yaw = Math.PI;
    g.facing = 0;
    const records = Array.from(lowest, ([leg, point]) => ({
      point,
      name: mode + "-" + leg,
      anchor: null,
      samples: [],
    }));
    for (let i = 0; i < 240; i++) {
      g.tick(0, mode === "idle" ? 0 : 1, mode === "run", []);
      scene.position.set(g.x, g.y, g.z);
      animate(
        index * 4 + i / 60,
        g.motion / ((0.061 / 0.62) * 1.62),
        g.striding,
        0,
      );
      scene.updateMatrixWorld(true);
      if (i < 60) continue;
      for (const r of records) {
        const { mesh, i: vertex } = r.point;
        const v = mesh
          .getVertexPosition(vertex, new Vector3())
          .applyMatrix4(mesh.matrixWorld);
        const point = [v.x * 1000, v.y * 1000, v.z * 1000],
          active = Math.abs(v.y - g.y) < 0.0001;
        if (!active || !r.anchor) r.anchor = [point[0], g.y * 1000, point[2]];
        r.samples.push({ time: i / 60, point, anchor: r.anchor, active });
      }
    }
    for (const { name, samples } of records) tracks.push({ name, samples });
  }
  return { unit: "mm", tracks };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href
) {
  const [dir, out] = process.argv.slice(2);
  const release = readRelease(dir);
  const file = fs.readFileSync("examples/canopy-lock/index.html");
  const sealed = seal(inspect(readInput("index.html", file)));
  if (
    release.id !== "canopy-lock" ||
    release.variant !== "valley" ||
    !file.includes(
      fs.readFileSync("examples/canopy-lock/loop/Ruby.glb").toString("base64"),
    ) ||
    digest(sealed.archive) !== release.archive
  )
    throw Error("Rebuild the current valley before sampling");
  const spec = await footSamples();
  spec.key = release.key;
  const fileName = out + ".json";
  fs.writeFileSync(fileName, JSON.stringify(spec), { flag: "wx" });
  console.log(run(["motion", dir, fileName, out]).result);
  console.log("Separate tool grip fixture", contactReport(toolSamples()));
}
