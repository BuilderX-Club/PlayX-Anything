// What a walkable place needs from Three.js: a canvas that suits the device, one light
// for everything, one change painted over every surface, and plants in large numbers.
// Colours, shapes and layout stay in the game.
import * as THREE from "three";
import type { Point, Wave } from "./walk";

type Triple = readonly [number, number, number];

// Pixels follow the screen's density up to a budget. A software renderer, as on a test
// machine, shares the processor with the game, so it gets fewer pixels and no shadows.
export function openView(
  canvas: HTMLCanvasElement,
  most = { width: 1760, height: 1580 },
) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software = /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(
    String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)),
  );
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let next: (() => void) | undefined;
  return {
    renderer,
    software,
    // Call it every frame before drawing. Returns width divided by height.
    fit() {
      const { clientWidth: width, clientHeight: height } = canvas;
      const scale = Math.min(
        software ? 0.6 : 2,
        devicePixelRatio || 1,
        most.width / width,
        most.height / height,
      );
      const w = Math.round(width * scale),
        h = Math.round(height * scale);
      if (canvas.width !== w || canvas.height !== h)
        renderer.setSize(w, h, false);
      return width / height;
    },
    // A replay runs many frames in one task. Move everything each frame, but let only
    // the last of them reach the graphics card.
    paint(draw: () => void) {
      // playx verify walks long ways without pictures. Everything still moves.
      if (document.documentElement.dataset.playxPaint === "hold") return;
      if (!next)
        queueMicrotask(() => {
          const last = next!;
          next = undefined;
          last();
        });
      next = draw;
    },
  };
}

// One sun and the sky's own light. The shadow area is small and follows the walker.
export function daylight(
  scene: THREE.Scene,
  look: {
    sun: THREE.ColorRepresentation;
    strength: number;
    // From the walker to the sun, in metres. Its length places the shadow camera.
    toward: Triple;
    sky: THREE.ColorRepresentation;
    ground: THREE.ColorRepresentation;
    fill: number;
    // Half the width of the area with shadows, and the shadow map's size.
    span: number;
    map?: number;
    // Pass !view.software. A software renderer cannot afford them.
    shadows: boolean;
  },
) {
  const { span, map = 1536 } = look;
  const sun = new THREE.DirectionalLight(look.sun, look.strength);
  const fill = new THREE.HemisphereLight(look.sky, look.ground, look.fill);
  const toward = new THREE.Vector3(...look.toward);
  sun.castShadow = look.shadows;
  sun.shadow.mapSize.set(map, map);
  Object.assign(sun.shadow.camera, {
    left: -span,
    right: span,
    top: span,
    bottom: -span,
    near: 2,
    far: 90,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00016;
  sun.shadow.normalBias = 0.012;
  scene.add(sun, sun.target, fill);
  return {
    sun,
    fill,
    follow(at: THREE.Vector3) {
      sun.target.position.copy(at);
      sun.position.copy(at).add(toward);
    },
  };
}

// Shader pieces. A material and an overlay may both bring the same one.
const once = (name: string, glsl: string) =>
  `\n#ifndef PLAYX_${name}\n#define PLAYX_${name}\n${glsl.trim()}\n#endif\n`;
// Value noise without sin(), whose rounding leaves square edges on some phones.
export const NOISE = once(
  "NOISE",
  `
float hash2(vec2 x){vec3 p=fract(x.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise2(vec2 x){vec2 i=floor(x);vec2 f=fract(x); f=f*f*(3.-2.*f);return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+1.),f.x),f.y);}
float layers(vec2 x){return .54*noise2(x)+.28*noise2(x*2.13)+.13*noise2(x*4.25)+.05*noise2(x*9.1);}`,
);
// Haze gathers light around the sun. tight narrows the glow, near and far are metres.
export const HAZE = once(
  "HAZE",
  `
float sunward(vec3 world,vec3 sun,float tight,float near,float far){vec3 ray=world-cameraPosition;return pow(max(0.,dot(normalize(ray),normalize(sun))),tight)*smoothstep(near,far,length(ray));}`,
);

const float = (n: number) => (Number.isInteger(n) ? n + ".0" : String(n));
// The rules own the wave. Shaders read the same one: call sync once a frame.
// waveAge is seconds since it passed a spot, waveEdge a soft line at its front.
export function shareWave(wave: Wave) {
  const uniforms = {
    waveFrom: { value: new THREE.Vector2() },
    waveTime: { value: -1 },
    waveRadius: { value: 0 },
  };
  return {
    uniforms,
    sync() {
      uniforms.waveFrom.value.set(wave.from.x, wave.from.z);
      uniforms.waveTime.value = wave.time;
      uniforms.waveRadius.value = wave.radius;
    },
    glsl: once(
      "WAVE",
      `
uniform vec2 waveFrom;uniform float waveTime,waveRadius;
float waveAge(vec2 at){return waveTime<0.?-1.:waveTime-${float(wave.seconds)}*sqrt(length(at-waveFrom)/${float(wave.reach)});}
float waveEdge(vec2 at,float wide){return waveTime<0.?0.:1.-smoothstep(0.,wide,abs(length(at-waveFrom)-waveRadius));}`,
    ),
  };
}

// Lays one piece of GLSL over every lit surface already in the scene, just before fog.
// It can read vec3 world, in metres, and change gl_FragColor. Materials that patch their
// own shader keep doing so.
export function overlay(
  root: THREE.Object3D,
  layer: {
    name: string;
    uniforms: Record<string, THREE.IUniform>;
    head: string;
    body: string;
  },
  skip: (mesh: THREE.Mesh) => boolean = () => false,
) {
  const done = new Set<THREE.Material>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh) || skip(node)) return;
    for (const m of [node.material].flat() as THREE.Material[]) {
      const lit =
        m instanceof THREE.MeshStandardMaterial ||
        m instanceof THREE.MeshLambertMaterial ||
        m instanceof THREE.MeshPhongMaterial ||
        m instanceof THREE.MeshToonMaterial;
      if (!lit || done.has(m)) continue;
      done.add(m);
      const own = m.onBeforeCompile.bind(m),
        key = m.customProgramCacheKey();
      m.customProgramCacheKey = () => key + "|" + layer.name;
      m.onBeforeCompile = (shader, renderer) => {
        own(shader, renderer);
        Object.assign(shader.uniforms, layer.uniforms);
        shader.fragmentShader =
          layer.head +
          "\n" +
          shader.fragmentShader.replace(
            "#include <fog_fragment>",
            `{
vec3 world=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
${layer.body}
}
#include <fog_fragment>`,
          );
      };
    }
  });
}

// Many copies of one shape in one draw call.
export class Scatter {
  readonly mesh: THREE.InstancedMesh;
  private readonly seat = new THREE.Object3D();
  private count = 0;
  constructor(
    shape: THREE.BufferGeometry,
    material: THREE.Material,
    private readonly most: number,
  ) {
    this.mesh = new THREE.InstancedMesh(shape, material, most);
    this.mesh.count = 0;
  }
  // Extra copies past the limit are left out.
  put(
    at: Triple,
    size: Triple,
    turn: Triple = [0, 0, 0],
    order: THREE.EulerOrder = "XYZ",
  ) {
    if (this.count === this.most) return;
    this.seat.position.set(...at);
    this.seat.scale.set(...size);
    this.seat.rotation.set(...turn, order);
    this.seat.updateMatrix();
    this.mesh.setMatrixAt(this.count++, this.seat.matrix);
  }
  clear() {
    this.count = 0;
  }
  done() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.computeBoundingSphere();
    return this.mesh;
  }
}
// Small plants only near the walker. plant fills one tile and must depend on nothing but
// its numbers, so a tile looks the same on every visit. Work happens on a new tile only.
export function carpet(
  tile: number,
  around: number,
  layers: Scatter[],
  plant: (i: number, j: number, walker: Point) => void,
) {
  let seen = "";
  return (walker: Point) => {
    const a = Math.round(walker.x / tile),
      b = Math.round(walker.z / tile);
    if (seen === a + "/" + b) return;
    seen = a + "/" + b;
    for (const layer of layers) layer.clear();
    for (let i = a - around; i <= a + around; i++)
      for (let j = b - around; j <= b + around; j++) plant(i, j, walker);
    for (const layer of layers) layer.done();
  };
}

// The spot on the ground under a tap, or undefined for the sky.
export function groundUnder(
  camera: THREE.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  height: (x: number, z: number) => number,
  far = 125,
): Point | undefined {
  const box = canvas.getBoundingClientRect();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(
    new THREE.Vector2(
      ((x - box.left) / box.width) * 2 - 1,
      1 - ((y - box.top) / box.height) * 2,
    ),
    camera,
  );
  const p = new THREE.Vector3();
  for (let s = 0.1; s < far; s += 0.073) {
    ray.ray.at(s, p);
    if (p.y < height(p.x, p.z)) return { x: p.x, z: p.z };
  }
}

// Tells a replay what the player can see: where each landmark is in the picture and how
// far it is to walk. offline.json names them in view and walk steps. It only reads, and
// costs nothing until asked. Boxes are in metres and may move. ground lets a hill hide them.
export function showSights(
  canvas: HTMLCanvasElement,
  camera: THREE.PerspectiveCamera,
  walker: Point,
  marks: Record<string, THREE.Box3 | (() => THREE.Box3)>,
  ground?: (x: number, z: number) => number,
) {
  const eye = new THREE.Vector3(),
    p = new THREE.Vector3(),
    q = new THREE.Vector3();
  const look = (box: THREE.Box3) => {
    const { min, max } = box;
    const corners = Array.from({ length: 8 }, (_, i) =>
      new THREE.Vector3(
        i & 1 ? max.x : min.x,
        i & 2 ? max.y : min.y,
        i & 4 ? max.z : min.z,
      ).applyMatrix4(camera.matrixWorldInverse),
    );
    // Cut the edges that pass the lens. A corner behind it has no place on the screen.
    const lens = -camera.near;
    const front = corners.filter((c) => c.z <= lens);
    for (let i = 0; i < 8; i++)
      for (const bit of [1, 2, 4]) {
        const a = corners[i],
          b = corners[i | bit];
        if (i & bit || a.z <= lens === b.z <= lens) continue;
        front.push(a.clone().lerp(b, (lens - a.z) / (b.z - a.z)));
      }
    for (const c of front) c.applyMatrix4(camera.projectionMatrix);
    const xs = front.map((c) => (c.x + 1) / 2),
      ys = front.map((c) => (1 - c.y) / 2);
    box.getCenter(p).applyMatrix4(camera.matrixWorldInverse);
    let hidden = 0;
    if (ground)
      for (const across of [0.2, 0.5, 0.8])
        for (const up of [0.25, 0.55, 0.85]) {
          q.set(across, up, across).multiply(box.getSize(new THREE.Vector3()));
          q.add(min);
          for (let s = 0.02; s < 0.97; s += 0.02) {
            const x = eye.x + (q.x - eye.x) * s,
              z = eye.z + (q.z - eye.z) * s;
            if (eye.y + (q.y - eye.y) * s > ground(x, z)) continue;
            hidden++;
            break;
          }
        }
    return {
      box: front.length
        ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
        : undefined,
      turn: (Math.atan2(p.x, -p.z) * 180) / Math.PI,
      metres: Math.hypot(
        Math.max(min.x - walker.x, 0, walker.x - max.x),
        Math.max(min.z - walker.z, 0, walker.z - max.z),
      ),
      clear: 1 - hidden / 9,
    };
  };
  Object.defineProperty(canvas, "sights", {
    value: () => {
      camera.updateMatrixWorld();
      camera.getWorldPosition(eye);
      return Object.fromEntries(
        Object.entries(marks).map(([name, box]) => [
          name,
          look(typeof box === "function" ? box() : box),
        ]),
      );
    },
  });
}
