// Parts of the meadow, each alone on a stand. Only playx breakdown reads this file.
import * as THREE from "three";
import { daylight, shareWave } from "playx/vista";
import { Wave } from "playx/walk";
import { turntable } from "playx/breakdown/three";
import type { Parts, Stage } from "playx/breakdown";
import { openAir, sun } from "./paint";
import { grove, hill, rocks } from "./place";
import { stones } from "./stone";
import { trees } from "./tree";

// The meadow's own sun and air, long after the change came by.
function open(stage: Stage, box: THREE.Box3, above: number) {
  const room = turntable(stage, box, { own: true, above });
  const wave = new Wave(1, 1);
  wave.time = 60;
  const shared = shareWave(wave);
  shared.sync();
  const air = openAir(shared, room.software, 1);
  const day = daylight(room.scene, {
    sun: "#ffffff",
    strength: 1,
    toward: sun.clone().multiplyScalar(40).toArray(),
    sky: "#ffffff",
    ground: "#8a8f80",
    fill: 1,
    span: box.getSize(new THREE.Vector3()).length() * 0.7,
    map: 2048,
    shadows: !room.software,
  });
  day.follow(box.getCenter(new THREE.Vector3()));
  return { ...room, air };
}
const around = (x: number, z: number, r: number, low: number, high: number) =>
  new THREE.Box3(
    new THREE.Vector3(x - r, low, z - r),
    new THREE.Vector3(x + r, high, z + r),
  );

type Look = { above: number; high: number; wide: number };
// trees() grows every tree of the meadow in two meshes. The stand shows one of them.
function plant(
  stage: Stage,
  t: (typeof grove)[number],
  { above, high, wide }: Look,
) {
  const foot = hill(t.x, t.z);
  const room = open(stage, around(t.x, t.z, wide, foot, foot + high), above);
  const all = trees(room.air);
  room.only(...all);
  room.scene.add(...all);
  // The round masses its leaves sit on, heart first: where each is and how far it reaches.
  const { foot: root, mass, spray } = all[1].geometry.attributes;
  const masses = new Map<
    string,
    { x: number; y: number; z: number; r: number }
  >();
  for (let i = 0; i < mass.count; i++) {
    if (root.getX(i) !== Math.fround(t.x)) continue;
    const [x, y, z] = [mass.getX(i), mass.getY(i), mass.getZ(i)],
      key = [x, y, z].join(),
      r = Math.hypot(spray.getX(i), spray.getZ(i));
    const m = masses.get(key) ?? { x, y, z, r };
    m.r = Math.max(m.r, r);
    masses.set(key, m);
  }
  const at = (x: number, y: number, z: number) =>
    room.spot(t.x + x, foot + y, t.z + z);
  const tick = (seconds: number) =>
    void (room.air.uniforms.time.value = seconds);
  return { ...room, at, tick, masses: [...masses.values()] };
}

export const parts: Parts = {
  tree(stage) {
    const room = plant(stage, grove[3], { above: 9, high: 12.4, wide: 4.5 });
    return room.part(
      {
        sun: () =>
          [7.4, 4.1].map((far) =>
            room.at(sun.x * far, 6.2 + sun.y * far, sun.z * far),
          ),
      },
      room.tick,
    );
  },
  crown(stage) {
    const room = plant(stage, grove[3], { above: 42, high: 9.5, wide: 4.5 });
    const ring = room.masses.slice(1, 1 + stage.number);
    return room.part(
      { ring: () => ring.map((m) => room.at(m.x, m.y + 1, m.z)) },
      room.tick,
    );
  },
  pine(stage) {
    const room = plant(stage, grove[5], { above: 8, high: 12, wide: 3.4 });
    // A tier sits around the trunk. Its edge is the outline.
    const tiers = room.masses.filter((m) => !m.x && !m.z),
      side = new THREE.Vector3();
    return room.part(
      {
        outline() {
          side.setFromMatrixColumn(room.camera.matrixWorld, 0);
          return tiers.map(({ y, r }) =>
            room.at(side.x * r * 1.9, y, side.z * r * 1.9),
          );
        },
      },
      room.tick,
    );
  },
  stone(stage) {
    const k = rocks[1],
      foot = hill(k.x, k.z);
    const room = open(
      stage,
      around(k.x, k.z, k.r * 1.1, foot, k.top * 1.5),
      22,
    );
    // stones() makes every stone of the meadow. This one is the first of its kind.
    const mesh = stones(room.air)[1];
    mesh.count = 1;
    room.only(mesh);
    room.scene.add(mesh);
    // The highest point of the rock as it was really cut.
    const seat = new THREE.Matrix4(),
      shape = mesh.geometry.attributes.position,
      v = new THREE.Vector3();
    mesh.getMatrixAt(0, seat);
    let top = -99;
    for (let i = 0; i < shape.count; i++)
      top = Math.max(top, v.fromBufferAttribute(shape, i).applyMatrix4(seat).y);
    return room.part({
      top: () =>
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a, b]) =>
          room.spot(k.x + a * k.r * 0.8, top, k.z + b * k.r * 0.8),
        ),
      crown: () => [room.spot(k.x, top, k.z)],
    });
  },
};
