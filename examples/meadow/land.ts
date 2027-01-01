// The ground: turf with a bare path, and far hills. Dabs of a flat brush, laid two ways.
import * as THREE from "three";
import { boulders, cliff, grove, hill, rocks, wood } from "./place";
import { feet } from "./gray";
import { coat, ink, lit, sun, type Air } from "./paint";

// Rings that widen with distance: fine underfoot, coarse on the skyline.
function rings() {
  const around = 160,
    at: number[] = [0, 0, 0],
    faces: number[] = [];
  const radii: number[] = [];
  for (let r = 2; r < 24; r += 2.4) radii.push(r);
  for (let r = 24; r < 250; r *= 1.05) radii.push(r);
  for (const r of radii)
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      at.push(x, hill(x, z), z);
    }
  for (let i = 0; i < around; i++) {
    const next = (i + 1) % around;
    faces.push(0, 1 + next, 1 + i);
    for (let k = 0; k + 1 < radii.length; k++) {
      const a = 1 + k * around,
        b = a + around;
      faces.push(a + i, a + next, b + i, b + i, a + next, b + next);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

// Seen from above: red is the shade of trees, green the dirt where gray boxes stood.
export function blots() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const pen = canvas.getContext("2d")!;
  pen.fillRect(0, 0, 1024, 1024);
  pen.globalCompositeOperation = "lighten";
  const spot = (x: number, z: number, wide: number, color: string) => {
    const px = (x / 256 + 0.5) * 1024,
      pz = (z / 256 + 0.5) * 1024,
      r = wide * 4;
    const soft = pen.createRadialGradient(px, pz, r * 0.35, px, pz, r);
    soft.addColorStop(0, color);
    soft.addColorStop(1, "#000");
    pen.fillStyle = soft;
    pen.fillRect(px - r, pz - r, 2 * r, 2 * r);
  };
  // A shadow lies as far from its tree as the crown is high.
  for (const t of [...grove, ...wood]) {
    const long = (t.size * 4.6) / sun.y;
    spot(t.x - sun.x * long, t.z - sun.z * long, t.size * 4, "#f00");
    spot(
      t.x - sun.x * long * 0.4,
      t.z - sun.z * long * 0.4,
      t.size * 2.6,
      "#c00",
    );
  }
  for (const t of rocks) spot(t.x + 0.5, t.z - 0.3, t.r * 1.6, "#900");
  // Tall stones throw long shadows.
  for (const t of [...boulders, ...cliff]) {
    const long = (t.top - hill(t.x, t.z)) / sun.y;
    for (let k = 0; k < 1; k += 0.12)
      spot(t.x - sun.x * long * k, t.z - sun.z * long * k, t.r * 1.5, "#e00");
  }
  for (const t of feet) spot(t.x, t.z, t.wide, "#0f0");
  const map = new THREE.CanvasTexture(canvas);
  map.flipY = false;
  return map;
}

export function land(air: Air) {
  const ground = new THREE.Mesh(
    rings(),
    coat(lit({ vertexColors: false }), "land", air, {
      head: "varying vec3 spot;",
      shape: `
spot=position;
// A hair below the floor of the hall, so the two never fight.
transformed=vec3(position.x,position.y*lifted(turned(position.xz))-.015,position.z);`,
      color: `
vec2 p=spot.xz;float age=turned(p),away=length(vViewPosition),near=1.-smoothstep(24.,70.,away);
if(waveTime<0.||age<0.)discard;
vec2 a=mat2(.94,.34,-.34,.94)*p,b=mat2(.42,-.91,.91,.42)*p;
float lay=smoothstep(.4,.6,noise2(p*.42+21.));
float dab=mix(noise2(a*vec2(.9,2.3)),noise2(b*vec2(.9,2.1)+7.),lay);
float fleck=mix(noise2(a*vec2(3.,7.)+11.),noise2(b*vec2(2.8,6.4)+3.),lay);
float grain=noise2(p*vec2(15.,11.));
vec3 green=greenAt(p,(dab-.5)*.34*near)*(.9+.2*fleck*near);
// Far off the grass is not drawn. Strokes along the slope stand in for it.
float far=smoothstep(26.,60.,away);
green=mix(green,greenAt(p,(noise2(p*vec2(.5,1.9))-.5)*.5)*.86,far*.8);
float rim=turf(p)+(fleck-.5)*.36+(grain-.5)*.16*near;
vec3 soil=mix(${ink("#d3b67c")},${ink("#eed9a2")},smoothstep(.2,.7,dab*.6+noise2(p*.5)*.4));
soil=mix(soil,${ink("#f7ebc4")},smoothstep(.62,.86,fleck)*.5*near);
soil*=1.-.16*smoothstep(.66,.84,noise2(b*vec2(1.5,2.7)+40.))*near;
// Small stones, each with a lit side and a dark one.
vec2 cell=floor(p*1.9),in_=fract(p*1.9)-.5-(vec2(hash2(cell),hash2(cell+5.))-.5)*.5;
float size=.05+.14*hash2(cell+9.),d=length(in_*vec2(1.,1.5))-size;
float stone=step(.8,hash2(cell+17.))*near;
soil*=1.-.3*stone*smoothstep(.06,0.,d);
soil=mix(soil,mix(${ink("#8d9184")},${ink("#dcd6c0")},smoothstep(-.7,.7,dot(in_/size,vec2(-.8,.45)))),stone*smoothstep(.02,-.02,d));
// The turf ends in a low dark lip over the soil.
float path=smoothstep(.04,-.04,rim);
green*=1.-.42*smoothstep(.34,.02,rim)*near;
soil*=1.-.3*smoothstep(-.3,0.,rim)*near;
diffuseColor.rgb=mix(green,soil,path*(1.-far*.35));`,
      finish: `
float far_=smoothstep(17.,23.,length(vViewPosition));
c=sunlit(paint,light*mix(1.,blotAt(spot.xz),${air.software ? "1." : "far_"}));`,
    }),
  );
  ground.receiveShadow = true;
  ground.frustumCulled = false;
  return ground;
}
