// The hall before: floor, walls and a gray box for everything to come. The change eats it
// square by square, and some squares fly.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { random } from "playx/walk";
import { HALL, bushes, grove, rocks, seed } from "./place";
import { coat, lit, type Air } from "./paint";

const box = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  turn = 0,
) => new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z);

function shapes() {
  const list = [
    new THREE.PlaneGeometry(2 * HALL, 2 * HALL).rotateX(-Math.PI / 2),
    box(seed.x, 0.5, seed.z, 0.62, 1, 0.62),
  ];
  for (const s of [-1, 1]) {
    list.push(
      box(0, 2.2, s * (HALL + 0.4), 2 * HALL + 1.6, 4.4, 0.8),
      box(s * (HALL + 0.4), 2.2, 0, 0.8, 4.4, 2 * HALL),
    );
    for (const at of [-14, -7, 0, 7, 14])
      list.push(
        box(at, 2.4, s * (HALL - 0.1), 0.9, 4.8, 0.6),
        box(s * (HALL - 0.1), 2.4, at, 0.6, 4.8, 0.9),
      );
  }
  for (const t of grove) {
    const s = t.size;
    const [w, low, high] =
      t.kind === "round"
        ? [5.4, 3.5, 7.9]
        : t.kind === "tall"
          ? [3.4, 3, 8.2]
          : [2.8, 2.6, 9];
    list.push(
      box(t.x, (low * s) / 2, t.z, 0.7 * s, low * s, 0.7 * s),
      box(t.x, ((low + high) * s) / 2, t.z, w * s, (high - low) * s, w * s),
    );
  }
  for (const t of rocks)
    list.push(box(t.x, t.top / 2, t.z, t.r * 1.8, t.top, t.r * 1.8));
  for (const b of bushes)
    list.push(
      box(b.x, 0.45 * b.size, b.z, 2.1 * b.size, 0.9 * b.size, 1.7 * b.size),
    );
  for (const g of list) g.deleteAttribute("uv");
  return mergeGeometries(list.map((g) => g.toNonIndexed()));
}

export function hall(air: Air) {
  const mesh = new THREE.Mesh(
    shapes(),
    coat(lit({ vertexColors: false }), "gray", air, {
      head: "varying vec3 here,face;",
      shape: "transformed=position;here=position;face=normal;",
      color: `
vec3 up=abs(face);
vec2 q=up.y>.5?here.xz:up.x>.5?here.zy:here.xy;
// Every square goes at its own moment, from the rim to its middle.
vec3 mid=(floor(here*2.-face*.01)+.5)*.5;
float one=hash2(floor(q*2.)+up.xz*7.);
float age=turned(mid.xz)-one*.34-max(0.,mid.y)*.09;
vec2 in_=abs(fract(q*2.)-.5);float side=max(in_.x,in_.y);
if(waveTime>=0.&&side>.5*(1.-smoothstep(0.,.34,age)))discard;
// A plain modelling gray with a metre grid, heavier every five.
vec2 w=fwidth(q)*.8+.004;
vec2 g1=abs(fract(q-.5)-.5),g5=abs(fract(q*.2-.5)-.5)*5.;
float fade=1.-smoothstep(.12,.5,max(w.x,w.y));
float fine=max(1.-smoothstep(.008,.008+w.x,g1.x),1.-smoothstep(.008,.008+w.y,g1.y))*fade;
float bold=max(1.-smoothstep(.022,.022+w.x,g5.x),1.-smoothstep(.022,.022+w.y,g5.y));
float tone=up.y>.5?.40:up.x>.5?.27:.33;
// Soft dark where things meet the floor and the walls.
float low=here.y<.01?1.-.62*texture2D(blots,here.xz/256.+.5).g:.68+.32*smoothstep(0.,1.5,here.y);
float edge=${HALL.toFixed(1)}-max(abs(here.x),abs(here.z));
if(here.y<.01)low*=.66+.34*smoothstep(0.,2.6,edge);
tone*=low*(.93+.14*noise2(q*.6))*(.97+.06*hash2(floor(q*90.)));
diffuseColor.rgb=vec3(.93,.98,1.06)*tone+fine*.07+bold*.16;
// Its seams light up just before it goes.
float warm=waveTime<0.?0.:smoothstep(-.55,0.,age);
totalEmissiveRadiance+=vec3(.75,.95,.24)*(smoothstep(.36,.5,side)*1.3+.18)*warm*warm;`,
      finish: "c=paint;",
    }),
  );
  mesh.frustumCulled = false;

  // Loose squares. They leave the floor as the front passes and turn in the wind.
  const count = Math.round(1500 * air.rich);
  const r = random(11, 4);
  const bits = new THREE.InstancedBufferGeometry();
  bits.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1],
      3,
    ),
  );
  bits.setIndex([0, 1, 2, 0, 2, 3]);
  const from: number[] = [];
  for (let i = 0; i < count; i++) {
    const wall = i % 4 === 0,
      side = Math.floor(r() * 4),
      u = (r() * 2 - 1) * HALL,
      w = side % 2 ? HALL : -HALL;
    if (wall) from.push(side < 2 ? u : w, r() * 4.2, side < 2 ? w : u, r());
    else from.push((r() * 2 - 1) * HALL, 0, (r() * 2 - 1) * HALL, r());
  }
  bits.setAttribute(
    "from",
    new THREE.InstancedBufferAttribute(new Float32Array(from), 4),
  );
  bits.instanceCount = count;
  const flying = new THREE.Mesh(
    bits,
    coat(lit({ side: THREE.DoubleSide, vertexColors: false }), "bits", air, {
      head: "varying float hot;",
      vertexHead: "attribute vec4 from;\n",
      normal: "objectNormal=vec3(0.,1.,0.);",
      shape: `
float age=turned(from.xz)-from.w*.3,life=age/(1.1+from.w*1.3);hot=exp(-age*2.2);
transformed=vec3(0.,-1000.,0.);
if(waveTime>=0.&&life>0.&&life<1.){
  float turn=age*(3.+from.w*5.)+from.w*40.,tip=age*(2.+4.*fract(from.w*7.));
  vec3 p=position*.25*(1.-life);
  p.yz=mat2(cos(tip),sin(tip),-sin(tip),cos(tip))*p.yz;
  p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz;
  vec2 out_=normalize(from.xz-waveFrom+.01);
  transformed=from.xyz+p+vec3(out_.x*age*1.6,age*(2.2+from.w*2.6)-age*age*.7,out_.y*age*1.6);
  transformed.xz+=vec2(sin(age*3.+from.w*9.),cos(age*2.6+from.w*20.))*.35*age;
}`,
      color: "diffuseColor.rgb=mix(vec3(.3,.32,.33),vec3(.95,1.,.4),hot);",
      finish: "c=paint;",
    }),
  );
  flying.frustumCulled = false;
  return [mesh, flying];
}

// Green on the map of the ground: soft dark around the feet of the boxes.
export const feet = [
  ...grove.map((t) => ({ x: t.x, z: t.z, wide: t.size * 3.4 })),
  ...rocks.map((t) => ({ x: t.x, z: t.z, wide: t.r * 2 })),
  ...bushes.map((t) => ({ x: t.x, z: t.z, wide: t.size * 2 })),
  { ...seed, wide: 1 },
];
