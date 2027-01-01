// What makes the cliff a place: bushes on its ledges, a golden tree on the highest, the
// waterfall, and the spray where it lands.
import * as THREE from "three";
import { random } from "playx/walk";
import { cliff, pool, summit } from "./place";
import { Leaves } from "./leaf";
import type { Air } from "./paint";

export function ledges(leaves: Leaves) {
  const green = ["#3f8a46", "#4f9a3f", "#2f7658"];
  cliff.forEach((c, k) => {
    const r = random(k, 19);
    for (let i = 0; i < 5; i++) {
      // Toward the back of each ledge, where nobody climbs over the edge.
      const a = -Math.PI / 2 + (r() - 0.5) * 2.6,
        s = 0.6 + r() * 0.8;
      if (c === summit && i < 3) continue;
      leaves.add(
        {
          x: c.x + Math.cos(a) * c.r * 0.78,
          y: c.top,
          z: c.z + Math.sin(a) * c.r * 0.78,
          masses: [
            { x: 0, y: s * 0.8, z: 0, r: s * 1.5, h: s * 1.2 },
            { x: s, y: 0.5 * s, z: 0.4, r: s, h: s * 0.8 },
            { x: -s, y: 0.4 * s, z: 0.5, r: s * 1.1, h: s * 0.8 },
          ],
          tint: new THREE.Color(green[i % 3]),
          cards: 60,
          size: 1.3,
          deep: 2,
          wait: 1,
        },
        k * 9 + i + 500,
      );
    }
  });
}

export function waterfall(air: Air) {
  const [left, right] = [cliff[3], cliff[4]];
  const x = (left.x + left.r + right.x - right.r) / 2 + 0.5,
    z = right.z + 3.4,
    high = left.top - 1.5 - pool.level;
  const fall = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, high, 1, 1).translate(
      x,
      pool.level + high / 2,
      z,
    ),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: air.uniforms,
      vertexShader: `varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `${air.head}
varying vec2 at;
void main(){
  float come=smoothstep(4.6,6.,waveTime);
  float run=at.y*9.+time*1.5+noise2(vec2(at.x*7.,0.))*3.;
  float thread=noise2(vec2(at.x*16.,run))*.6+noise2(vec2(at.x*34.,run*2.))*.4;
  float side=smoothstep(0.,.25+.1*thread,at.x)*smoothstep(1.,.75-.1*thread,at.x);
  // It falls from the top when it first appears.
  float a=side*(.62+.5*thread)*smoothstep(1.-come*1.1,1.-come*1.1+.06,at.y);
  gl_FragColor=vec4(mix(vec3(.80,.91,.97),vec3(1.),smoothstep(.35,.7,thread)),clamp(a,0.,1.)*.95);
}`,
    }),
  );
  fall.renderOrder = 2;
  // Spray: a few soft sheets that face the eye.
  const puffs = new THREE.InstancedBufferGeometry();
  puffs.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
      3,
    ),
  );
  puffs.setIndex([0, 1, 2, 0, 2, 3]);
  const r = random(9, 2);
  puffs.setAttribute(
    "seat",
    new THREE.InstancedBufferAttribute(
      new Float32Array(
        Array.from({ length: 14 }, () => [
          x + (r() - 0.5) * 7,
          r(),
          z + 0.6 + r() * 3,
          r(),
        ]).flat(),
      ),
      4,
    ),
  );
  puffs.instanceCount = 14;
  const spray = new THREE.Mesh(
    puffs,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: air.uniforms,
      vertexShader: `${air.head}attribute vec4 seat;varying vec2 at;varying float thin;
void main(){at=position.xy;float t=fract(seat.y+time*.11*(.6+seat.w));
thin=sin(t*3.1416)*smoothstep(5.4,6.6,waveTime);
vec4 p=viewMatrix*vec4(seat.x,${pool.level.toFixed(2)}+.4+t*3.,seat.z,1.);p.xy+=position.xy*(1.+2.4*t);
gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec2 at;varying float thin;
void main(){gl_FragColor=vec4(.94,.98,1.,thin*.34*pow(max(0.,1.-dot(at,at)),1.5));}`,
    }),
  );
  spray.frustumCulled = false;
  spray.renderOrder = 3;
  return [fall, spray];
}
