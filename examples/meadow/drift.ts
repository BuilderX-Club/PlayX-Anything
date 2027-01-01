// What moves in the air: petals on the wind, butterflies over the flowers, birds far off.
import * as THREE from "three";
import { random } from "playx/walk";
import { hill } from "./place";
import type { Air } from "./paint";

function many(
  air: Air,
  count: number,
  shape: number[],
  faces: number[],
  seat: (r: () => number) => number[],
  vertex: string,
  fragment: string,
) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(shape, 3));
  g.setIndex(faces);
  const r = random(count, 12);
  const seats = Array.from({ length: count }, () => seat(r)).flat();
  g.setAttribute(
    "seat",
    new THREE.InstancedBufferAttribute(new Float32Array(seats), 4),
  );
  g.instanceCount = count;
  const mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: air.uniforms,
      vertexShader: `${air.head}attribute vec4 seat;varying vec3 tone;varying vec2 in_;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){float one=seat.w;vec3 p=position;in_=position.xz;tone=vec3(1.);${vertex}
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 tone;varying vec2 in_;void main(){${fragment}}`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}

export function drift(air: Air) {
  const gone = "p=vec3(0.,-1000.,0.);";
  const petals = many(
    air,
    Math.round(260 * air.rich),
    [-1, 0, 0, 0, 0, -0.5, 1, 0, 0, 0, 0, 0.5],
    [0, 1, 2, 0, 2, 3],
    (r) => [r() * 44, r(), r() * 44, r()],
    `
// They fill a block of air around the walker and come round again.
vec2 at=seat.xz+vec2(time*(.9+one*.8),time*(.35+one*.4))*windy;
at=cameraPosition.xz+mod(at-cameraPosition.xz,44.)-22.;
float age=turned(at);
float fall=fract(seat.y-time*(.03+.03*one)*windy);
p.xz*=.045+.04*one;p.yz=spin(time*(1.5+one*3.)*windy+one*40.)*p.yz;p.xz=spin(time*one*2.*windy+one*90.)*p.xz;
p+=vec3(at.x,hill(at)+.2+fall*6.+sin(time*1.3+one*50.)*.35,at.y);
tone=one<.5?vec3(.98,.86,.90):one<.8?vec3(.80,.90,.45):vec3(1.,.88,.45);
if(waveTime<0.||age<.6||length(at-cameraPosition.xz)<1.2)${gone}`,
    "gl_FragColor=vec4(tone,1.);",
  );
  const r0 = Math.round(26 * air.rich);
  const butterflies = many(
    air,
    r0,
    // Two wings, hinged on the z axis.
    [
      0, 0, -0.35, 1, 0, -0.75, 0.8, 0, 0.55, 0, 0, 0.35, -1, 0, -0.75, -0.8, 0,
      0.55,
    ],
    [0, 2, 1, 0, 3, 2, 0, 4, 5, 0, 5, 3],
    (r) => {
      const a = r() * 6.28,
        far = 3 + r() * 20;
      return [Math.cos(a) * far, 0.55 + r() * 0.7, Math.sin(a) * far, r()];
    },
    `
float t=time*(.35+one*.3)+one*60.,age=turned(seat.xz)-2.-one*2.;
float flap=abs(sin(time*(9.+one*5.)))*1.25-.15;
p*=.075;float across=p.x;p.x=across*cos(flap);p.y=abs(across)*sin(flap);
vec2 path=vec2(sin(t*1.3)+.5*sin(t*2.9),cos(t)+.5*cos(t*2.3));
vec2 go=vec2(1.3*cos(t*1.3)+1.45*cos(t*2.9),-sin(t)-1.15*sin(t*2.3));
p.xz=spin(atan(go.x,-go.y))*p.xz;
p+=vec3(seat.x+path.x*1.6,hill(seat.xz)+seat.y+.25*sin(t*4.),seat.z+path.y*1.6);
tone=one<.4?vec3(1.,.97,.90):one<.7?vec3(.99,.80,.30):vec3(.55,.72,.98);
if(waveTime<0.||age<0.)${gone}`,
    "float rim=smoothstep(.55,.8,abs(in_.x));gl_FragColor=vec4(mix(tone,tone*vec3(.42,.36,.38),rim),1.);",
  );
  const birds = many(
    air,
    9,
    [
      0, 0, -0.3, 1, 0, -0.05, 0.45, 0, 0.22, 0, 0, 0.3, -1, 0, -0.05, -0.45, 0,
      0.22,
    ],
    [0, 2, 1, 0, 3, 2, 0, 4, 5, 0, 5, 3],
    (r) => [r() * 6.28, 24 + r() * 16, 38 + r() * 34, r()],
    `
float t=seat.x+time*(.05+.02*one)*(one<.5?1.:-1.);
float flap=sin(time*(4.+one*3.))*.6*smoothstep(-.2,.6,sin(time*.5+one*30.))+.25;
p*=.85;float across=p.x;p.x=across*cos(flap);p.y=abs(across)*sin(flap);
p.xz=spin(-t+(one<.5?3.14:0.))*p.xz;
p+=vec3(cos(t)*seat.z-8.,seat.y,sin(t)*seat.z-46.);
if(waveTime<4.5)${gone}`,
    "gl_FragColor=vec4(.20,.30,.40,1.);",
  );
  return [petals, butterflies, birds];
}
