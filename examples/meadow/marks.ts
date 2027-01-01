// What shows the way: three wind chimes with a light over each, rings of petals in the air,
// and the wind that rises before the cliff.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { chimes, draught, rings } from "./place";
import type { Journey } from "./rules";
import { coat, lit, type Air } from "./paint";

const dye = (g: THREE.BufferGeometry, web: string) => {
  const c = new THREE.Color(web),
    n = g.attributes.position.count;
  const list = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(list, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(list, 3));
  g.deleteAttribute("uv");
  return g.index ? g.toNonIndexed() : g;
};
const glow = (
  air: Air,
  own: Record<string, THREE.IUniform>,
  vertex: string,
  fragment: string,
) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { ...air.uniforms, ...own },
    vertexShader: `${air.head}varying vec2 at;${vertex}`,
    fragmentShader: `${air.head}varying vec2 at;${fragment}`,
  });

export const colors = ["#ffd34d", "#7fe0ff", "#ff9ec4"];

export function marks(air: Air) {
  const group = new THREE.Group();
  const wood = coat(lit(), "post", air, {});
  const posts = chimes.map((c, i) => {
    const stand = new THREE.Group();
    stand.position.set(c.x + 0.5, c.y, c.z - 0.5);
    const frame = new THREE.Mesh(
      mergeGeometries([
        dye(
          new THREE.CylinderGeometry(0.06, 0.09, 2.5, 8).translate(0, 1.15, 0),
          "#8a6242",
        ),
        dye(
          new THREE.CylinderGeometry(0.045, 0.045, 1.1, 8)
            .rotateZ(1.57)
            .translate(-0.3, 2.3, 0),
          "#8a6242",
        ),
        dye(
          new THREE.BoxGeometry(0.34, 0.07, 0.34).translate(0, 2.43, 0),
          "#b5493a",
        ),
        dye(
          new THREE.CylinderGeometry(0.008, 0.008, 0.3, 5).translate(
            -0.72,
            2.15,
            0,
          ),
          "#e9dfc6",
        ),
      ]),
      wood,
    );
    frame.castShadow = true;
    const bell = new THREE.Group();
    bell.position.set(-0.72, 2.02, 0);
    const color = new THREE.Color(colors[i]);
    const glass = new THREE.MeshLambertMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.5,
    });
    bell.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 18, 10, 0, 6.3, 0, 2.1),
        glass,
      ),
      new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.24, 0.012).translate(0, -0.2, 0),
        wood,
      ),
      new THREE.Mesh(
        dye(
          new THREE.PlaneGeometry(0.11, 0.34).translate(0, -0.48, 0),
          "#fff6e0",
        ),
        coat(lit({ side: THREE.DoubleSide }), "slip", air, { light: "1." }),
      ),
    );
    (glass as THREE.Material).side = THREE.DoubleSide;
    dye((bell.children[1] as THREE.Mesh).geometry, "#e9dfc6");
    // A thin light that can be seen from anywhere, until the chime has sounded.
    const on = { value: 1 };
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      glow(
        air,
        { on, color: { value: color } },
        `void main(){at=uv;vec4 p=modelMatrix*vec4(0.,position.y*30.+15.,0.,1.);vec3 d=p.xyz-cameraPosition;
vec2 side=normalize(vec2(-d.z,d.x));p.xz+=side*position.x*(.5+length(d)*.016);gl_Position=projectionMatrix*viewMatrix*p;}`,
        `uniform float on;uniform vec3 color;void main(){float x=abs(at.x-.5)*2.;
gl_FragColor=vec4(color*on*(pow(1.-x,3.)*.9+.25*pow(1.-x,.7))*pow(1.-at.y,1.4)*smoothstep(5.,7.,waveTime)*(.85+.15*sin(time*2.+at.y*20.)),1.);}`,
      ),
    );
    beam.position.y = 2.4;
    beam.frustumCulled = false;
    stand.add(frame, bell, beam);
    group.add(stand);
    return { bell, on, glass, swing: 0 };
  });

  // A wreath of loose petals that turns. The next one to fly through is the bright one.
  const petal = new THREE.BufferGeometry();
  petal.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-0.17, 0, 0, 0, -0.07, 0.03, 0.17, 0, 0, 0, 0.07, 0.03],
      3,
    ),
  );
  petal.setIndex([0, 1, 2, 0, 2, 3]);
  const loops = rings.map((r, i) => {
    const state = { value: 0 };
    const mesh = new THREE.InstancedMesh(
      petal,
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { ...air.uniforms, state },
        vertexShader: `${air.head}uniform float state;varying vec3 tone;
void main(){float id=float(gl_InstanceID),one=hash2(vec2(id,2.)),a=id*.0873+time*.35*(windy*.9+.1)+one*.12;
float r=1.75+(one-.5)*.42,tip=time*2.*windy+one*40.;
vec3 p=position*(1.+.5*state);p.yz=mat2(cos(tip),sin(tip),-sin(tip),cos(tip))*p.yz;
p.xy=mat2(-sin(a),cos(a),-cos(a),-sin(a))*p.xy+vec2(cos(a),sin(a))*r;p.z+=(fract(one*17.)-.5)*.4;
tone=one<.5?vec3(1.,.55,.74):one<.8?vec3(1.,.86,.36):vec3(1.,.97,.93);tone=mix(tone*.9+.08,tone*1.12,state);
if(one>.45+.55*state)p=vec3(0.);
gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.);}`,
        fragmentShader:
          "varying vec3 tone;void main(){gl_FragColor=vec4(tone,1.);}",
      }),
      72,
    );
    mesh.frustumCulled = false;
    const next = rings[Math.min(i + 1, 4)],
      from = rings[Math.max(0, i - 1)];
    mesh.position.set(r.x, r.y, r.z);
    mesh.rotation.y = Math.atan2(next.x - from.x, next.z - from.z);
    group.add(mesh);
    return { mesh, state };
  });

  const blow = { value: 0 };
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(
      draught.r * 0.95,
      draught.r * 0.6,
      1,
      40,
      1,
      true,
    ),
    glow(
      air,
      { blow },
      `void main(){at=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`,
      `uniform float blow;void main(){
float lane=floor(at.x*46.),one=hash2(vec2(lane,3.)),run=fract(at.y*(1.2+one)-time*(.35+.3*one)+one*9.);
float line=smoothstep(.5,.1,abs(fract(at.x*46.)-.5))*smoothstep(0.,.3,run)*smoothstep(.55,.3,run)*step(.35,one);
gl_FragColor=vec4(vec3(.80,1.,.86)*line*blow*.55*smoothstep(0.,.08,at.y)*smoothstep(1.,.7,at.y),1.);}`,
    ),
  );
  column.frustumCulled = false;
  column.renderOrder = 4;
  group.add(column);
  return {
    mesh: group,
    move(j: Journey, now: number, calm: boolean) {
      const seen = j.wave.time > 5;
      posts.forEach((p, i) => {
        const rung = j.rung[i];
        p.on.value += ((rung ? 0 : 1) - p.on.value) * 0.05;
        p.swing = rung ? Math.max(0.2, p.swing * 0.992) : 0.12;
        if (j.events.includes("chime") && rung && p.on.value > 0.9) p.swing = 1;
        p.bell.rotation.z = calm ? 0 : Math.sin(now * 5 + i) * 0.5 * p.swing;
        p.glass.emissiveIntensity = rung
          ? 0.9
          : 0.45 + 0.15 * Math.sin(now * 2);
      });
      loops.forEach(({ mesh, state }, i) => {
        mesh.visible = seen && i >= j.ring && j.ring < rings.length;
        state.value = i === j.ring ? 1 : 0.25;
      });
      const grown = Math.min(1, Math.max(0, j.wind) / 2);
      blow.value = grown;
      column.visible = j.wind >= 0;
      column.scale.y = Math.max(0.01, grown) * 50;
      column.position.set(draught.x, 2.5 + grown * 25, draught.z);
    },
  };
}
