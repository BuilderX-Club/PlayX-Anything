// A plain round stand that turns slowly under one 3D part.
import * as THREE from "three";
import type { Part, Spot, Stage } from "./parts.js";

export function turntable(
  stage: Stage,
  // The room the part takes, in its own metres. The stand lies under it.
  box: THREE.Box3,
  // Degrees the eye looks down from, where it starts, and how far it turns each second.
  // own means the part brings its own lights.
  { above = 16, from = 30, turn = 9, own = false } = {},
) {
  const renderer = new THREE.WebGLRenderer({
    canvas: stage.canvas,
    antialias: true,
    alpha: true,
  });
  const gl = renderer.getContext(),
    info = gl.getExtension("WEBGL_debug_renderer_info");
  const software = /swiftshader|llvmpipe|softpipe|software/i.test(
    String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)),
  );
  renderer.setSize(stage.width, stage.height, false);
  renderer.shadowMap.enabled = !software;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(
      28,
      stage.width / stage.height,
      0.1,
      500,
    ),
    size = box.getSize(new THREE.Vector3()),
    middle = box.getCenter(new THREE.Vector3()),
    round = (size.x + size.z) / 4;
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(round * 1.14, round * 1.18, size.y * 0.03, 96),
    new THREE.MeshLambertMaterial({ color: "#59617a" }),
  );
  stand.position.set(middle.x, box.min.y - size.y * 0.015, middle.z);
  stand.receiveShadow = true;
  scene.add(stand);
  if (!own) {
    const key = new THREE.DirectionalLight("#fff4e0", 2.6),
      reach = Math.max(round, size.y);
    key.position
      .copy(middle)
      .add(new THREE.Vector3(-1, 1.5, 1).multiplyScalar(reach * 2));
    key.target.position.copy(middle);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, {
      left: -reach * 1.5,
      right: reach * 1.5,
      top: reach * 1.5,
      bottom: -reach * 1.5,
      far: reach * 8,
    });
    key.shadow.normalBias = 0.02;
    scene.add(
      key,
      key.target,
      new THREE.HemisphereLight("#cfe0ff", "#4a4038", 1.1),
    );
  }
  const tilt = (above * Math.PI) / 180,
    half = Math.tan((camera.fov * Math.PI) / 360),
    target = middle.clone();
  // The stand is round, so what fits from one side fits at every turn.
  const rim = [box.min.y - size.y * 0.03, box.max.y].flatMap((y) =>
    Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return new THREE.Vector3(
        Math.sin(a) * round * 1.18,
        y - middle.y,
        Math.cos(a) * round * 1.18,
      );
    }),
  );
  let far = round * 3,
    rise = 0;
  for (let i = 0; i < 24; i++) {
    let wide = 0,
      low = 9,
      high = -9;
    for (const { x, y, z } of rim) {
      // Right, up and away from an eye that looks down by tilt.
      const up = (y - rise) * Math.cos(tilt) - z * Math.sin(tilt),
        away = far - z * Math.cos(tilt) - (y - rise) * Math.sin(tilt);
      wide = Math.max(wide, Math.abs(x) / away / half / camera.aspect);
      low = Math.min(low, up / away / half);
      high = Math.max(high, up / away / half);
    }
    rise += ((low + high) / 2) * half * far;
    far *= 1 + (Math.max(wide, (high - low) / 2) / 0.94 - 1) * 0.8;
  }
  target.y += rise;
  const aim = (seconds: number) => {
    const a = ((from + turn * seconds) * Math.PI) / 180;
    camera.position.set(
      target.x + Math.sin(a) * Math.cos(tilt) * far,
      target.y + Math.sin(tilt) * far,
      target.z + Math.cos(a) * Math.cos(tilt) * far,
    );
    camera.lookAt(target);
    camera.updateMatrixWorld();
  };
  aim(0);
  const p = new THREE.Vector3();
  return {
    renderer,
    scene,
    camera,
    software,
    // Where a point of the part is in the picture.
    spot(x: number, y: number, z: number): Spot {
      p.set(x, y, z).project(camera);
      return [((p.x + 1) / 2) * stage.width, ((1 - p.y) / 2) * stage.height];
    },
    // Games often build all their trees at once, and root them deep in the ground. This
    // hides whatever lies outside the box.
    only(...roots: THREE.Object3D[]) {
      // Eight walls and a floor. Neighbours mostly show in the corners of a square.
      const walls = Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4,
          way = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)),
          reach =
            i % 2
              ? round
              : (Math.abs(way.x) * size.x + Math.abs(way.z) * size.z) / 2;
        return new THREE.Plane(way.clone().negate(), way.dot(middle) + reach);
      });
      walls.push(new THREE.Plane(new THREE.Vector3(0, 1, 0), -box.min.y));
      for (const root of roots)
        root.traverse((node) => {
          if (!(node instanceof THREE.Mesh)) return;
          for (const m of [node.material].flat() as THREE.Material[])
            Object.assign(m, { clippingPlanes: walls, clipShadows: true });
        });
    },
    // tick moves what moves by itself. marks say where things are.
    part(marks: Part["marks"] = {}, tick?: (seconds: number) => void): Part {
      return {
        marks,
        draw(seconds) {
          aim(seconds);
          tick?.(seconds);
          renderer.render(scene, camera);
        },
      };
    },
  };
}
