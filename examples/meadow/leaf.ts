// Leaves for trees and bushes. A crown is a heap of round masses covered in cards that face
// the eye and carry a painted spray of leaves. A card is lit by the mass it sits on, not by
// itself, so light falls over the crown in soft volumes while its outline stays leafy.
// The idea comes from Anime Meadow by Andrew DiZenzo, MIT.
import * as THREE from "three";
import { random } from "playx/walk";
import { caster, coat, lit, sun, type Air, type Coat } from "./paint";

export type Mass = { x: number; y: number; z: number; r: number; h: number };
export type Plant = {
  x: number;
  y: number;
  z: number;
  masses: Mass[];
  tint: THREE.Color;
  // How many cards, and how large in metres.
  cards: number;
  size: number;
  // How far sunlight reaches into it, in metres.
  deep: number;
  // Seconds after the change that it starts to open.
  wait: number;
  // Bushes stop at the ground.
  floor?: boolean;
};

// Four sprays on one sheet. Red is how bright a leaf is, green tells leaves apart.
function sprays() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const pen = canvas.getContext("2d")!;
  const r = random(7, 31);
  for (let k = 0; k < 4; k++) {
    pen.save();
    pen.beginPath();
    pen.rect((k % 2) * 256, (k >> 1) * 256, 256, 256);
    pen.clip();
    pen.translate((k % 2) * 256 + 128, (k >> 1) * 256 + 128);
    for (let i = 0; i < 84; i++) {
      // Leaves farther out are drawn first, so the middle lies on top.
      const out = 1 - i / 84,
        a = i * 2.4 + r() * 0.9,
        d = 101 * Math.sqrt(out) * (0.82 + r() * 0.3),
        long = 18 + r() * 9,
        wide = long * (0.48 + r() * 0.16);
      pen.save();
      pen.translate(Math.cos(a) * d, Math.sin(a) * d);
      pen.rotate(a + (r() - 0.5) * 1.5);
      const tone = Math.round(70 + 150 * r() * (0.55 + 0.45 * (1 - out)));
      pen.fillStyle = `rgb(${tone},${Math.round(r() * 255)},0)`;
      pen.beginPath();
      pen.moveTo(-long * 0.75, 0);
      pen.quadraticCurveTo(-long * 0.1, -wide, long * 0.95, 0);
      pen.quadraticCurveTo(-long * 0.1, wide, -long * 0.75, 0);
      pen.fill();
      pen.restore();
    }
    pen.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  // Without this the clear parts are black, and draw a dark line round every leaf.
  map.premultiplyAlpha = true;
  return map;
}

export class Leaves {
  private readonly data = {
    foot: [] as number[],
    mass: [] as number[],
    spray: [] as number[],
    skin: [] as number[],
    tint: [] as number[],
  };
  constructor(private readonly air: Air) {}
  add(p: Plant, key: number) {
    const r = random(key, 61);
    const { masses } = p;
    const area = masses.reduce((sum, m) => sum + m.r * (m.r + m.h), 0);
    const heart = new THREE.Vector3();
    for (const m of masses) heart.add(new THREE.Vector3(m.x, m.y, m.z));
    heart.divideScalar(masses.length).y -= p.deep * 0.3;
    const cards = p.cards * this.air.rich,
      grow = p.size / Math.sqrt(Math.max(0.3, this.air.rich));
    const at = new THREE.Vector3(),
      skin = new THREE.Vector3();
    for (const own of masses) {
      const many = Math.round((cards * own.r * (own.r + own.h)) / area),
        turn = r() * 6.28;
      for (let i = 0; i < many; i++) {
        // An even spread over the mass. One card in five sits deeper and closes the gaps.
        const deep = i % 5 === 4,
          v = 1 - (2 * (i + r())) / many,
          a = turn + i * 2.4 + (r() - 0.5) * 0.5,
          flat = Math.sqrt(1 - v * v);
        const lump = 1 + 0.1 * Math.sin(a * 3 + turn) * flat;
        const far = (deep ? 0.6 : 0.82 + r() * 0.24) * lump;
        const x = Math.cos(a) * flat * own.r * far,
          y = v * own.h * far,
          z = Math.sin(a) * flat * own.r * far;
        at.set(own.x + x, own.y + y, own.z + z);
        if (p.floor && at.y < p.size * 0.15) continue;
        // Leave out what other masses bury, and measure the leaves toward the sun.
        let buried = false,
          thick = 0;
        for (const m of masses) {
          const qx = (at.x - m.x) / m.r,
            qy = (at.y - m.y) / m.h,
            qz = (at.z - m.z) / m.r,
            inside = qx * qx + qy * qy + qz * qz;
          if (m !== own && inside < 0.52) {
            buried = true;
            break;
          }
          const ux = sun.x / m.r,
            uy = sun.y / m.h,
            uz = sun.z / m.r,
            k = ux * ux + uy * uy + uz * uz,
            b = qx * ux + qy * uy + qz * uz,
            e = b * b - k * (inside - 0.9);
          if (e <= 0) continue;
          const root = Math.sqrt(e);
          thick += (Math.max(0, root - b) - Math.max(0, -root - b)) / k;
        }
        if (buried) continue;
        skin.set(x / own.r, y / own.h, z / own.r).normalize();
        at.sub(heart).normalize();
        skin.multiplyScalar(0.68).addScaledVector(at, 0.42);
        skin.y += 0.05;
        skin.normalize();
        const { data } = this;
        data.foot.push(p.x, p.y, p.z, p.wait + own.y * 0.05 + r() * 0.05);
        data.mass.push(own.x, own.y, own.z, Math.exp((-thick * 1.3) / p.deep));
        data.spray.push(x, y, z, grow * (deep ? 1.15 : 0.74 + r() * 0.42));
        data.skin.push(skin.x, skin.y, skin.z, r());
        // Darker underneath, where the sky does not reach either.
        const low = 0.8 + 0.2 * Math.min(1, Math.max(0, skin.y + 0.7));
        const tone = low * (0.92 + r() * 0.16);
        data.tint.push(p.tint.r * tone, p.tint.g * tone, p.tint.b * tone);
      }
    }
  }
  // Everything added so far, in one draw call.
  done() {
    const card = new THREE.InstancedBufferGeometry();
    card.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
        3,
      ),
    );
    card.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [name, list] of Object.entries(this.data))
      card.setAttribute(
        name,
        new THREE.InstancedBufferAttribute(
          new Float32Array(list),
          name === "tint" ? 3 : 4,
        ),
      );
    card.instanceCount = this.data.tint.length / 3;
    const sheet = { value: sprays() };
    const own: Coat = {
      head: "varying vec2 leafAt;varying vec3 leafTint,leafSkin;varying vec3 leafSun;uniform sampler2D sheet;",
      vertexHead:
        "attribute vec4 foot,mass,spray,skin;attribute vec3 tint;vec3 shelter;\n",
      normal: "objectNormal=skin.xyz;",
      shape: `
leafAt=vec2(0.);leafTint=leafSkin=leafSun=vec3(0.);shelter=vec3(0.);transformed=vec3(0.,-1000.,0.);
float one=skin.w,came=turned(foot.xz),age=came-foot.w,own=age-.05-fract(one*7.31)*.25;
// The sun looks along straight lines. It draws fewer cards, each larger.
bool casting=projectionMatrix[3][3]>.5;
if(waveTime>=0.&&own>0.&&!(casting&&one>.45)){
  float swell=spring(age*1.1),open=spring(own*1.25);
  vec3 body=mass.xyz*mix(vec3(.4,.62,.4),vec3(1.),swell)+spray.xyz*swell;
  vec3 p=vec3(foot.x,foot.y*lifted(came),foot.z)+body;
  vec2 blow=wind(foot.xz+body.xz),shake=vec2(sin(time*2.3+one*41.),cos(time*1.9+one*67.))*windy;
  p.xz+=(wind(foot.xz)+vec2(sin(time*.9+foot.x),cos(time*.7+foot.z))*.06*windy)*body.y*body.y*.0045;
  p.xz+=blow*.13+shake*(.012+.035*length(blow));
  p.y-=dot(blow,skin.xz)*.1;
  float size=spray.w*open*(casting?1.3:1.);
  vec3 look=casting?SUN:normalize(cameraPosition-p);
  if(!casting){
    // Leaves against the lens draw in. Those of a bush part around the walker.
    size*=smoothstep(.5,1.7,distance(cameraPosition,p)-size*.3);
    vec2 from=p.xz-feet.xz;
    p.xz+=from/max(length(from),.05)*smoothstep(1.,.25,length(from))*smoothstep(1.7,.9,p.y-feet.y)*.34;
  }
  // Leaning a little toward the way the mass faces, cards cut into each other like leaves.
  vec3 f=normalize(look+skin.xyz*.3),side=normalize(vec3(f.z+.001,0.,-f.x)),rise=cross(f,side);
  float turn=one*91.+shake.y*(.05+.16*length(blow)),c0=cos(turn),s0=sin(turn);
  vec3 out_=(side*c0+rise*s0)*position.x+(rise*c0-side*s0)*position.y;
  vec2 cell=vec2(step(.5,fract(one*17.3)),step(.5,fract(one*31.7)));
  leafAt=(cell+position.xy*.5+.5)*.5;
  leafTint=tint;leafSkin=normalize(skin.xyz+out_*.3);
  leafSun=vec3(mass.w,1.-abs(dot(skin.xyz,look)),smoothstep(14.,60.,distance(cameraPosition,p)));
  // Its own crown must not shade it twice: look for shadows a way toward the sun.
  shelter=p+skin.xyz*.3+SUN*(1.-mass.w*.5)*2.4;
  transformed=p+out_*size*.5;
}`,
      seat: "seat=shelter;",
    };
    const paint = coat(
      lit({
        side: THREE.DoubleSide,
        vertexColors: false,
        alphaTest: 0.42,
        alphaToCoverage: true,
      }),
      "leaf",
      this.air,
      {
        ...own,
        fragmentHead:
          "vec4 leaf_(){vec4 t=texture2D(sheet,leafAt);return vec4(t.rgb/max(t.a,.01),t.a);}",
        color: `
vec4 leaf=leaf_();
diffuseColor=vec4(leafTint,leaf.a);`,
        // Light belongs to the mass. Single leaves stand out where the sun strikes and
        // melt together in the shade.
        light:
          "smoothstep(-.32,.82,dot(normalize((viewMatrix*vec4(leafSkin,0.)).xyz),ray.direction))*leafSun.x",
        finish: `
vec4 leaf=leaf_();
float one=(leaf.r-.5)*mix(.12,.66,smoothstep(.1,.75,light))*(1.-leafSun.z*.7);
float bright=clamp(light+one,0.,1.);
// Golden leaves stay warm in the shade. Green ones turn to teal.
float gold=smoothstep(.5,1.25,paint.r/max(paint.g,.001));
vec3 dark=paint*mix(vec3(.42,.8,1.06),vec3(1.,.72,.5),gold);
vec3 high=paint*mix(vec3(2.5,1.75,1.05),vec3(1.5,1.55,1.1),gold);
c=mix(dark,paint,smoothstep(0.,.35,bright));
c=mix(c,high,smoothstep(.42,1.,bright)*(.7+.4*(leaf.g-.5)));
c=mix(sunlit(c,bright),c*mix(vec3(.52,.42,.3),vec3(1.06,1.,.9),bright),gold);
// Toward the sun the thin rim of a crown glows.
vec3 eye=normalize(-(vec4(vViewPosition,0.)*viewMatrix).xyz);
c+=paint*vec3(1.9,1.5,.5)*pow(max(0.,dot(eye,SUN)),3.)*(.1+.9*leafSun.y*leafSun.y)*(.4+leaf.r)*light;`,
      },
      { sheet },
    );
    const shadow = caster("leaf", this.air, own);
    const compile = shadow.onBeforeCompile;
    shadow.onBeforeCompile = (s, renderer) => {
      compile(s, renderer);
      s.uniforms.sheet = sheet;
      // Holes that line up with the sun let flecks of light through the whole crown.
      s.fragmentShader = s.fragmentShader
        .replace("void main() {", "varying vec3 flecks;void main() {")
        .replace(
          "#include <clipping_planes_fragment>",
          `if(texture2D(sheet,leafAt).a<.42)discard;
vec2 q=flecks.xz-SUN.xz/SUN.y*flecks.y;
if(noise2(q*2.1+3.)*.6+noise2(q*5.1)*.4>.66)discard;`,
        );
      s.vertexShader = s.vertexShader
        .replace("void main() {", "varying vec3 flecks;void main() {")
        .replace(
          "#include <project_vertex>",
          "flecks=transformed;\n#include <project_vertex>",
        );
    };
    shadow.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(card, paint);
    mesh.customDepthMaterial = shadow;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }
}
