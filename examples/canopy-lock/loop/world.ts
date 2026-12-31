import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ruby } from "../ruby";
import { Walk, type Point } from "./rules";

const PI = Math.PI,
  tau = 2 * PI;
const tint = ["#ff0020", "#3368ff", "#ffa513", "#803be8"];
export const flowers = ["#3467ff", "#ff9919", "#9752ff"];
const palettes = [
  [
    "#155450",
    "#318275",
    "#69af6b",
    "#b0cf76",
    "#e4ed9b",
    "#c1df81",
    "#78cec3",
    "#c4efd7",
  ],
  [
    "#1a2751",
    "#35549f",
    "#457ae4",
    "#79b9fa",
    "#e7fcff",
    "#93c1ff",
    "#768de6",
    "#cee8ff",
  ],
  [
    "#82482d",
    "#b76529",
    "#de8b27",
    "#fbc750",
    "#fff699",
    "#ffdd83",
    "#efb55b",
    "#fff5c4",
  ],
  [
    "#332953",
    "#684b98",
    "#9772db",
    "#c7a0ff",
    "#f4d4ff",
    "#d5b6fc",
    "#958cd7",
    "#e5d4ff",
  ],
].map((a) => a.map((c) => new T.Color(c).convertLinearToSRGB()));
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export async function world(canvas: HTMLCanvasElement) {
  const ren = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 150);
  const { dragon, animate, skin } = await ruby(scene, ren);
  scene.add(new T.HemisphereLight(0xfff6df, 0x9882b4, 1.96));
  const sun = new T.DirectionalLight(0xffedd4, 2.26);
  sun.position.set(-7, 11, 4);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xe1ffff, 1.9);
  rim.position.set(2, 5, -6);
  scene.add(rim);
  const u = {
    oldC: { value: palettes[0] },
    newC: { value: palettes[0] },
    origin: { value: new T.Vector2() },
    r: { value: 50 },
    time: { value: 0 },
  };
  const terrain = new T.ShaderMaterial({
    uniforms: u,
    vertexShader: `
 attribute float tone;
 varying float pigment;varying vec3 pos,n;
 void main(){pigment=tone;pos=position;n=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
 `,
    fragmentShader: `
 uniform vec3 oldC[8],newC[8];uniform vec2 origin;uniform float r,time;
 varying float pigment; varying vec3 pos,n;
 float noise(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 void main(){
  float radius=length(pos.xz);
  float d=distance(pos.xz,origin)-r;
  float wave=1.-smoothstep(-1.1,1.1,d);
  int id=int(pigment+.5);
  vec3 col=mix(oldC[id],newC[id],wave);
  if(id==6){
    float w=radius+.086*sin(pos.x*3.+time)+.12*sin(pos.z*2.+time*.55);
    float rip=sin(w*4.4-time*1.24);
    float glint=sin(pos.x*5.+time)*sin(pos.z*48.+sin(pos.x*5.)+time);
    col=mix(col,mix(oldC[7],newC[7],wave),smoothstep(9.,15.,radius));
    col+=.23*smoothstep(.956,1.,rip)*exp(-.8*(radius-10.))+.17*smoothstep(.89,1.,glint);
    col*=.69+.31*smoothstep(9.55,11.,radius);
  }else{
   vec3 N=normalize(n);
   col*=.76+.28*dot(N,normalize(vec3(-.75,1.,.25)))+.09*smoothstep(0.,1.7,pos.y);
   if(id==5){
    float field=sin(pos.x*1.8+cos(pos.z*2.))*.5+sin(pos.y+pos.z*2.7+cos(pos.x*3.))*.28;
    col*=1.07+.045*field-.21*smoothstep(6.4,9.,radius);
   }
   col+=.031*(noise(floor(pos.xz*25.))-.5);
  }
  col+=vec3(.28,.24,.14)*(1.-smoothstep(.0,.84,abs(d)));
  gl_FragColor=vec4(col,1.);
 }`,
  });
  let seed = 1257;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pieces: T.BufferGeometry[] = [];
  const ball = new T.IcosahedronGeometry(1, 1),
    pebble = new T.IcosahedronGeometry(1, 0);
  function add(
    g: T.BufferGeometry,
    tone: number,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    ax = 0,
    ay = 0,
    az = 0,
  ) {
    const b = g.index ? g.toNonIndexed() : g.clone();
    b.scale(sx, sy, sz);
    b.rotateZ(az);
    b.rotateX(ax);
    b.rotateY(ay);
    b.translate(x, y, z);
    b.setAttribute(
      "tone",
      new T.BufferAttribute(
        new Float32Array(b.attributes.position.count).fill(tone),
        1,
      ),
    );
    pieces.push(b);
  }
  add(new T.PlaneGeometry(220, 220).rotateX(-PI / 2), 6, 0, -1.15, 0);
  add(new T.CylinderGeometry(9.35, 9.04, 1.54, 72), 1, 0, -0.89, 0);
  add(new T.CylinderGeometry(8.95, 9.35, 0.38, 72), 3, 0, -0.2, 0);
  add(new T.CircleGeometry(8.96, 72).rotateX(-PI / 2), 5, 0, 0, 0);
  const trunk = new T.CylinderGeometry(0.085, 0.18, 1, 7);
  const blade = new T.OctahedronGeometry(1);
  for (let i = 0; i < 144; i++) {
    const a = (i * tau) / 144,
      dist = 9.03 + rand() * 0.46,
      x = Math.cos(a) * dist,
      z = Math.sin(a) * dist;
    const s = 0.32 + rand() * 0.68;
    add(ball, rand() > 0.6 ? 1 : 0, x, -0.58, z, s, 0.5 + s * 0.36, s);
    add(ball, 2, x, 0.02, z, s * 0.86, s * 0.44, s * 0.85);
    for (let j = 0; j < 5; j++) {
      const r = 0.24 + rand() * 0.41;
      add(
        ball,
        1 + Math.floor(rand() * 4),
        x + rand() - 0.5,
        0.06 + rand() * 0.19,
        z + rand() - 0.5,
        r,
        r * (0.54 + rand() * 0.6),
        r,
      );
    }
    if (i % 5 === 0) {
      for (let k = 0; k < 10; k++) {
        const b = k * 2.4,
          h = (0.46 + rand() * 0.66) * (z > 4 ? 0.7 : 1);
        add(
          blade,
          k % 2 ? 3 : 1,
          x + Math.sin(b) * 0.32,
          0.18 + h * 0.28,
          z + Math.cos(b) * 0.32,
          0.23,
          h,
          0.14,
          0.93,
          b,
        );
      }
    }
    if (i % 7 === 0 && z < 5) {
      const h = (z < 0 ? 1.9 : 1.12) + rand() * 1.5;
      add(trunk, 0, x, h * 0.45, z, 1, h, 1);
      for (let j = 0; j < 12; j++) {
        const b = j * 2.4,
          m = 0.43 + rand() * 0.48;
        add(
          ball,
          1 + Math.floor(j / 4),
          x + Math.sin(b) * 0.76,
          h + j * 0.076,
          z + Math.cos(b) * 0.7,
          m,
          m * 1.14,
          m,
        );
      }
      add(ball, 3, x, h + 1.01, z, 0.85, 0.98, 0.85);
    }
  }
  for (let i = 0; i < 510; i++) {
    const a = rand() * tau,
      dist = Math.sqrt(rand()) * 8.78,
      x = Math.cos(a) * dist,
      z = Math.sin(a) * dist;
    const s = 0.023 + rand() * 0.07;
    add(pebble, rand() < 0.5 ? 4 : 3, x, 0.004, z, s, 0.012, s * 1.4);
    if (i % 5 === 0)
      for (let j = -1; j <= 1; j++)
        add(
          blade,
          rand() < 0.5 ? 2 : 3,
          x + 0.055 * j,
          0.063,
          z,
          0.033,
          0.09 + rand() * 0.08,
          0.03,
          0.14,
          0,
          -j * 0.62,
        );
  }
  for (let i = 0; i < 42; i++) {
    const angle = rand() * tau,
      d = 10.8 + rand() * 6,
      r = rand() * 0.44 + 0.13,
      x = Math.sin(angle) * d,
      z = Math.cos(angle) * d;
    add(
      new T.CircleGeometry(r, 16, 0.4, 5.87).rotateX(-PI / 2),
      rand() < 0.5 ? 2 : 3,
      x,
      -1.12,
      z,
      1,
      1,
      1,
      0,
      angle,
    );
    if (i % 3 === 0) add(ball, 4, x, -1.04, z, 0.16, 0.14, 0.16);
  }
  const land = new T.Mesh(mergeGeometries(pieces), terrain);
  scene.add(land);
  pieces.forEach((k) => k.dispose());
  pieces.length = 0;
  function patch(size: number) {
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = size;
    const c = sheet.getContext("2d")!,
      tex = new T.CanvasTexture(sheet);
    tex.colorSpace = T.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = T.LinearFilter;
    const tile = new T.Mesh(
      new T.PlaneGeometry(18, 18).rotateX(-PI / 2),
      new T.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
      }),
    );
    tile.position.y = 0.018;
    scene.add(tile);
    c.translate(size / 2, size / 2);
    c.scale(size / 18, size / 18);
    return { c, tile, tex };
  }
  const track = patch(768);
  const mat = (color: string) =>
    new T.MeshStandardMaterial({ color, roughness: 0.77 });
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 64;
  const ctx = shadowCanvas.getContext("2d")!,
    grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "#172322a1");
  grad.addColorStop(0.62, "#18202862");
  grad.addColorStop(1, "#17202000");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const shadowMat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadowCanvas),
    transparent: true,
    depthWrite: false,
  });
  function shade(w: number, d: number) {
    const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-PI / 2), shadowMat);
    scene.add(m);
    m.renderOrder = 2;
    return m;
  }
  const base = shade(1.6, 4.8);
  const petals = [...flowers, "#492145"].map(mat);
  const cream = mat("#fff4bb"),
    core = mat("#ffb220"),
    stem = mat("#297048");
  function sprout(spike: boolean) {
    const group = new T.Group();
    scene.add(group);
    const place = (
      g: T.BufferGeometry,
      m: T.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const obj = new T.Mesh(g, m);
      obj.position.set(x, y, z);
      group.add(obj);
      return obj;
    };
    const a = place(ball, spike ? petals[3] : core, 0, 0.72, 0);
    a.scale.setScalar(spike ? 0.55 : 0.385);
    const blades: T.Mesh[] = [];
    for (let j = 0; j < 10; j++) {
      const t = (j * tau) / 10;
      const pet = place(
        spike ? blade : ball,
        petals[0],
        0.53 * Math.cos(t),
        0.66,
        0.53 * Math.sin(t),
      );
      pet.scale.set(0.52, spike ? 0.16 : 0.22, spike ? 0.12 : 0.26);
      pet.rotation.y = -t;
      pet.rotation.z = spike ? 0.26 : 0.19;
      blades.push(pet);
      if (!spike) {
        const seed = place(
          pebble,
          cream,
          0.27 * Math.cos(t),
          1,
          0.27 * Math.sin(t),
        );
        seed.scale.setScalar(0.073);
      }
    }
    if (spike) {
      for (let i = -1; i <= 1; i++) {
        const tip = place(blade, petals[3], i * 0.34, 1.19, 0);
        tip.scale.set(0.17, 0.43, 0.16);
        tip.rotation.z = -i * 0.56;
      }
      for (const i of [-1, 1]) {
        const cross = place(
          new T.BoxGeometry(0.76, 0.092, 0.095),
          cream,
          0,
          0.89,
          0.52,
        );
        cross.rotation.z = i * 0.78;
      }
    } else {
      const stalk = place(trunk, stem, 0, 0.31, 0);
      stalk.scale.y = 0.62;
      for (const i of [-1, 1]) {
        const l = place(ball, stem, 0.48 * i, 0.21, 0.42);
        l.scale.set(0.56, 0.12, 0.24);
        l.rotation.y = -i * 0.4;
        l.rotation.z = i * 0.2;
      }
    }
    const shadow = shade(2.7, 2.35);
    return (pos: Point | undefined, t: number, k: number) => {
      group.visible = shadow.visible = !!pos;
      if (!pos) return;
      group.position.set(pos.x, 0.015, pos.z);
      shadow.position.set(pos.x + 0.1, 0.028, pos.z);
      group.rotation.y = spike ? 0 : t * 0.32;
      for (const b of blades) b.material = petals[spike ? 3 : k];
      group.scale.setScalar(1 + 0.05 * Math.sin(3 * t + pos.x));
    };
  }
  const markers = [sprout(false), sprout(false), sprout(false), sprout(true)];
  const dust = new T.InstancedMesh(
    blade,
    new T.MeshBasicMaterial({ color: "#fffbe2" }),
    72,
  );
  scene.add(dust);
  const obj = new T.Object3D();
  let version = "",
    last: Walk | undefined;
  function trace(g: Walk) {
    const key = [g.revision, g.showHint, g.notice > 0, g.route.length].join(
      "-",
    );
    if (key === version && last === g) return;
    last = g;
    version = key;
    const { c, tex } = track;
    c.clearRect(-9, -9, 18, 18);
    const stroke = (
      path: Point[],
      color: string,
      width: number,
      dash: number[] = [],
      loop = false,
    ) => {
      if (!path.length) return;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      for (const pos of path) c.lineTo(pos.x, pos.z);
      if (loop) c.closePath();
      c.setLineDash(dash);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    };
    const dot = (q: Point, r: number, color: string) => {
      c.beginPath();
      c.arc(q.x, q.z, r, 0, tau);
      c.fillStyle = color;
      c.fill();
    };
    if (g.showHint)
      stroke(g.board.hint, "#11574dc2", 0.105, [0.23, 0.23], true);
    for (const q of g.board.buds) {
      dot(q, 1.28, "#fffee966");
      dot(q, 1.13, "#fff1cf88");
    }
    if (g.notice && g.loop.length)
      stroke(
        g.loop,
        g.result === "thorn" ? "#661c54" : "#ffffe5",
        0.21,
        [],
        true,
      );
    stroke(g.line, "#ffffffc9", 0.56);
    stroke(g.line, tint[g.hue], 0.38);
    stroke(g.line, "#fffac5", 0.113, [0.035, 0.44]);
    dot(g.line[0], 0.42, "#fff7cf");
    dot(g.line[0], 0.25, tint[g.hue]);
    if (g.route.length) {
      stroke([g.at, ...g.route], "#23493888", 0.12, [0.08, 0.26]);
      dot(g.route.at(-1)!, 0.23, "#fffde8");
    }
    tex.needsUpdate = true;
  }
  let wide = 11,
    high = 9,
    cx = 0,
    cz = 0,
    angle = 0.765;
  function pick(x: number, y: number): Point {
    return {
      x: cx + ((x / innerWidth) * 2 - 1) * wide,
      z: cz + (((y / innerHeight) * 2 - 1) * high) / Math.sin(angle),
    };
  }
  const landscape = new T.Group();
  for (const child of [...scene.children]) {
    if (child !== dragon && child !== base && !(child instanceof T.Light))
      landscape.add(child);
  }
  scene.add(landscape);
  const peach = new T.Color("#f7bd91");
  function render(g: Walk, t: number, zoom: number) {
    const portrait = zoom > 0.92;
    landscape.visible = !portrait;
    scene.background = portrait ? peach : null;
    const aspect = innerWidth / innerHeight;
    angle =
      (aspect < 0.92 ? 0.99 : 0.765) - zoom * (aspect < 0.92 ? 0.89 : 0.665);
    const span = Math.max(11.24, 9.4 * aspect);
    wide = span + (Math.max(2.96, 2.06 * aspect) - span) * zoom;
    high = wide / aspect;
    cx = g.at.x * zoom;
    cz = g.at.z * zoom - (1 - zoom) * 0.48;
    cam.left = -wide;
    cam.right = wide;
    cam.top = high;
    cam.bottom = -high;
    cam.position.set(
      cx,
      40 * Math.sin(angle) + zoom * 0.92,
      cz + 40 * Math.cos(angle),
    );
    cam.lookAt(cx, zoom * 0.92, cz);
    cam.updateProjectionMatrix();
    const k = Math.min(
      devicePixelRatio || 1,
      2,
      1920 / innerWidth,
      1900 / innerHeight,
    );
    const w = Math.round(innerWidth * k),
      h = Math.round(innerHeight * k);
    if (canvas.width !== w || canvas.height !== h) ren.setSize(w, h, false);
    u.oldC.value = palettes[g.lastHue];
    u.newC.value = palettes[g.hue];
    u.r.value = g.wave === 1 ? 90 : g.wave * 24 - 1;
    u.origin.value.set(g.center.x, g.center.z);
    u.time.value = t;
    skin.a.value.set(tint[g.lastHue]);
    skin.b.value.set(tint[g.hue]);
    skin.q.value = Math.min(1, g.wave * 3);
    dragon.position.set(g.at.x, 0.035, g.at.z);
    dragon.rotation.y = g.direction;
    const pose = !g.walking ? Math.max(0, (zoom - 0.6) / 0.4) : 0;
    animate(t, g.distance / ((0.061 / 0.62) * 7.6), g.walking, pose);
    base.position.set(g.at.x + 0.12, 0.031, g.at.z + 0.035);
    base.scale.set(portrait ? 1.8 : 1, 1, 1);
    base.rotation.y = g.direction;
    markers.forEach((b, i) =>
      b(i === 3 ? g.board.thorns[0] : g.board.buds[i], t, g.level),
    );
    for (let i = 0; i < 72; i++) {
      const a = i * 2.4 + t * 0.16;
      const burst = g.wave < 1 && i < 42;
      const d = burst ? g.wave * (3 + (i % 7)) : Math.sqrt((i * 37) % 77) + 0.7;
      obj.position.set(
        (burst ? g.center.x : 0) + Math.sin(a) * d,
        burst
          ? Math.sin(PI * g.wave) * 4 + 0.8
          : 1 + Math.sin(i + t * 0.8) * 0.98,
        (burst ? g.center.z : 0) + Math.cos(a) * d,
      );
      obj.rotation.set(t * 1.3 + i, a, t + i);
      const size = burst
        ? 0.18 * (1 - g.wave)
        : 0.024 + 0.015 * Math.sin(i * 33 + t);
      obj.scale.set(size, size * (burst ? 2.3 : 1), size);
      obj.updateMatrix();
      dust.setMatrixAt(i, obj.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
    trace(g);
    ren.render(scene, cam);
  }
  return { render, pick };
}
