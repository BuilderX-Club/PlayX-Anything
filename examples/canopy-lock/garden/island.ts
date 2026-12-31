import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { creature } from "./creature";
import { pigments } from "./glass";
import { walkTicks, bloomTicks, type Journey } from "./rules";
const pi = Math.PI;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const ease = (x: number) => x * x * (3 - 2 * x);
const pos = (a: number, r: number, y: number) =>
  v(Math.sin(a) * r, y, Math.cos(a) * r);
const tones = [
  ["#6c1b34", "#df3351", "#ff9582", "#ffdcac"],
  ["#192962", "#4053ce", "#a798ff", "#e8e8ff"],
  ["#82301a", "#ec7d17", "#ffbe41", "#fff1b8"],
  ["#194634", "#348c4c", "#aad652", "#f8f2ae"],
].map((row) => row.map((s) => new T.Color(s).convertLinearToSRGB()));

export function island(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-8, 8, 6, -6, 0.1, 100);
  const map = new T.Group();
  scene.add(map);
  let seed = 7634;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const tiles: T.BufferGeometry[] = [];
  // One merged mesh, with pigment strength stored per vertex. Lighting and the
  // moving colour front stay continuous across terrain, plants, architecture and water.
  function add(geo: T.BufferGeometry, p: T.Vector3, tone: number, yaw = 0) {
    const raw = geo.index ? geo.toNonIndexed() : geo;
    raw.rotateY(yaw);
    raw.translate(p.x, p.y, p.z);
    raw.deleteAttribute("uv");
    raw.setAttribute(
      "shade",
      new T.BufferAttribute(
        new Float32Array(raw.attributes.position.count).fill(tone),
        1,
      ),
    );
    tiles.push(raw);
  }
  const cyl = (
    p: T.Vector3,
    r: number,
    b: number,
    h: number,
    tone: number,
    n = 24,
  ) => add(new T.CylinderGeometry(r, b, h, n), p, tone);
  const orb = (p: T.Vector3, r: number, h: number, tone: number) =>
    add(new T.IcosahedronGeometry(1, 1).scale(r, h, r), p, tone);
  const box = (
    p: T.Vector3,
    x: number,
    y: number,
    z: number,
    tone: number,
    angle = 0,
  ) => add(new T.BoxGeometry(x, y, z), p, tone, angle);
  const ground = (a: number, r: number) => pos(a, r, 0.13);
  cyl(v(0, -0.66, 0), 5.55, 4.45, 1.05, 0.55, 80);
  cyl(v(0, -0.84, 0), 5.3, 5.2, 0.075, 2.15, 80);
  cyl(v(0, -0.27, 0), 5.59, 5.44, 0.27, 1.37, 80);
  cyl(v(0, -0.088, 0), 5.45, 5.49, 0.17, 1.92, 80);
  cyl(v(0, -0.008, 0), 4.67, 4.72, 0.115, 1.24, 80);
  cyl(v(0, 0.035, 0), 3.79, 3.86, 0.108, 2.8, 84);
  cyl(v(0, 0.08, 0), 2.7, 2.76, 0.105, 1.48, 84);
  // Terraced banks of the tea garden; leave a walking lane between them.
  for (let j = 0; j < 88; j++) {
    const a = (j * pi) / 44;
    box(pos(a, 3.25, 0.096), 0.202, 0.018, 0.79, 2.57 + rnd() * 0.3, a);
    if (j % 22 < 3 || j % 22 > 19) continue;
    for (const r of [1.95, 2.32, 4.09, 4.5, 4.94]) {
      const height = (r > 4 ? 0 : 0.1) + rnd() * 0.18;
      orb(
        pos(a + rnd() * 0.05, r, 0.14 + height),
        0.19 + rnd() * 0.13,
        0.16 + rnd() * 0.2,
        0.66 + 0.99 * rnd(),
      );
    }
  }
  // Pool with seams, granite shore, and a humped footbridge.
  cyl(v(0, 0.1, 0), 1.96, 2.05, 0.1, 1.96, 64);
  for (let j = 0; j < 44; j++) {
    const a = j * 2.4,
      r = 0.38 + rnd() * 1.58;
    box(pos(a, r, 0.157), 0.12 + rnd() * 0.21, 0.008, 0.026, 2.62);
  }
  for (let j = 0; j < 17; j++) {
    const t = j / 16,
      x = (t - 0.5) * 4.45,
      y = 0.22 + 0.42 * Math.sin(t * pi);
    box(v(x, y, 0.29), 0.26, 0.11, 0.72, 2.61);
    if (j % 2 === 0)
      for (const side of [-0.08, 0.66])
        cyl(v(x, y + 0.16, side), 0.036, 0.047, 0.4, 0.21, 8);
    if (j < 16)
      for (const side of [-0.08, 0.66]) {
        const slope = 0.42 * (Math.sin(((j + 1) * pi) / 16) - Math.sin(t * pi));
        add(
          new T.BoxGeometry(0.32, 0.06, 0.075).rotateZ(Math.atan2(slope, 0.28)),
          v(x + 0.14, y + 0.35 + slope / 2, side),
          0.28,
        );
      }
  }
  function tree(a: number, r: number, h: number) {
    const p = ground(a, r);
    cyl(p.clone().add(v(0, h * 0.36, 0)), 0.028, 0.064, h * 0.74, 0.12, 9);
    for (let i = 0; i < 3; i++)
      orb(
        p
          .clone()
          .add(
            v(
              0.12 * Math.cos(i * 2.06) * h,
              (0.73 + i * 0.096) * h,
              0.11 * Math.sin(i * 2.06) * h,
            ),
          ),
        h * (0.22 + i * 0.021),
        h * (0.22 + i * 0.025),
        0.54 + i * 0.42 + rnd() * 0.36,
      );
  }
  for (let i = 0; i < 33; i++) {
    const a = rnd() * pi * 2;
    if (Math.abs(Math.sin(a * 2)) > 0.39)
      tree(a, 4.32 + rnd() * 0.81, 0.55 + rnd() * 1.05);
  }
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.42,
      z = -1.57 - 0.18 * rnd(),
      h = 0.6 + 1.4 * rnd();
    orb(v(x, 0.22, z), 0.55, h, 0.74 + rnd());
  }
  // Pavilion with broad eaves, columns and a warm paper lantern.
  for (const x of [-0.48, 0.48])
    for (const z of [-1.35, -0.65])
      cyl(v(x, 0.97, z), 0.06, 0.067, 1.55, 0.32, 10);
  box(v(0, 0.46, -1), 1.25, 0.26, 1, 2.58);
  box(v(0, 1.65, -1), 1.32, 0.13, 1.19, 2.68);
  for (let i = 0; i < 2; i++) {
    const y = 1.76 + i * 0.49;
    const scale = 1 - i * 0.26;
    add(
      new T.CylinderGeometry(0.84 * scale, 1.38 * scale, 0.15, 4).rotateY(
        pi / 4,
      ),
      v(0, y, -1),
      0.34,
    );
    add(
      new T.CylinderGeometry(0.22 * scale, 0.94 * scale, 0.4, 4).rotateY(
        pi / 4,
      ),
      v(0, y + 0.23, -1),
      1.22,
    );
  }
  cyl(v(0, 2.76, -1), 0.008, 0.1, 0.41, 2.04);
  orb(v(0, 1.48, -0.3), 0.13, 0.19, 3.1);
  // Tiny teacups mark the four destinations. Their flags retain a colour key.
  // Leaf rosettes, flowers and little stepping stones interrupt the tea rows.
  for (let i = 0; i < 94; i++) {
    const a = i * 2.4;
    if (Math.abs(Math.sin(2 * a)) < 0.3) continue;
    const p = pos(a, i % 2 === 0 ? 4.94 : 4.12, 0.34 + rnd() * 0.16);
    for (let j = 0; j < 3; j++) {
      const k = j * 2.094 + a;
      const leaf = new T.OctahedronGeometry(1)
        .scale(0.083, 0.046, 0.24)
        .rotateX(-0.48);
      add(leaf, p.clone().add(pos(k, 0.12, 0.08)), 1.42 + rnd(), k);
    }
    if (i % 3 === 0) orb(p.clone().add(v(0, 0.19, 0)), 0.096, 0.106, 3.1);
  }
  const stations: T.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2;
    cyl(pos(a, 4.53, 0.145), 0.78, 0.86, 0.29, 2.86, 32);
    cyl(pos(a, 4.53, 0.32), 0.58, 0.55, 0.08, 0.4);
    cyl(pos(a, 4.53, 0.77), 0.48, 0.355, 0.93, 3.05, 40);
    const handle = new T.TorusGeometry(0.23, 0.062, 9, 24);
    add(
      handle,
      pos(a, 4.53, 0.84).add(v(0.46 * Math.cos(a), 0, -0.46 * Math.sin(a))),
      2.86,
      a,
    );
    const surface = new T.Mesh(
      new T.CylinderGeometry(0.408, 0.39, 0.054, 32),
      new T.MeshBasicMaterial({ color: pigments[i] }),
    );
    surface.position.copy(pos(a, 4.53, 1.25));
    scene.add(surface);
    stations.push(surface);
  }
  const from = tones[0].map((c) => c.clone()),
    to = tones[0].map((c) => c.clone());
  const u = {
    a: { value: from },
    b: { value: to },
    center: { value: v(0, 0, 0) },
    radius: { value: 12 },
    time: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: `attribute float shade;varying vec3 P,N;varying float k;
 void main(){P=position;N=normal;k=shade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float k; varying vec3 P,N; uniform float time,radius;uniform vec3 a[4],b[4],center;
 void main(){
 float dist=length(P.xz-center.xz)+.055*sin(7.*P.y+5.*P.x+time*3.);
 float q=smoothstep(dist-.48,dist+.48,radius);
 float light=dot(normalize(N),normalize(vec3(-.32,.8,.48)))*.38+.76;
 float h=clamp(k,0.,3.);
 vec3 lo=mix(mix(a[0],a[1],min(1.,h)),a[2],clamp(h-1.,0.,1.));
 vec3 hi=mix(mix(b[0],b[1],min(1.,h)),b[2],clamp(h-1.,0.,1.));
 vec3 col=mix(mix(lo,a[3],max(0.,h-2.)),mix(hi,b[3],max(0.,h-2.)),q);
 col=col*light+.045*vec3(1.,.64,.46)+vec3(.25,.18,.1)*exp(-abs(dist-radius)*6.);
 gl_FragColor=vec4(col,1.);}`,
  });
  map.add(new T.Mesh(mergeGeometries(tiles), mat));
  const actor = creature(scene);
  actor.root.scale.setScalar(0.411);
  const patch = new T.Mesh(
    new T.CircleGeometry(0.57, 24),
    new T.MeshBasicMaterial({
      color: 0x421716,
      transparent: true,
      opacity: 0.26,
    }),
  );
  patch.rotation.x = -pi / 2;
  patch.scale.x = 1.47;
  scene.add(patch);
  const petals = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4).scale(0.063, 0.016, 0.11),
    new T.MeshBasicMaterial({ color: 0xffedd1 }),
    52,
  );
  scene.add(petals);
  const dummy = new T.Object3D();
  let yaw = 0.72,
    pitch = 0.62,
    auto = 0;
  const project = () => stations.map((x) => x.position.clone().project(camera));
  return {
    reset() {
      yaw = 0.72;
      pitch = 0.62;
      auto = 0;
    },
    drag(dx: number, dy: number) {
      yaw -= dx * 0.008;
      pitch = T.MathUtils.clamp(pitch + dy * 0.006, 0.29, 1.21);
    },
    pick(x: number, y: number) {
      let best = -1,
        dist = 1.4;
      project().forEach((pt, i) => {
        const d = Math.hypot(
          (pt.x - x) * camera.right,
          (pt.y - y) * camera.top,
        );
        if (d < dist) {
          dist = d;
          best = i;
        }
      });
      return best;
    },
    draw(h: Journey, t: number, w: number, height: number, reduced: boolean) {
      if (canvas.width !== w || canvas.height !== height)
        renderer.setSize(w, height, false);
      const aspect = w / height;
      camera.right = Math.max(6.55, aspect * 4.7);
      camera.left = -camera.right;
      camera.top = camera.right / aspect;
      camera.bottom = -camera.top;
      const along = h.phase === "rest" ? 1 : Math.min(1, h.elapsed / walkTicks);
      const span = ((((h.target - h.current + 5) % 4) - 1) * pi) / 2;
      const a = (h.current * pi) / 2 + span * ease(along);
      if (!reduced) auto = 0.058 * Math.sin(t * 0.35);
      camera.position.copy(
        pos(
          yaw + auto + (reduced ? 0 : a),
          23 * Math.cos(pitch),
          23 * Math.sin(pitch),
        ),
      );
      camera.lookAt(0, 0.23, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const hero = pos(a, 3.24, 0.711);
      actor.root.position.copy(hero);
      // Turn into and out of a counterclockwise trip while the feet are still.
      const turn = Math.min(
        1,
        h.elapsed / 22,
        (walkTicks + bloomTicks - h.elapsed) / 28,
      );
      actor.root.rotation.y = a + (span < 0 ? pi * ease(turn) : 0);
      actor.root.translateX(0.64);
      actor.update(
        t,
        h.current,
        h.target,
        Math.min(1, h.progress * 1.55),
        (Math.abs(span) * ease(along) * 3.24) / 0.411,
        h.phase === "walk",
        reduced,
      );
      patch.position.copy(pos(a, 3.24, 0.115));
      patch.rotation.z = a;
      for (let j = 0; j < 4; j++) {
        from[j].copy(tones[h.current][j]);
        to[j].copy(tones[h.target][j]);
      }
      u.center.value.copy(pos((h.target * pi) / 2, 3.24, 0));
      u.radius.value =
        h.phase === "walk"
          ? -1
          : h.phase === "rest"
            ? 12
            : -1 + (12 * (h.elapsed - walkTicks)) / bloomTicks;
      u.time.value = t;
      for (let j = 0; j < petals.count; j++) {
        const angle = j * 5.28 + t * 0.075;
        dummy.position.copy(
          pos(
            angle,
            1.4 + (j % 17) * 0.27,
            0.35 + (j % 8) * 0.4 + 0.27 * Math.sin(j + t * 1.13),
          ),
        );
        dummy.rotation.set(t * 0.7 + j, angle, Math.sin(t + j));
        dummy.updateMatrix();
        petals.setMatrixAt(j, dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    },
  };
}
