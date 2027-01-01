// How the place looks. Every number here is art: colours, shapes and how many.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { noise, random } from "playx/walk";
import {
  HAZE,
  NOISE,
  Scatter,
  carpet,
  daylight,
  groundUnder,
  openView,
  overlay,
  shareWave,
  showSights,
} from "playx/vista";
import {
  CELL,
  EYE,
  arch,
  cacti,
  dune,
  ground,
  pillars,
  rocks,
  stone,
  type Night,
} from "./dunes";

const horizon = "#4a4a86";
const moon = new THREE.Vector3(0.1, 0.3, -1).normalize();
const glsl = (v: THREE.Vector3) =>
  `vec3(${v.toArray().map((n) => n.toFixed(5))})`;

// Colour in the vertices, so one material serves every plant part.
function paint(shape: THREE.BufferGeometry, color: string) {
  const c = new THREE.Color(color),
    n = shape.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
  shape.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return shape;
}
// Petals carry two shapes: closed in bud, open in position.
function flower() {
  const open: number[] = [],
    bud: number[] = [],
    colors: number[] = [];
  const add = (
    o: number[],
    b: number[],
    c: THREE.Color | [number, number, number],
  ) => {
    open.push(...o);
    bud.push(...b);
    colors.push(...(c instanceof THREE.Color ? c.toArray() : c));
  };
  const leaf = new THREE.Color("#4d8f74");
  for (const turn of [0, Math.PI / 2]) {
    const x = Math.cos(turn) * 0.03,
      z = Math.sin(turn) * 0.03;
    for (const p of [
      [-x, 0, -z],
      [x, 0, z],
      [0, 1, 0],
    ])
      add(p, p, leaf);
  }
  // White here. The shader gives each flower its own colour.
  const petals = 7;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const at = (r: number, side: number, y: number) => [
      Math.cos(a + side) * r,
      y,
      Math.sin(a + side) * r,
    ];
    const base = at(0.02, 0, 0.98),
      left = at(0.24, -0.36, 1.12),
      right = at(0.24, 0.36, 1.12),
      tip = at(0.44, 0, 1.06);
    const shut = [
      at(0.02, 0, 0.98),
      at(0.075, -0.5, 1.12),
      at(0.075, 0.5, 1.12),
      at(0.01, 0, 1.34),
    ];
    const white = new THREE.Color(1, 1, 1),
      heart = new THREE.Color(1, 0.72, 0.36);
    add(base, shut[0], heart);
    add(left, shut[1], white);
    add(right, shut[2], white);
    add(left, shut[1], white);
    add(tip, shut[3], white);
    add(right, shut[2], white);
  }
  const g = new THREE.BufferGeometry();
  const up = open.map((_, i) => (i % 3 === 1 ? 1 : 0));
  for (const [name, list] of Object.entries({
    position: open,
    bud,
    color: colors,
    normal: up,
  }))
    g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return g;
}
function cactus() {
  const limb = (r: number, h: number, x: number, y: number, lean = 0) => {
    const g = new THREE.CapsuleGeometry(r, h, 5, 20);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const rib = 1 + 0.1 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 10);
      p.setX(i, p.getX(i) * rib);
      p.setZ(i, p.getZ(i) * rib);
    }
    g.computeVertexNormals();
    return paint(g.rotateZ(lean).translate(x, y, 0), "#3f7a6a");
  };
  return mergeGeometries([
    limb(0.3, 3, 0, 1.6),
    limb(0.17, 0.5, 0.5, 1.5, Math.PI / 2),
    limb(0.17, 0.95, 0.86, 2.05),
    limb(0.15, 0.4, -0.42, 2, Math.PI / 2),
    limb(0.15, 0.6, -0.72, 2.36),
  ]);
}
// A rough block. The noise is in its corners, so neighbours still fit.
function block(key: number) {
  const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3).toNonIndexed();
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const round = 1 - 0.1 * Math.max(0, v.length() - 0.62) * 2.4;
    const chip =
      (noise(v.x * 3.1 + key * 9, v.y * 3.1 + v.z * 5.3) - 0.5) * 0.1;
    v.multiplyScalar(round + chip);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return paint(g, "#a79bb6");
}

export function createView(canvas: HTMLCanvasElement, night: Night) {
  const view = openView(canvas);
  const { renderer } = view;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.08, 420);
  const fog = new THREE.FogExp2(horizon, 0.0115);
  scene.fog = fog;
  const day = daylight(scene, {
    sun: "#c9d6ff",
    strength: 2.5,
    toward: [4.4, 15, -37],
    sky: "#7f8ce0",
    ground: "#5b4a78",
    fill: 1.25,
    span: 24,
    map: 2048,
    shadows: !view.software,
  });
  const time = { value: 0 };
  const still = { value: 1 };
  const wave = shareWave(night.bloom);
  const lit = (extra: THREE.MeshLambertMaterialParameters = {}) =>
    new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(300, 40, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { time, warm: { value: 0 } },
      vertexShader: `
varying vec3 dir;
void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader: `${NOISE}
uniform float time,warm;varying vec3 dir;
void main(){
  vec3 d=normalize(dir),m=${glsl(moon)};
  float y=max(0.,d.y),near=dot(d,m);
  vec3 c=mix(vec3(.29,.29,.525),vec3(.045,.06,.19),pow(smoothstep(0.,.75,y),.62));
  c=mix(c,mix(vec3(.62,.37,.56),vec3(.09,.09,.29),smoothstep(0.,.6,y)),warm*.75);
  // Stars sit in cells of a cube around the walker.
  vec3 a=abs(d);
  vec2 q=a.y>max(a.x,a.z)?d.xz/a.y:a.x>a.z?d.yz/a.x+7.:d.xy/a.z+19.;
  vec2 cell=floor(q*42.),in_=fract(q*42.)-.5;
  float s=hash2(cell),size=.05+.11*hash2(cell+9.);
  float star=step(.86,s)*(1.-smoothstep(size*.35,size,length(in_-(vec2(hash2(cell+3.),hash2(cell+5.))-.5)*.6)));
  c+=star*vec3(.85,.9,1.)*(.55+.45*sin(time*1.7+s*90.))*smoothstep(.04,.3,y);
  float band=layers(vec2(d.x*2.1+d.y*1.4,d.y*4.6-d.x)*1.7+time*.004);
  c+=vec3(.16,.15,.27)*smoothstep(.46,.8,band)*smoothstep(.02,.35,y)*(1.-.5*y);
  // The moon, a little flat on one side, with its seas.
  float r=acos(clamp(near,-1.,1.))/.118;
  vec3 side=normalize(cross(m,vec3(0.,1.,0.)));
  vec2 face=vec2(dot(d,side),dot(d,cross(side,m)))/.118;
  float seas=smoothstep(.42,.68,layers(face*1.9+4.));
  vec3 disc=mix(vec3(1.,.965,.86),vec3(.83,.81,.83),seas*.75)*(1.-.12*r*r);
  c+=vec3(.46,.47,.68)*(.34*exp(-max(0.,r-1.)*.75)+.2*exp(-max(0.,r-1.)*.2));
  c=mix(c,disc,1.-smoothstep(.985,1.012,r));
  gl_FragColor=vec4(c,1.);
}`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  scene.add(dome);

  // One sheet of sand on the same grid the feet use.
  const half = 120 * CELL;
  const sheet = new THREE.PlaneGeometry(2 * half, 2 * half, 240, 240).rotateX(
    -Math.PI / 2,
  );
  const p = sheet.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, dune(p.getX(i), p.getZ(i)));
  sheet.computeVertexNormals();
  const sand = new THREE.MeshLambertMaterial({ color: "#b9a5b8" });
  sand.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wave.uniforms);
    s.vertexShader =
      "varying vec3 grain;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ngrain=position;",
      );
    s.fragmentShader =
      NOISE +
      wave.glsl +
      "varying vec3 grain;vec3 totalBloom=vec3(0.);\n" +
      s.fragmentShader
        .replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=totalBloom*.34;",
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
{
  // Wind ripples, faded out before they shimmer in the distance.
  float bend=noise2(grain.xz*.22)*9.+noise2(grain.xz*.9)*2.2;
  float slope=cos(grain.x*3.1+grain.z*9.4+bend)*(1.-smoothstep(5.,26.,length(vViewPosition)));
  normal=normalize(normal+(viewMatrix*vec4(.31,0.,.94,0.)).xyz*slope*.17);
}`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
{
  float patches=layers(grain.xz*.11);
  diffuseColor.rgb*=.8+.42*patches+.09*hash2(floor(grain.xz*70.));
  // Past the planted flowers, the same field in dots.
  float age=waveAge(grain.xz),d=length(vViewPosition);
  float drift=smoothstep(.36,.54,noise2(grain.xz*.23+vec2(30.,0.)));
  float dots=mix(smoothstep(.56,.74,noise2(grain.xz*5.3)),.3,smoothstep(24.,60.,d));
  float kind=noise2(grain.xz*.31+11.);
  vec3 tint=mix(vec3(1.,.42,.66),mix(vec3(.62,.66,1.),vec3(1.,.72,.42),smoothstep(.55,.7,kind)),smoothstep(.36,.5,kind));
  // Colours run together with distance.
  tint=mix(tint,vec3(.86,.45,.68),smoothstep(22.,50.,d)*.8);
  float up=smoothstep(.2,2.2,age)*drift;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.42,.36),up*.55);
  totalBloom=tint*dots*up*smoothstep(12.,21.,d);
  diffuseColor.rgb=mix(diffuseColor.rgb,tint,dots*up*smoothstep(12.,21.,d)*.8);
}`,
        );
  };
  const land = new THREE.Mesh(sheet, sand);
  land.receiveShadow = true;
  scene.add(land);

  // The arch: two pillars and a ring of wedges, each block a little off.
  const r = random(8, 2);
  const blocks = [0, 1, 2].map((k) => new Scatter(block(k), lit(), 24));
  const lay = (
    at: [number, number, number],
    size: [number, number, number],
    lean: number,
    i: number,
  ) =>
    blocks[i % 3].put(at, size, [
      (r() - 0.5) * 0.05,
      (r() - 0.5) * 0.12,
      lean + (r() - 0.5) * 0.04,
    ]);
  const floor = ground(arch.x, arch.z);
  let k = 0;
  for (const post of pillars)
    for (let i = 0; i < 4; i++)
      lay(
        [post.x, floor + 0.32 + i * 0.72, post.z],
        [1.16 - i * 0.03, 0.74, 1.16],
        0,
        k++,
      );
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) / 9) * Math.PI;
    lay(
      [arch.x + Math.cos(a) * 2, floor + 2.9 + Math.sin(a) * 2, arch.z],
      [1.08, 0.76, 1.1],
      a,
      k++,
    );
  }
  const boulders = new Scatter(block(5), lit(), 100);
  for (const t of rocks)
    boulders.put(
      [t.x, ground(t.x, t.z) + t.size * 0.22, t.z],
      [t.size * 1.5, t.size, t.size * 1.2],
      [0.2, t.turn, 0.1],
      "YXZ",
    );
  const spines = new Scatter(cactus(), lit(), 60);
  for (const c of cacti)
    spines.put(
      [c.x, ground(c.x, c.z) - 0.1, c.z],
      [c.size, c.size, c.size],
      [0, c.turn, 0],
    );
  for (const set of [...blocks, boulders, spines]) {
    const mesh = set.done();
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // The seed stone. It breathes until it is touched.
  const pearl = new THREE.MeshLambertMaterial({
    color: "#6d6390",
    emissive: "#ffb98a",
  });
  const plinth = new THREE.Mesh(
    paint(new THREE.CylinderGeometry(0.21, 0.36, 0.98, 9), "#8f86a4"),
    lit({ flatShading: true }),
  );
  const seed = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 4), pearl);
  const base = ground(stone.x, stone.z);
  // At hand height, so a short wide screen still shows it from one step away.
  plinth.position.set(stone.x, base + 0.45, stone.z);
  seed.position.set(stone.x, base + 1.14, stone.z);
  seed.scale.set(0.85, 1.15, 0.85);
  plinth.castShadow = plinth.receiveShadow = seed.castShadow = true;
  const lamp = new THREE.PointLight("#ffb27a", 3, 11, 1.4);
  lamp.position.copy(seed.position).add(new THREE.Vector3(0.2, 0.55, 0.4));
  scene.add(plinth, seed, lamp);

  // Flowers near the walker, and always a few on the cacti.
  const plant = lit({ side: THREE.DoubleSide });
  plant.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wave.uniforms, { time, still });
    s.vertexShader =
      NOISE +
      wave.glsl +
      "attribute vec3 bud;uniform float time,still;varying float petal;\n" +
      s.vertexShader
        .replace(
          "#include <color_vertex>",
          `#include <color_vertex>
  vec3 root=instanceMatrix[3].xyz;
  float pick=hash2(root.xz*7.),age=waveAge(root.xz)-pick*.9;
  float kind=noise2(root.xz*.31+11.)+(pick-.5)*.22;
  vec3 hue=kind<.43?vec3(1.,.42,.68):kind<.6?vec3(.66,.72,1.):vec3(1.,.72,.4);
  petal=step(.9,color.r);
  vColor=mix(color,color*hue,petal);`,
        )
        .replace(
          "#include <begin_vertex>",
          `
  float open=smoothstep(.5,2.1,age),grow=mix(.2,1.,smoothstep(0.,1.2,age));
  open+=sin(open*3.1416)*.16;
  vec3 transformed=mix(bud,position,open);
  transformed.y*=grow;transformed.xz*=mix(.5,1.,grow);
  float away=length(root-cameraPosition);
  transformed*=1.-smoothstep(${view.software ? "9.,12." : "17.,21."},away);
  petal*=open;
  transformed.x+=sin(time*1.3+root.x*.8+root.z*.5)*.09*transformed.y*transformed.y*still;`,
        );
    // Petals let the moonlight through instead of turning dark underneath.
    s.fragmentShader =
      "varying float petal;\n" +
      s.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor*(.08+.42*petal);",
      );
  };
  const around = view.software ? 3 : 5;
  const field = new Scatter(flower(), plant, 9000);
  const crowns = new Scatter(field.mesh.geometry, plant, 200);
  for (const c of cacti)
    for (const [x, y, size] of [
      [0, 3.32, 0.5],
      [0.86, 2.62, 0.36],
      [-0.72, 2.76, 0.34],
    ]) {
      const cos = Math.cos(c.turn),
        sin = Math.sin(c.turn);
      crowns.put(
        [
          c.x + x * c.size * cos,
          ground(c.x, c.z) - 0.1 + (y - 0.12) * c.size,
          c.z - x * c.size * sin,
        ],
        [size * 1.3, size * 0.45, size * 1.3],
      );
    }
  scene.add(field.mesh, crowns.done());
  const tend = carpet(4, around, [field], (i, j) => {
    const rand = random(i + 211, j - 97);
    for (let n = 0; n < 72; n++) {
      const x = (i + rand() - 0.5) * 4,
        z = (j + rand() - 0.5) * 4,
        h = 0.12 + rand() ** 2 * 0.36,
        turn = rand() * 6.3;
      // They grow in drifts, and leave the threshold of the arch clear.
      if (noise(x * 0.23 + 30, z * 0.23) + rand() * 0.3 < 0.56) continue;
      if (Math.hypot(x - stone.x, z - stone.z) < 0.8) continue;
      field.put(
        [x, ground(x, z), z],
        [0.1 + h * 1.2, h, 0.1 + h * 1.2],
        [(rand() - 0.5) * 0.5, turn, 0],
      );
    }
  });

  // Pollen rises behind the wave.
  const dust = new THREE.BufferGeometry();
  const grains = random(3, 77);
  const spots: number[] = [];
  for (let i = 0; i < 420; i++) {
    const x = stone.x + (grains() - 0.5) * 44,
      z = stone.z + (grains() - 0.42) * 44;
    spots.push(x, ground(x, z), z);
  }
  dust.setAttribute("position", new THREE.Float32BufferAttribute(spots, 3));
  const pollen = new THREE.Points(
    dust,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...wave.uniforms, time, tall: { value: 1 } },
      vertexShader: `${NOISE}${wave.glsl}
uniform float time,tall;varying float glow;
void main(){
  float k=hash2(position.xz),age=waveAge(position.xz)-k*2.;
  vec3 at=position;
  float up=fract(age*.09+k);
  at.y+=.2+up*3.4;at.x+=sin(time*.5+k*40.)*.5;at.z+=cos(time*.4+k*70.)*.5;
  glow=age<0.?0.:smoothstep(0.,1.5,age)*sin(up*3.1416);
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
  gl_PointSize=min(tall*.045/gl_Position.w,tall*.02)*(.6+k);
}`,
      fragmentShader: `varying float glow;
void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.83,.6)*glow*pow(max(0.,1.-d),2.),1.);}`,
    }),
  );
  pollen.frustumCulled = false;
  scene.add(pollen);

  overlay(scene, {
    name: "moonbloom",
    uniforms: wave.uniforms,
    head: HAZE + wave.glsl,
    body: `
gl_FragColor.rgb+=vec3(.2,.21,.36)*sunward(world,${glsl(moon)},7.,3.,70.);
gl_FragColor.rgb+=vec3(.95,.62,.42)*.3*waveEdge(world.xz,2.4)*exp(-waveRadius*.028);`,
  });

  const mark = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.26, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#ffd9a8" }),
  );
  scene.add(mark);

  // For the replay in offline.json. The moon is painted on the sky, far away.
  const gate = new THREE.Box3();
  for (const { mesh } of blocks) gate.expandByObject(mesh);
  const disc = new THREE.Box3();
  showSights(
    canvas,
    camera,
    night,
    {
      arch: gate,
      stone: new THREE.Box3().setFromObject(seed),
      moon: () =>
        disc.setFromCenterAndSize(
          moon.clone().multiplyScalar(300).add(camera.position),
          new THREE.Vector3(71, 71, 0),
        ),
    },
    ground,
  );

  const eye = new THREE.Vector3();
  const cool = new THREE.Color(horizon),
    rose = new THREE.Color("#9a628f");
  return {
    // Measured on screen, with room for a finger when the stone is far and small.
    onStone(x: number, y: number) {
      const box = canvas.getBoundingClientRect();
      const at = seed.position.clone().project(camera);
      const px = ((at.x + 1) / 2) * box.width + box.left - x,
        py = ((1 - at.y) / 2) * box.height + box.top - y;
      const size =
        box.height /
        (2 * Math.tan((camera.fov * Math.PI) / 360)) /
        seed.position.distanceTo(camera.position);
      return at.z < 1 && Math.hypot(px, py) < Math.max(34, size * 0.75);
    },
    pick: (x: number, y: number) =>
      groundUnder(camera, canvas, x, y, ground, 60),
    render(now: number, calm: boolean) {
      const aspect = view.fit();
      // A tall screen keeps the arch as wide as a desktop does and shows more sky.
      camera.fov = Math.min(
        82,
        Math.max(52, (Math.atan(Math.tan(0.4) / aspect) * 360) / Math.PI),
      );
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      const y = ground(night.x, night.z);
      const bob = calm ? 0 : Math.sin(night.walked * 4.1) * 0.022;
      eye.set(night.x, y + EYE + bob, night.z);
      camera.position.copy(eye);
      camera.rotation.set(night.pitch, -night.yaw, 0, "YXZ");
      day.follow(eye);
      tend(night);
      wave.sync();
      time.value = now;
      still.value = calm ? 0 : 1;
      const { bloom } = night;
      const warm = bloom.time < 0 ? 0 : bloom.progress;
      dome.material.uniforms.warm.value = warm;
      fog.color.copy(cool).lerp(rose, warm * 0.75);
      day.fill.intensity = 1.25 + warm * 0.55;
      const breath = calm ? 0.6 : 0.6 + 0.3 * Math.sin(now * 2.2);
      pearl.emissiveIntensity = bloom.time < 0 ? breath : 0.55;
      lamp.intensity = bloom.time < 0 ? 2 + breath * 2 : 6 - warm * 4;
      pollen.material.uniforms.tall.value = canvas.height;
      mark.visible = !!night.target;
      if (night.target)
        mark.position.set(
          night.target.x,
          ground(night.target.x, night.target.z) + 0.04,
          night.target.z,
        );
      view.paint(() => renderer.render(scene, camera));
    },
  };
}
