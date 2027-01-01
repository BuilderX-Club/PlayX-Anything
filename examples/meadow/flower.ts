// Flowers in drifts of one colour, near the walker only. The change opens them last.
import * as THREE from "three";
import { noise, random } from "playx/walk";
import { Scatter, carpet } from "playx/vista";
import { hill, openness } from "./place";
import { coat, ink, lit, type Air } from "./paint";

// A stem with two blades, and five cupped petals round a heart. petal: x petal, y heart.
function bloom() {
  const at: number[] = [],
    color: number[] = [];
  const add = (kind: number[], ...points: number[][]) => {
    for (const p of points) {
      at.push(...p);
      color.push(...kind);
    }
  };
  for (const turn of [0, 1.57]) {
    const x = Math.cos(turn) * 0.022,
      z = Math.sin(turn) * 0.022;
    add([0, 0, 0], [-x, 0, -z], [x, 0, z], [0, 1, 0]);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const on = (r: number, side: number, y: number) => [
      Math.cos(a + side) * r,
      y,
      Math.sin(a + side) * r,
    ];
    const root = on(0.02, 0, 0.98),
      left = on(0.2, -0.52, 1.05),
      right = on(0.2, 0.52, 1.05),
      tip = on(0.3, 0, 1.03);
    add([1, 0, 0], root, right, left, left, right, tip);
    add([0, 1, 0], [0, 1.06, 0], on(0.075, 0.63, 1.03), on(0.075, -0.63, 1.03));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute("petal", new THREE.Float32BufferAttribute(color, 3));
  return g;
}

export function flowers(air: Air) {
  const paint = coat(
    lit({ side: THREE.DoubleSide, vertexColors: false }),
    "flower",
    air,
    {
      head: "varying float glow_;",
      normal: "objectNormal=vec3(0.,1.,0.);",
      shape: `
vec3 root=instanceMatrix[3].xyz;
float one=hash2(root.xz*7.),age=turned(root.xz)-.5-one*.8;
float size=waveTime<0.?0.:spring(age)*step(.45,turf(root.xz));
size*=1.-smoothstep(${air.software ? "9.,13." : "17.,22."},length(root-cameraPosition));
transformed=position*size;
// Petals open after the stem has grown.
float open=smoothstep(.2,1.1,age);
transformed.xz*=mix(.3,1.,mix(1.,open,step(.9,position.y)));
vec2 blow=wind(root.xz)+vec2(sin(time*2.1+one*30.),cos(time*1.8+one*50.))*.06*windy;
transformed.xz+=blow*position.y*position.y*.35*size;
if(size<.02)transformed=vec3(0.,-1000.,0.);
glow_=petal.r;
float kind=noise2(root.xz*.16+51.)+(one-.5)*.16;
vec3 hue=kind<.38?${ink("#fff6ea")}:kind<.5?${ink("#ffc62e")}:kind<.62?${ink("#f58fb0")}:${ink("#5f8df2")};`,
      vertexHead: "attribute vec3 petal;varying vec3 tone_;",
      fragmentHead: "varying vec3 tone_;",
      seat: `seat=(instanceMatrix*vec4(0.,.3,0.,1.)).xyz;
tone_=petal.r>.5?hue:petal.g>.5?${ink("#f0b429")}:${ink("#6fa53c")};`,
      color: "diffuseColor.rgb=tone_;",
      light: "1.",
      finish: "c=mix(sunlit(paint,light),paint*(.55+.5*light),glow_*.6);",
    },
  );
  const field = new Scatter(bloom(), paint, 7000);
  field.mesh.receiveShadow = true;
  field.mesh.frustumCulled = false;
  const tend = carpet(4, air.software ? 3 : 5, [field], (i, j) => {
    const r = random(i + 311, j - 57);
    for (let n = 0; n < 46 * air.rich; n++) {
      const x = (i + r() - 0.5) * 4,
        z = (j + r() - 0.5) * 4,
        high = 0.24 + r() * 0.26,
        turn = r() * 6.3;
      if (noise(x * 0.21 + 30, z * 0.21) + r() * 0.25 < 0.66) continue;
      if (openness(x, z) < 0.2) continue;
      field.put(
        [x, hill(x, z), z],
        [0.13 + high * 0.34, high, 0.13 + high * 0.34],
        [(r() - 0.5) * 0.5, turn, (r() - 0.5) * 0.4],
      );
    }
  });
  return { mesh: field.mesh, tend };
}
