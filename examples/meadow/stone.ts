// Every stone, from a boulder to the cliff, is one thing: a ball cut by planes, so it has
// broad faces, worn edges and a level top to stand on. Its sides stay close to a cylinder,
// where hands can hold it. Paint tells rock in the meadow from the blue cliff far away.
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { noise, random } from "playx/walk";
import { Scatter } from "playx/vista";
import { boulders, cliff, hill, rocks, type Rock } from "./place";
import { caster, coat, ink, lit, type Air, type Coat } from "./paint";

// Radius 1, from -1 to 1 in height. The top lies exactly at 1.
function crag(key: number, sides: number, detail: number, rough: number) {
  const r = random(key, 15),
    from = r() * 6.28;
  const cuts = [{ way: new THREE.Vector3(0, 1, 0), far: 1 }];
  const cut = (a: number, rise: number, far: number) =>
    cuts.push({
      way: new THREE.Vector3(Math.cos(a), rise, Math.sin(a)).normalize(),
      far,
    });
  for (let i = 0; i < sides; i++) {
    const a = from + ((i + (r() - 0.5) * 0.5) / sides) * Math.PI * 2;
    cut(a, (r() - 0.35) * 0.12, 0.86 + r() * 0.14);
    // Every other corner at the rim has broken off.
    if (i % 2) cut(a + 0.3, 0.6 + r() * 0.6, rough + r() * 0.2);
  }
  const ball = new THREE.IcosahedronGeometry(1, detail);
  ball.deleteAttribute("uv");
  ball.deleteAttribute("normal");
  const g = mergeVertices(ball, 1e-4);
  const p = g.attributes.position,
    v = new THREE.Vector3();
  const marks = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    // The nearest plane cuts it. Close to the next one is an edge.
    let first = 1.5,
      second = 1.5;
    for (const { way, far } of cuts) {
      const d = v.dot(way);
      if (d <= 0) continue;
      const at = far / d;
      if (at < first) [first, second] = [at, first];
      else second = Math.min(second, at);
    }
    const edge = 1 - Math.min(1, (second - first) / 0.06);
    const layer = noise(v.y * 7 + key * 3, Math.atan2(v.z, v.x) * 1.4);
    const level = v.y * first > 0.98;
    v.multiplyScalar(first - (level ? 0 : edge * 0.02 - (layer - 0.5) * 0.04));
    p.setXYZ(i, v.x, v.y, v.z);
    marks.set([edge, layer, 1], i * 3);
  }
  g.setAttribute("marks", new THREE.BufferAttribute(marks, 3));
  g.computeVertexNormals();
  return g;
}

export function stones(air: Air) {
  const own = (wait: string): Coat => ({
    head: "varying vec3 rock,cut;",
    // It rises out of the ground, a great one slowly.
    shape: `
vec2 root=instanceMatrix[3].xz;
vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
rock=vec3(position.x,position.y-1.,position.z)*size;
float age=turned(root)${wait},rest=pow(1.-clamp(age,0.,1.),3.);
transformed=waveTime<0.||age<=0.?vec3(0.,-1000.,0.):position-vec3(0.,rest*2.2,0.);`,
  });
  // Near rock: warm, in layers, with moss on top.
  const near = (body: Coat) =>
    coat(lit({ vertexColors: false }), "stone", air, {
      ...body,
      vertexHead: "attribute vec3 marks;",
      shape: body.shape + "cut=marks;",
      finish: `
vec3 up=(vec4(normal,0.)*viewMatrix).xyz;
float around=atan(rock.z,rock.x);
// Layers lie almost level, and rain has drawn strokes down across them.
float layer=noise2(vec2(around*1.1,rock.y*2.6+noise2(rock.xz*.7)*1.4)),rain=noise2(vec2(around*9.,rock.y*.7));
float stroke=layer*.55+rain*.3+noise2(vec2(around*16.,rock.y*7.))*.15;
c=mix(${ink("#857e73")},${ink("#bdae93")},smoothstep(.2,.75,stroke*.75+cut.y*.3));
// The edges are worn pale, and a dark seam shows here and there between layers.
c=mix(c,${ink("#eadfc4")},smoothstep(.4,1.,cut.x)*.65);
float seam=abs(fract(rock.y*.62+noise2(rock.xz*.8)*.5)-.5);
c*=1.-.34*smoothstep(.035,.0,seam)*smoothstep(.35,.6,noise2(vec2(around*2.3,floor(rock.y*.62)*7.)));
float moss=smoothstep(.6,.85,up.y+(noise2(rock.xz*2.6+7.)-.5)*.5);
c=mix(c,mix(${ink("#568a30")},${ink("#9cc648")},noise2(rock.xz*3.1)*.7+noise2(rock.xz*11.)*.3),clamp(moss,0.,1.)*.95);
c=sunlit(c,light);`,
    });
  // Far rock: cool, in tall strokes, streaked by rain.
  const far = (body: Coat) =>
    coat(lit({ vertexColors: false }), "cliff", air, {
      ...body,
      vertexHead: "attribute vec3 marks;",
      shape: body.shape + "cut=marks;",
      finish: `
vec3 up=(vec4(normal,0.)*viewMatrix).xyz;
float around=atan(rock.z,rock.x)*6.;
float streak=noise2(vec2(around*.8,rock.y*.06))*.55+noise2(vec2(around*3.1,rock.y*.16))*.45;
c=mix(${ink("#6d7d8b")},${ink("#b3bab6")},smoothstep(.22,.78,streak));
c=mix(c,${ink("#d5d6c8")},smoothstep(.5,1.,cut.x)*.5);
c*=1.-.28*smoothstep(.06,.0,abs(noise2(vec2(around*.55,rock.y*.04+4.))-.5));
// Ledges catch grass.
c=mix(c,mix(${ink("#568a30")},${ink("#a5cf4c")},noise2(rock.xz*1.3)*.6+noise2(rock.xz*6.)*.4),smoothstep(.6,.85,up.y+(noise2(rock.xz*.9)-.5)*.3));
c=sunlit(c,light);`,
    });
  const detail = air.software ? 9 : 17;
  const pile = (
    list: Rock[],
    sides: number,
    fine: number,
    paint: (own: Coat) => THREE.Material,
    wait: string,
    name: string,
  ) => {
    const body = own(wait),
      material = paint(body);
    return [0, 1, 2].map((k) => {
      const set = new Scatter(
        crag(k + sides, sides, fine, sides < 10 ? 1.04 : 1.2),
        material,
        24,
      );
      list.forEach((t, i) => {
        if (i % 3 !== k) return;
        // It reaches well into the ground, so no slope shows its foot.
        const deep = t.top - (hill(t.x, t.z) - 1.2 - t.r * 0.3);
        set.put(
          [t.x, t.top - deep / 2, t.z],
          [t.r, deep / 2, t.r],
          [0, t.turn, 0],
        );
      });
      const mesh = set.done();
      mesh.customDepthMaterial = caster(name, air, body);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    });
  };
  // Small ones lean on the rocks of the meadow. They are too low to matter to feet.
  const chips = rocks.map((t) => {
    const a = t.turn * 2;
    return {
      x: t.x + Math.cos(a) * t.r * 1.3,
      z: t.z + Math.sin(a) * t.r * 1.3,
      r: t.r * 0.42,
      top: t.top * 0.42,
      turn: a,
    };
  });
  return [
    ...pile([...rocks, ...chips, ...boulders], 9, detail, near, "-.1", "stone"),
    ...pile(cliff, 11, air.software ? 11 : 24, far, "", "cliff"),
  ];
}
