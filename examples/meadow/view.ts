// Puts the parts together: light, a camera that follows, the seed, and what moves every frame.
import * as THREE from "three";
import {
  daylight,
  groundUnder,
  openView,
  overlay,
  shareWave,
  showSights,
} from "playx/vista";
import { clamp } from "playx/walk";
import { chimes, grove, inside, seed, summit, rings, draught } from "./place";
import type { Journey } from "./rules";
import { DISTANCE, openAir, sun } from "./paint";
import { blots, land } from "./land";
import { grass } from "./grass";
import { trees } from "./tree";
import { stones } from "./stone";
import { flowers } from "./flower";
import { waterfall } from "./cliff";
import { water } from "./water";
import { hall } from "./gray";
import { drift } from "./drift";
import { sky } from "./sky";
import { traveller } from "./hero";
import { marks } from "./marks";

export async function createView(canvas: HTMLCanvasElement, j: Journey) {
  const view = openView(canvas);
  const { renderer, software } = view;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 480);
  const day = daylight(scene, {
    sun: "#ffffff",
    strength: 1,
    toward: sun.clone().multiplyScalar(46).toArray(),
    sky: "#ffffff",
    ground: "#8a8f80",
    fill: 1,
    span: 23,
    map: 2048,
    shadows: !software,
  });
  const wave = shareWave(j.wave);
  const phone = matchMedia("(pointer: coarse)").matches;
  const air = openAir(wave, software, software ? 0.14 : phone ? 0.6 : 1);
  const { uniforms } = air;
  uniforms.blots.value = blots();
  const hero = await traveller(air);

  const meadow = new THREE.Group(),
    gray = new THREE.Group();
  const near = grass(air, {
    tufts: 13000,
    blades: 7,
    rows: 3,
    span: 36,
    wide: 0.18,
    thick: 0.02,
    tall: 0.56,
    from: 0,
    to: 20,
  });
  const far = grass(air, {
    tufts: 11000,
    blades: 6,
    rows: 1,
    span: 104,
    wide: 0.44,
    thick: 0.056,
    tall: 0.6,
    from: 14,
    to: 58,
  });
  const bloom = flowers(air);
  const signs = marks(air);
  meadow.add(
    land(air),
    near.mesh,
    far.mesh,
    ...trees(air),
    ...stones(air),
    bloom.mesh,
    ...water(air),
    ...waterfall(air),
    ...drift(air),
  );
  gray.add(...hall(air));
  scene.add(sky(air), meadow, gray);
  overlay(meadow, {
    name: "distance",
    uniforms,
    head: air.head,
    body: DISTANCE,
  });
  scene.add(signs.mesh, hero.mesh);

  // The seed floats over its block and breathes. Touched, it sinks into the ground.
  const kernel = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.15, 4).scale(0.8, 1.2, 0.8),
    new THREE.MeshBasicMaterial({ color: "#d9ff6a" }),
  );
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { glow: { value: 1 } },
      vertexShader: `varying vec2 at;void main(){at=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform float glow;varying vec2 at;
void main(){float d=length(at);gl_FragColor=vec4(vec3(.72,.95,.28)*glow*(pow(max(0.,1.-d),2.4)*.8+.12*smoothstep(.06,0.,abs(d-.72))),1.);}`,
    }),
  );
  const mark = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.26, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#f6ffcf" }),
  );
  scene.add(kernel, halo, mark);

  const box = (x: number, y: number, z: number, w: number, h: number) =>
    new THREE.Box3(
      new THREE.Vector3(x - w, y, z - w),
      new THREE.Vector3(x + w, y + h, z + w),
    );
  const [first] = grove;
  showSights(
    canvas,
    camera,
    j,
    {
      // The seed with the ring of light around it.
      seed: box(seed.x, 0.73, seed.z, 0.65, 1.3),
      tree: box(first.x, 0, first.z, 2.8, 8),
      summit: box(summit.x, summit.top - 8, summit.z, summit.r, 12),
      ...Object.fromEntries(
        chimes.map((c, i) => ["chime" + (i + 1), box(c.x, c.y, c.z, 0.6, 2.4)]),
      ),
      ring: box(rings[0].x, rings[0].y - 1.7, rings[0].z, 1.2, 3.4),
      draught: box(draught.x, 3, draught.z, 2, 30),
    },
    (x, z) => j.ground(x, z),
  );

  // The camera hangs behind the traveller on an arm that shortens before walls and hills.
  const pivot = new THREE.Vector3(j.x, j.y + 1.3, j.z),
    arm = new THREE.Vector3(),
    at = new THREE.Vector3();
  let long = 4.8,
    want = 4.8,
    wide = 0,
    frames = 0,
    last = 0,
    slow = 0;
  return {
    // Measured on screen, with room for a finger when the seed is far and small.
    onSeed(x: number, y: number) {
      if (j.wave.time >= 0) return false;
      const area = canvas.getBoundingClientRect();
      at.copy(kernel.position).project(camera);
      const px = ((at.x + 1) / 2) * area.width + area.left - x,
        py = ((1 - at.y) / 2) * area.height + area.top - y;
      return at.z < 1 && Math.hypot(px, py) < 40;
    },
    pick: (x: number, y: number) =>
      groundUnder(camera, canvas, x, y, (a, b) => j.floor(a, b), 70),
    // Where to draw the ring of breath, in page pixels.
    beside() {
      at.set(j.x, j.y + 1.5, j.z).project(camera);
      return {
        x: ((at.x + 1) / 2) * canvas.clientWidth,
        y: ((1 - at.y) / 2) * canvas.clientHeight,
      };
    },
    // Once for every step of the clock, so a replay moves as a player's screen does.
    step() {
      hero.step(j);
      const { mode } = j;
      pivot.x = j.x;
      pivot.z = j.z;
      pivot.y += (j.y + 1.3 - pivot.y) * (mode === "foot" ? 0.18 : 0.3);
      if (Math.abs(pivot.y - j.y) > 6) pivot.y = j.y + 1.3;
      want =
        mode === "glide"
          ? 7.4
          : mode === "climb"
            ? 6.2
            : j.wave.time < 0
              ? 4.4
              : 5.2;
      wide += ((mode === "glide" ? 1 : 0) - wide) * 0.04;
      // Forward is the way the picture looks, so the arm points the other way.
      arm.set(
        -Math.sin(j.yaw) * Math.cos(j.pitch),
        -Math.sin(j.pitch),
        Math.cos(j.yaw) * Math.cos(j.pitch),
      );
      let free = want;
      for (let s = 0.6; s <= want; s += 0.3) {
        at.copy(pivot).addScaledVector(arm, s);
        if (!inside(at.x, at.z, at.y)) continue;
        free = Math.max(0.9, s - 0.5);
        break;
      }
      long += (free - long) * (free < long ? 0.35 : 0.06);
    },
    render(now: number, calm: boolean) {
      // A device that cannot keep up gets half the grass, once.
      const took = now - last;
      last = now;
      if (slow < 90 && j.wave.time > 6) {
        slow = took > 0.026 ? slow + 1 : Math.max(0, slow - 2);
        if (slow === 90) for (const field of [near, far]) field.thin(0.5);
      }
      const aspect = view.fit();
      // An upright screen keeps the tree and the cliff in the picture and shows more sky.
      camera.fov =
        clamp((Math.atan(Math.tan(0.42) / aspect) * 360) / Math.PI, 50, 72) +
        wide * 6;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      camera.position.copy(pivot).addScaledVector(arm, long);
      camera.position.y = Math.max(
        camera.position.y,
        j.ground(camera.position.x, camera.position.z) + 0.45,
      );
      camera.rotation.set(j.pitch, -j.yaw, 0, "YXZ");
      day.follow(at.set(j.x, j.y, j.z));
      wave.sync();
      uniforms.time.value = now;
      uniforms.windy.value = calm ? 0 : 1;
      uniforms.feet.value.set(j.x, j.y, j.z);
      near.move(camera.position, j.yaw);
      far.move(camera.position, j.yaw);
      bloom.tend(j);
      signs.move(j, now, calm);
      const t = j.wave.time;
      // Unseen things are drawn in the first frames too, so their shaders are ready when the
      // change sets off.
      frames++;
      meadow.visible = signs.mesh.visible = t >= 0 || frames < 4;
      gray.visible = t < 5;
      const sink = clamp(t / 0.5),
        breath = calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 2.1);
      kernel.visible = sink < 1;
      kernel.position.set(
        seed.x,
        1.38 + breath * 0.06 - sink * sink * 1.5,
        seed.z,
      );
      kernel.rotation.y = calm ? 0 : now * 0.8;
      halo.position.copy(kernel.position);
      halo.visible = t < 1.4;
      halo.scale.setScalar(t < 0 ? 1.8 + breath * 0.3 : 1.9 + t * 9);
      halo.material.uniforms.glow.value =
        t < 0 ? 0.75 + breath * 0.25 : Math.max(0, 1 - t / 1.4);
      mark.visible = !!j.target;
      if (j.target)
        mark.position.set(
          j.target.x,
          j.floor(j.target.x, j.target.z) + 0.05,
          j.target.z,
        );
      view.paint(() => renderer.render(scene, camera));
    },
  };
}
