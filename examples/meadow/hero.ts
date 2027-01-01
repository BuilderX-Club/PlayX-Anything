// The traveller: one skinned figure, moved by clips that follow metres walked and climbed.
// Cloak, scarf and the leaf to glide on hang from the bones. Sources in NOTICE.md.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import model from "./hero/traveller.glb";
import clothArt from "./hero/cloth.webp";
import headArt from "./hero/head.webp";
import type { Journey } from "./rules";
import { coat, lit, type Air, type Coat } from "./paint";

// Metres in the meadow for one in the model.
const SIZE = 0.84;
// Pace of each clip in model metres a second, and metres of one full cycle.
const GAITS = [
  { name: "idle", pace: 0, long: 1.3 },
  { name: "walk", pace: 1.5, long: 1.6 },
  { name: "jog", pace: 5.4, long: 5.4 },
  { name: "sprint", pace: 8.3, long: 5.8 },
] as const;
const ease = (from: number, to: number, k: number) => from + (to - from) * k;
const smooth = (t: number) => (
  (t = Math.min(1, Math.max(0, t))),
  t * t * (3 - 2 * t)
);

const dye = (g: THREE.BufferGeometry, web: string) => {
  const c = new THREE.Color(web),
    n = g.attributes.position.count,
    list = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(list, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(list, 3));
  g.deleteAttribute("uv");
  return g.index ? g.toNonIndexed() : g;
};

// Two tones with a soft edge. Shade keeps the warmth of skin and the blue of the sky.
const tone = (shade: string, edge = "0.,.13") => ({
  light: `smoothstep(${edge},dot(normal,ray.direction))`,
  finish: `
c=paint*mix(${shade},vec3(1.1,1.02,.9),light);
vec3 eye=normalize(vViewPosition);
float rim=smoothstep(.58,.78,1.-max(0.,dot(normal,eye)));
c+=(paint*.5+.06)*rim*(.25+.75*light)*smoothstep(-.3,.5,normal.y);`,
});

export async function traveller(air: Air) {
  const art = new THREE.TextureLoader();
  const [glb, cloth, head] = await Promise.all([
    new GLTFLoader().parseAsync(model.slice().buffer, ""),
    art.loadAsync(clothArt),
    art.loadAsync(headArt),
  ]);
  for (const map of [cloth, head]) {
    map.flipY = false;
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
  }
  const flow = { value: new THREE.Vector3() };
  const sway: Coat = {
    vertexHead: "uniform vec3 flow;",
    shape: `transformed=position;
float loose=smoothstep(1.86,1.5,position.y)*smoothstep(-.02,-.12,position.z)+.35*smoothstep(1.7,1.55,position.y);
transformed.z-=loose*(flow.z*.045+sin(time*6.+position.y*20.)*.006*(.3+flow.z));
transformed.x+=loose*(flow.x*.03+sin(time*4.7+position.x*16.)*.005);
transformed.y+=loose*flow.y*.05;`,
  };
  const painted = (name: string, map: THREE.Texture, own: Coat, clip = 0) =>
    coat(
      lit({
        map,
        vertexColors: false,
        alphaTest: clip,
        side: THREE.DoubleSide,
      }),
      "hero-" + name,
      air,
      own,
      { flow },
    );
  const looks: Record<string, THREE.Material> = {
    cloth: painted("cloth", cloth, tone("vec3(.40,.46,.60)")),
    skin: painted("skin", head, tone("vec3(.74,.56,.58)", ".02,.1"), 0.5),
    hair: painted("hair", head, {
      ...sway,
      ...tone("vec3(.46,.42,.56)"),
      finish:
        tone("vec3(.46,.42,.56)").finish +
        `float shine=dot(normal,normalize(eye+vec3(0.,1.1,0.)));
c+=paint*.55*smoothstep(.86,.9,shine)*smoothstep(.99,.95,shine)*light;`,
    }),
  };
  const figure = glb.scene;
  let lids: THREE.Mesh | undefined;
  figure.traverse((n) => {
    if (!(n instanceof THREE.Mesh)) return;
    n.material = looks[(n.material as THREE.Material).name];
    n.castShadow = n.receiveShadow = true;
    n.frustumCulled = false;
    if (n.morphTargetInfluences) lids = n;
  });
  const root = new THREE.Group(),
    body = new THREE.Group();
  body.scale.setScalar(SIZE);
  body.add(figure);
  root.add(body);
  root.updateMatrixWorld(true);

  // Things worn are made where they sit in the model, then handed to a bone.
  const worn = new THREE.Group();
  const chest = figure.getObjectByName("spine_03")!;
  worn.matrix.copy(chest.matrixWorld).invert().multiply(figure.matrixWorld);
  worn.matrixAutoUpdate = false;
  chest.add(worn);
  const sheet = new THREE.PlaneGeometry(1, 1, 18, 16);
  const p = sheet.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 - p.getY(i),
      over = smooth(t / 0.17),
      a = p.getX(i) * (3.3 - over * 1.05 - t * 0.2);
    p.setXYZ(
      i,
      Math.sin(a) * (0.1 + over * 0.15 + t * 0.13),
      1.575 - over * 0.085 - t * 0.9,
      -0.035 - Math.cos(a) * (0.085 + over * 0.075 + t * 0.15),
    );
  }
  sheet.computeVertexNormals();
  const cloak = new THREE.Mesh(
    dye(sheet, "#cf4630"),
    coat(
      lit({ side: THREE.DoubleSide }),
      "hero-cloak",
      air,
      {
        head: "varying float hem,foldAt;",
        vertexHead: "uniform vec3 flow;",
        shape: `
float t=clamp((1.49-position.y)/.9,0.,1.);hem=t;foldAt=atan(position.x,-position.z-.035);transformed=position;
float ripple=sin(time*7.-t*5.+foldAt*3.)*.06*t*(.2+length(flow));
float pleat=cos(foldAt*9.)*.022*smoothstep(.1,.7,t);
transformed.xz+=normalize(vec2(position.x,position.z+.035))*pleat;
// The cloth keeps its length: it swings up on an arc instead of being pulled.
float swing=min(.8,flow.z*.34+max(0.,flow.y)*.7)*smoothstep(0.,.45,t),drop=1.49-position.y;
if(drop>0.){transformed.y=1.49-drop*cos(swing);transformed.z-=drop*sin(swing);}
transformed.z+=ripple-.02*t;transformed.x+=t*t*flow.x*.3;`,
        light: "smoothstep(-.02,.14,dot(normal,ray.direction))",
        finish: `
paint*=1.-.2*smoothstep(.2,-.9,cos(foldAt*9.))*smoothstep(.12,.6,hem);
paint=mix(paint,vec3(.86,.60,.20),smoothstep(.915,.93,hem)*smoothstep(.985,.97,hem));
c=paint*mix(vec3(.42,.36,.52),vec3(1.1,1.02,.9),light);`,
      },
      { flow },
    ),
  );
  cloak.castShadow = true;
  cloak.frustumCulled = false;
  const solid = coat(lit(), "hero-worn", air, tone("vec3(.44,.40,.54)"));
  const part = (...list: THREE.BufferGeometry[]) => {
    const mesh = new THREE.Mesh(mergeGeometries(list), solid);
    mesh.castShadow = true;
    return mesh;
  };
  worn.add(
    cloak,
    part(
      dye(
        new THREE.TorusGeometry(0.098, 0.042, 10, 22)
          .rotateX(1.5)
          .scale(1.08, 1, 1)
          .translate(0, 1.55, -0.03),
        "#dd5a3b",
      ),
      dye(
        new THREE.TorusGeometry(0.115, 0.034, 10, 22)
          .rotateX(1.72)
          .scale(1.1, 1, 1)
          .translate(0, 1.512, -0.022),
        "#c94a30",
      ),
    ),
  );

  // A leaf of the meadow pinned in the hair, so the back of the head is someone's too.
  const pin = new THREE.Group();
  const skull = figure.getObjectByName("Head")!;
  pin.matrix.copy(skull.matrixWorld).invert().multiply(figure.matrixWorld);
  pin.matrixAutoUpdate = false;
  skull.add(pin);
  const leaf = (web: string, long: number, turn: number) => {
    const g = new THREE.CircleGeometry(1, 14);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const [u, v] = [at.getX(i), at.getY(i)];
      // Pointed at both ends and folded along the rib.
      at.setXYZ(
        i,
        u * 0.36 * (1 - v * v * 0.45) * long,
        v * long,
        Math.abs(u) * 0.14 * long,
      );
    }
    g.computeVertexNormals();
    return dye(
      g
        .translate(0, long, 0)
        .rotateZ(turn)
        .rotateY(2.2)
        .translate(0.088, 1.765, -0.088),
      web,
    );
  };
  const sprig = part(leaf("#7cc043", 0.066, -0.5), leaf("#4f9a35", 0.05, 0.45));
  (sprig.material as THREE.Material).side = THREE.DoubleSide;
  pin.add(sprig);

  // The leaf: one broad blade with a rib, arched like a wing. Its stalk is the handle.
  const blade = new THREE.PlaneGeometry(1, 1, 16, 12).rotateX(-Math.PI / 2);
  const q = blade.attributes.position,
    tint = new Float32Array(q.count * 3);
  const dark = new THREE.Color("#4f9a35"),
    pale = new THREE.Color("#b6dd58"),
    mix = new THREE.Color();
  for (let i = 0; i < q.count; i++) {
    const u = q.getX(i) * 2,
      v = q.getZ(i) + 0.5,
      wide = 0.62 * Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.05)) ** 0.75;
    const vein = Math.abs(((v * 7 + Math.abs(u) * 1.6) % 1) - 0.5) * 2;
    mix.copy(dark).lerp(pale, 0.25 + 0.5 * vein * (1 - Math.abs(u) * 0.4));
    if (Math.abs(u) < 0.07) mix.copy(pale);
    mix.toArray(tint, i * 3);
    q.setXYZ(
      i,
      (v - 0.5) * 2.3,
      0.34 - u * u * 0.12 - ((v - 0.5) * 2) ** 2 * 0.34,
      u * wide,
    );
  }
  blade.setAttribute("color", new THREE.BufferAttribute(tint, 3));
  blade.deleteAttribute("uv");
  blade.computeVertexNormals();
  const wing = new THREE.Mesh(
    blade,
    coat(lit({ side: THREE.DoubleSide }), "wing", air, {
      light: ".35+.65*smoothstep(-.2,.7,dot(normal,ray.direction))",
    }),
  );
  wing.castShadow = true;
  // Tipped up at the front, so its face can be seen from behind.
  wing.rotation.x = 0.5;
  const glider = new THREE.Group();
  glider.add(
    wing,
    part(
      dye(
        new THREE.CylinderGeometry(0.018, 0.018, 0.66, 8).rotateZ(1.57),
        "#8f6b3a",
      ),
    ),
  );
  glider.position.set(0, 2.1, 0.07);
  body.add(glider);

  const mixer = new THREE.AnimationMixer(figure);
  const play = Object.fromEntries(
    glb.animations.map((clip) => {
      const action = mixer.clipAction(clip);
      action.setEffectiveWeight(0).play();
      return [clip.name, { action, long: clip.duration, weight: 0 }];
    }),
  );
  const last = new THREE.Vector3();
  let lean = 0,
    open = 0,
    tilt = 0,
    pace = 0,
    gait = 0,
    grip = 0,
    age = 0,
    fell = 0,
    landed = 9;
  return {
    mesh: root,
    // Once for every step of the clock.
    step(j: Journey) {
      const moved = last.set(
        j.x - root.position.x,
        j.y - root.position.y,
        j.z - root.position.z,
      );
      const turn = Math.atan2(
        Math.sin(j.facing - root.rotation.y),
        Math.cos(j.facing - root.rotation.y),
      );
      const fast = Math.min(12, (Math.hypot(moved.x, moved.z) * 60) / SIZE);
      const { mode } = j;
      root.position.set(j.x, j.y, j.z);
      root.rotation.y = j.facing;
      age += 1 / 60;
      pace = ease(pace, mode === "foot" ? fast : 0, 0.2);
      if (mode === "foot") {
        if (fell > 0.25) landed = 0;
        fell = 0;
      } else fell = mode === "air" ? fell + 1 / 60 : 0;
      landed += 1 / 60;

      const want: Record<string, number> = {};
      if (mode === "foot") {
        // Between two gaits both play at one phase, so feet meet the ground together.
        let i = 0;
        while (i < GAITS.length - 2 && pace > GAITS[i + 1].pace) i++;
        const [a, b] = [GAITS[i], GAITS[i + 1]],
          k = Math.min(1, Math.max(0, (pace - a.pace) / (b.pace - a.pace)));
        gait = (gait + pace / 60 / ease(a.long, b.long, k)) % 1;
        const soft = Math.max(0, 1 - landed / 0.4) * Math.max(0, 1 - pace / 2);
        want[a.name] = (1 - k) * (1 - soft);
        want[b.name] = k * (1 - soft);
        want.land = soft;
      } else if (mode === "climb") {
        grip = (((grip + moved.y / SIZE / 1.35) % 1) + 1) % 1;
        want.climb = 1;
      } else want[mode] = 1;
      const quick = mode === "foot" ? 0.22 : 0.18;
      for (const [name, t] of Object.entries(play)) {
        t.weight = ease(t.weight, want[name] ?? 0, quick);
        t.action.setEffectiveWeight(t.weight);
        t.action.time =
          name === "climb"
            ? grip * t.long
            : name === "walk" || name === "jog" || name === "sprint"
              ? gait * t.long
              : name === "land"
                ? Math.min(t.long * 0.98, 0.1 + landed)
                : age % t.long;
      }
      mixer.update(0);

      tilt = ease(tilt, mode === "glide" ? 0.34 : 0, 0.12);
      lean = ease(
        lean,
        Math.max(-0.4, Math.min(0.4, -turn * (mode === "glide" ? 9 : 2.2))),
        0.12,
      );
      open = ease(open, mode === "glide" ? 1 : 0, mode === "glide" ? 0.2 : 0.3);
      body.rotation.set(tilt, 0, lean);
      glider.scale.setScalar(Math.max(0.001, open * 1.15));
      glider.visible = open > 0.02;
      // A blink every few seconds.
      if (lids)
        lids.morphTargetInfluences![0] = Math.max(
          0,
          1 - Math.abs((age % 3.7) - 0.1) * 14,
        );
      // In the space of the body: what cloth and hair feel of the wind and of moving.
      flow.value.lerp(
        last.set(
          -turn * 6,
          Math.max(-1, Math.min(1.5, -moved.y * 8)),
          Math.min(1.3, fast * 0.13),
        ),
        0.12,
      );
    },
  };
}
