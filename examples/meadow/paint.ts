// One light and one air for the whole meadow, as in a painted anime landscape: the sunny
// side is the paint itself, shade is the same paint cooled toward teal, and distance melts
// into pale blue. The manner comes from Anime Meadow by Andrew DiZenzo, MIT. See NOTICE.md.
import * as THREE from "three";
import { HAZE, NOISE, type shareWave } from "playx/vista";
import {
  EDGE,
  FOOT,
  LEVEL,
  cliffAt,
  knoll,
  lake,
  middle,
  pool,
  seed,
} from "./place";
import type { Point } from "playx/walk";

export const sun = new THREE.Vector3(-0.62, 0.64, 0.36).normalize();
// Linear light. Shade is what is left of a colour where the sun does not reach.
const sunny = [1.08, 1.01, 0.88],
  shade = [0.16, 0.285, 0.38];

const n = (x: number) => x.toFixed(5);
export const vec3 = (v: ArrayLike<number>) =>
  `vec3(${n(v[0])},${n(v[1])},${n(v[2])})`;
const vec2 = (p: Point) => `vec2(${n(p.x)},${n(p.z)})`;
// A colour as painters write it. Shaders work in linear light.
export const ink = (web: string) => vec3(new THREE.Color(web).toArray());

export type Air = {
  uniforms: Record<string, THREE.IUniform>;
  head: string;
  software: boolean;
  // 1 draws everything. Phones and software renderers draw less.
  rich: number;
};
export function openAir(
  wave: ReturnType<typeof shareWave>,
  software: boolean,
  rich: number,
): Air {
  return {
    software,
    rich,
    uniforms: {
      ...wave.uniforms,
      time: { value: 0 },
      // 0 stills the wind for people who ask for less motion.
      windy: { value: 1 },
      // Feet of the walker, so grass parts around them.
      feet: { value: new THREE.Vector3() },
      // A map of the ground: soft shade under trees too far away for real shadows.
      blots: { value: null },
    },
    head: `${NOISE}${HAZE}${wave.glsl}
#ifndef MEADOW
#define MEADOW
uniform float time,windy;uniform vec3 feet;uniform sampler2D blots;
const vec3 SUN=${vec3(sun.toArray())};
// 0 to 1 and a little past it, for things that spring out of the ground.
float spring(float t){return t<=0.?0.:t>3.?1.:1.-exp(-4.4*t)*cos(7.2*t);}
// Seconds since the change came by. Its front is torn, as wind tears through grass.
float turned(vec2 at){
  float age=waveAge(at);
  if(waveTime<0.||age>12.)return age;
  return age+((noise2(at*.23+3.)-.5)*.75+(noise2(at*.95)-.5)*.2)*min(1.,length(at-waveFrom)/5.);
}
float lifted(float age){return smoothstep(0.,1.4,age);}
// The twins of trail() and hill() in place.ts.
float trail(float z){return 1.9*sin(z*.11+1.1)+.7*sin(z*.26+.4)-.9;}
float wet(float h,vec2 p,vec2 at,float r,float bed){return h+(bed-h)*(1.-smoothstep(r*.6,r*1.45,length(p-at)));}
float hill(vec2 p){
  float r=length(p);
  if(r<${n(LEVEL)})return 0.;
  float vale=.16+.84*smoothstep(4.,21.,abs(p.x-trail(p.y)));
  float roll=2.5+1.5*sin(p.x*.073+p.y*.031+.4)+1.2*sin(p.y*.084-p.x*.043+2.1);
  float high=9.+4.5*sin(p.x*.027+1.2)*cos(p.y*.019+.5)+2.4*sin(p.x*.061-p.y*.047);
  float h=smoothstep(${n(LEVEL)},46.,r)*roll*vale+smoothstep(${n(EDGE - 12)},${n(EDGE + 60)},length(p-${vec2(middle)}))*high*1.5;
  vec2 k=p-${vec2(knoll)};
  h+=${n(knoll.high)}*exp(-dot(k,k)/130.);
  h+=(${n(FOOT)}-h)*(1.-smoothstep(13.,27.,length((p-${vec2(cliffAt)})*vec2(.55,1.))));
  ${[lake, pool].map((w) => `h=wet(h,p,${vec2(w)},${n(w.r)},${n(w.bed)});`).join("")}
  return h;
}
// Metres from the rim of the bare soil. Below 0 is path, or the sand of a shore.
float turf(vec2 p){
  vec2 d=p-vec2(${n(seed.x)},${n(seed.z + 1.2)});
  float wide=.95+1.5*exp(-dot(d,d)/16.)-.35*smoothstep(20.,50.,abs(p.y));
  float way=abs(p.x-trail(p.y))-wide;
  ${[lake, pool].map((w) => `way=min(way,length(p-${vec2(w)})-${n(w.r * 1.12)});`).join("")}
  return way+(noise2(p*.45+9.)-.5)*1.7+(noise2(p*1.6)-.5)*.75;
}
// The green of the turf and of the feet of the grass, so the two melt together.
vec3 greenAt(vec2 p,float more){
  float tone=.55*noise2(p*.09+40.)+.45*noise2(p*.37+2.)+more;
  return mix(${ink("#5f9f3d")},${ink("#a3cb4e")},smoothstep(.25,.78,tone));
}
float gust(vec2 at){return smoothstep(.42,.86,noise2(at*.085-vec2(time*.62,time*.24)));}
vec2 wind(vec2 at){return vec2(.86,.34)*(.1+gust(at)*.62)*windy;}
vec3 sunlit(vec3 paint,float light){return paint*mix(${vec3(shade)},${vec3(sunny)},light);}
float blotAt(vec2 p){return 1.-.8*texture2D(blots,p/256.+.5).r;}
#endif
`,
  };
}

// A lit material with pieces of its own. shape, normal, seat and color are GLSL statements.
// finish sees paint (the colour) and light (0 shade, 1 sun) and sets c.
export type Coat = {
  head?: string;
  vertexHead?: string;
  fragmentHead?: string;
  normal?: string;
  // Sets transformed, in the space of the mesh.
  shape?: string;
  // Sets seat, the place in the world whose shadow falls on this vertex.
  seat?: string;
  color?: string;
  light?: string;
  finish?: string;
};
export function coat<M extends THREE.Material>(
  material: M,
  name: string,
  air: Air,
  own: Coat,
  uniforms: Record<string, THREE.IUniform> = {},
) {
  material.customProgramCacheKey = () => "meadow-" + name;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, air.uniforms, uniforms);
    const swap = (from: string, to?: string) => {
      if (to === undefined) return;
      s.vertexShader = s.vertexShader.replace(from, to);
      s.fragmentShader = s.fragmentShader.replace(from, to);
    };
    const head = air.head + (own.head ?? "") + "\n";
    s.vertexShader = head + (own.vertexHead ?? "") + "\n" + s.vertexShader;
    s.fragmentShader =
      head + (own.fragmentHead ?? "") + "\n" + s.fragmentShader;
    swap(
      "#include <beginnormal_vertex>",
      own.normal && `vec3 objectNormal;\n${own.normal}`,
    );
    swap(
      "#include <begin_vertex>",
      own.shape && `vec3 transformed;${own.shape}`,
    );
    swap(
      "#include <worldpos_vertex>",
      own.seat && `vec3 seat;${own.seat}\nvec4 worldPosition=vec4(seat,1.);`,
    );
    swap(
      "#include <map_fragment>",
      own.color && `#include <map_fragment>\n{${own.color}}`,
    );
    // The sun falls off softly around a shape, as with a broad brush. What it lights is
    // painted in one place, below, where sun and shade are known together.
    swap(
      "#include <lights_lambert_pars_fragment>",
      `#include <lights_lambert_pars_fragment>
float sunOn=0.;
void brush(const in IncidentLight ray,const in vec3 at,const in vec3 normal,const in vec3 eye,const in vec3 coatNormal,const in LambertMaterial m,inout ReflectedLight sum){
  sunOn+=${own.light ?? "smoothstep(-.06,.72,dot(normal,ray.direction))"}*ray.color.r;
}
#undef RE_Direct
#define RE_Direct brush`,
    );
    swap(
      "#include <envmap_fragment>",
      `{
  vec3 paint=diffuseColor.rgb,c;float light=clamp(sunOn,0.,1.);
  ${own.finish ?? "c=sunlit(paint,light);"}
  outgoingLight=c+totalEmissiveRadiance;
}`,
    );
  };
  return material;
}
export const lit = (extra: THREE.MeshLambertMaterialParameters = {}) =>
  new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });

// Shadows follow the same shape as the thing that throws them.
export const caster = (name: string, air: Air, own: Coat) =>
  coat(
    new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }),
    name + "-shadow",
    air,
    own,
  );

// Laid over everything in the meadow: distance, and the glow of things just made.
export const DISTANCE = `
float away=length(world-cameraPosition);
float thick=1.-exp(-pow(away/150.,1.35)*mix(.55,1.3,exp(-max(0.,world.y)/24.)));
vec3 haze=mix(vec3(.58,.78,.88),vec3(.98,.96,.84),sunward(world,SUN,5.,10.,90.)*.8);
gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,thick);
float fresh=turned(world.xz);
gl_FragColor.rgb+=vec3(.62,.68,.26)*exp(-max(0.,fresh)*2.6)*(1.-thick);
`;
