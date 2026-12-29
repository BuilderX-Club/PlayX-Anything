import * as T from "three";
import {
  V,
  at,
  base,
  near,
  clamp,
  range,
  choose,
  rand,
  goal,
  tau,
  geo,
  bend,
} from "./track.js";
import { texture, halo } from "./garage.js";
const col = (c) => new T.Color(c),
  flat = (color, opts = {}) =>
    new T.MeshBasicMaterial({ color, side: T.DoubleSide, ...opts });
const Y = V(0, 1, 0),
  Z = V(0, 0, 1);
function facade(style) {
  return texture(256, 512, (c, w, h) => {
    const warm = style === 4;
    if (warm) {
      c.fillStyle = "#40171c";
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 8; j++) {
        const x = 32 * j;
        c.fillStyle = j % 3 ? "#ea771e" : "#822719";
        c.fillRect(x + 3, 68, 26, 298);
        c.fillStyle = j % 2 ? "#ffdc69" : "#ffad2e";
        c.fillRect(x + 5, 99, 22, 219);
        c.fillStyle = "#671922";
        for (let k = 0; k < 3; k++) c.fillRect(x + 6 + k * 7, 65, 2, 324);
        for (let k = 0; k < 6; k++) c.fillRect(x, 90 + k * 54, 32, 9);
        c.fillStyle = "#301020";
        c.fillRect(x, 24, 3, 448);
        c.fillStyle = "#c33519";
        c.fillRect(x + 2, 30, 2, 449);
      }
      c.fillStyle = "#ab2912";
      c.fillRect(0, 21, w, 36);
      c.fillStyle = "#ffc441";
      c.fillRect(0, 23, w, 6);
      c.fillStyle = "#160e1b";
      c.fillRect(0, 394, w, 118);
      c.fillStyle = "#ff8f25";
      c.fillRect(0, 402, w, 9);
      return;
    }
    let g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(
      0,
      warm ? "#69281a" : choose(["#31415e", "#273758", "#435472", "#312f49"]),
    );
    g.addColorStop(1, warm ? "#391017" : "#111a32");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    let lights = warm
      ? ["#ffa326", "#ffda69", "#fff5b6", "#f76419"]
      : style === 0
        ? ["#ffe0a6", "#ffb880", "#f89165"]
        : style === 1
          ? ["#c5ebff", "#347ecb", "#809ecc"]
          : style === 2
            ? ["#fdd3df", "#ff7c93", "#e4d3ff"]
            : ["#91baff", "#e9b98c", "#d8edff"];
    const xgap = [16, 10, 32, 22, 16][style],
      ygap = [13, 9, 16, 12, 26][style];
    for (let y = 0; y < h; y += ygap) {
      c.fillStyle = warm ? "#29161b" : "#0c192e";
      c.fillRect(0, y, w, 1);
      const bright = rand();
      for (let x = 0; x < w; x += xgap) {
        let p = rand();
        c.fillStyle =
          p < (warm ? 0.79 : bright * 0.45 + 0.04)
            ? choose(lights)
            : choose(
                warm
                  ? ["#531f19", "#a73e16"]
                  : ["#121d32", "#1b2d45", "#26364c", "#182438"],
              );
        c.fillRect(x + 1, y + 2, xgap - 3, ygap - 4);
        c.fillStyle = "#141a2c77";
        c.fillRect(x + xgap / 2, y + 2, 1, ygap - 4);
        if (warm || p < 0.19) c.fillRect(x, y + ygap - 6, xgap, 2);
      }
      if (warm) {
        c.fillStyle = "#ff9827";
        c.fillRect(0, y, w, 2);
      }
    }
    if (!warm) {
      c.fillStyle = lights[1];
      c.fillRect(1, 0, 3, 512);
      c.fillRect(0, 0, 256, 4);
      if (style === 2)
        for (let y = 0; y < 512; y += 96) c.fillRect(0, y, 256, 2);
    }
  });
}
function roadMaterial(target, matrix, clock) {
  const map = texture(512, 1024, (c, w, h) => {
    let im = c.createImageData(w, h),
      a = im.data;
    for (let i = 0; i < a.length; i += 4) {
      let z = rand() * 166 + 50;
      a[i] = a[i + 1] = a[i + 2] = z;
      a[i + 3] = 255;
    }
    c.putImageData(im, 0, 0);
    for (let i = 0; i < 1100; i++) {
      c.fillStyle = rand() > 0.5 ? "#15172322" : "#ffe0d11a";
      c.fillRect(range(0, w), range(0, h), range(0.5, 2), range(2, 33));
    }
  });
  map.colorSpace = T.NoColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      reflection: { value: target.texture },
      vp: { value: matrix },
      grain: { value: map },
      wet: { value: 0.76 },
      clock,
      wetMirror: { value: 1 },
      car: { value: V() },
      dir: { value: V() },
    },
    vertexShader: `varying vec3 wp; varying vec2 tc; varying vec4 mr; uniform mat4 vp;
 void main(){tc=uv;wp=position;mr=vp*vec4(wp,1.);gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
    fragmentShader: `uniform sampler2D grain,reflection;uniform float wet,clock,wetMirror;uniform vec3 car,dir;
 varying vec3 wp; varying vec2 tc; varying vec4 mr;
 void main(){
 float dist=length(cameraPosition-wp);float u=tc.x,v=tc.y;
 vec2 q=vec2(u*.047,v*.036);float gr=texture2D(grain,q).r;
 float rough=texture2D(grain,q*.26).r;
 float pooled=smoothstep(.42,.59,texture2D(grain,q*.034).r*.63+rough*.37);
 float tire=1.-smoothstep(.04,.34,abs(abs(mod(u+2.25,4.5)-2.25)-.99));
 float level=clamp(.20+pooled*.55+gr*.42-.14*tire,.07,1.);
 vec3 dry=vec3(.036,.055,.089)*(.66+.55*gr-.28*tire);
 vec2 p=mr.xy/mr.w*.5+.5;
 float grazing=clamp(1.-abs(cameraPosition.y-wp.y)/dist,0.,1.);
 float r=.012*(.38+rough)*(1.4-pooled);
 p+=vec2((gr-.5)*r,(rough+gr-1.)*r*3.);
 vec3 image=texture2D(reflection,clamp(p,.004,.996)).rgb*.62;
 image+=.19*(texture2D(reflection,clamp(p+vec2(.0,r*2.),.004,.996)).rgb+texture2D(reflection,clamp(p-vec2(.0,r*2.),.004,.996)).rgb);
 vec3 color=dry+min(image,vec3(1.8))*(.18+.58*grazing)*level*wet*wetMirror;
 color+=vec3(.21,.11,.049)*pow(abs(u)/10.,5.)*(.2+gr)*(.8+sin(v*.225)*.4);
 float dash=1.-smoothstep(3.8,3.92,mod(v,9.));
 float stripe=1.-smoothstep(.068,.103,min(abs(abs(u)-4.5),abs(u)));
 float edge=1.-smoothstep(.10,.15,abs(abs(u)-8.84));
 color=mix(color,vec3(.67,.76,.84),max(edge,stripe*dash)*(.56+.42*gr));
 float yellow=1.-smoothstep(.055,.105,abs(abs(u)-9.25));
 color=mix(color,vec3(1.,.51,.08),yellow);
 vec3 rel=wp-car; float s=dot(rel,dir);float x=abs(rel.x*dir.z-rel.z*dir.x);
 float cone=smoothstep(1.8,3.6,s)*(1.-smoothstep(5.,26.,s))*(1.-smoothstep(.82,1.5+.27*s,abs(x-.77)));
 color+=vec3(.26,.35,.44)*cone*(.46+.64*gr);
 color+=vec3(.6,.012,.016)*smoothstep(0.,.85,-s-1.7)*(1.-smoothstep(2.5,6.,-s))*(1.-smoothstep(.08,.65,abs(x-.72)))*gr;
 color=mix(color,vec3(.24,.22,.32),smoothstep(25.,470.,dist)*.9);
 gl_FragColor=vec4(color,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
}
export function world(scene, target, vp, clock) {
  const bins = new Map(),
    cube = new T.BoxGeometry(),
    panel = new T.PlaneGeometry(),
    q = new T.Quaternion(),
    m = new T.Matrix4();
  const textures = Array.from({ length: 5 }, (_, i) =>
    flat(0xffffff, { map: facade(i) }),
  );
  const matte = flat(0xffffff),
    steel = new T.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.48,
      roughness: 0.49,
    });
  function add(geo, mat, center, size, rotation, color = 0xffffff) {
    const data = bins.get(mat) || new Map();
    bins.set(mat, data);
    // Coarse spatial batches keep a long course from submitting all geometry on every turn.
    const key = [
      geo.id,
      Math.floor(center.x / 210),
      Math.floor(center.z / 210),
    ].join("-");
    const list = data.get(key) || { geo, items: [] };
    data.set(key, list);
    m.compose(center, rotation, size);
    list.items.push([m.clone(), color]);
  }
  function box(point, w, h, d, angle, c, mat = matte) {
    add(cube, mat, point, V(w, h, d), q.setFromAxisAngle(Y, angle), c);
  }
  function beam(a, b, w, h, c, mat = matte) {
    const vec = b.clone().sub(a);
    add(
      cube,
      mat,
      a.clone().lerp(b, 0.5),
      V(w, h, vec.length() + 0.01),
      q.setFromUnitVectors(Z, vec.normalize()),
      c,
    );
  }
  function finish() {
    for (const [mat, data] of bins)
      for (const { geo, items } of data.values()) {
        const obj = new T.InstancedMesh(geo, mat, items.length);
        items.forEach(([tr, c], i) => {
          obj.setMatrixAt(i, tr);
          obj.setColorAt(i, col(c));
        });
        obj.computeBoundingSphere();
        scene.add(obj);
      }
  }
  const luminous = new T.MeshBasicMaterial({ color: new T.Color(2, 2, 2) });
  const pole = 0x435168,
    creme = 0xffe2a1,
    teal = 0x39edff;
  const lamps = [];
  function bulb(p, s = 1, tint = creme) {
    lamps.push([p, s, tint]);
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(2600, 48, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 d;
 float hsh(vec2 a){return fract(sin(dot(a,vec2(34.3,137.1)))*3541.23);}
 float nn(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hsh(i),hsh(i+vec2(1.,0.)),f.x),mix(hsh(i+vec2(0.,1.)),hsh(i+1.),f.x),f.y);}
 void main(){vec3 v=normalize(d);
 float y=max(v.y,0.);float rad=length(v-normalize(vec3(-.17,.135,1.)));
 float sun=exp(-rad*4.0);vec3 c=mix(vec3(.66,.345,.305),vec3(.052,.132,.296),smoothstep(.0,.32,y));
 c=mix(c,vec3(.012,.026,.097),smoothstep(.18,.85,y));
 vec2 p=v.xz/max(.045,y)*1.6;float n=.5*nn(p)+.3*nn(p*2.5)+.14*nn(p*5.)+.06*nn(p*11.);
 c=mix(c,c*.4+vec3(.08,.037,.06),smoothstep(.31,.74,n)*smoothstep(.025,.13,y));
 c+=vec3(1.,.38,.09)*(sun*.7+2.*exp(-rad*23.)+3.*(1.-smoothstep(.028,.029,rad)));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -20;
  scene.add(sky);
  const sea = new T.Mesh(new T.PlaneGeometry(5200, 4200), flat(0x31506a));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -53;
  scene.add(sea);
  // Foundations reach the water even where terrain elevation was inferred.

  for (let i = 0; i < 28; i++) {
    const x = -1760 + i * 136,
      z = range(1300, 1760),
      width = range(126, 261),
      height = range(132, 292);
    let o = new T.Mesh(
      new T.ConeGeometry(width, height, 11),
      flat(choose([0x394064, 0x363f5b, 0x272f52])),
    );
    o.position.set(x, height / 2 - 40, z);
    o.scale.x = 2.1;
    scene.add(o);
  }

  function tower(x, z, w, d, h, t = 0, y = -10, style = 0) {
    if (h < 14) return;
    if (y > -54)
      box(V(x, (y - 54) / 2, z), w * 1.015, y + 54.5, d * 1.015, t, 0x273345);

    const f = choose([0xabc4ec, 0xc0c4e9, 0x9eb3cd, 0xe4e4f9, 0xc3d3e8]);
    box(V(x, y + h / 2, z), w, h, d, t, f, textures[style]);
    let cap = choose([
      0x6685bb, 0x89eaff, 0xff9855, 0xef6084, 0xb1deff, 0x518bc9,
    ]);
    box(V(x, y + h, z), w + 0.18, 1.04, d + 0.18, t, cap, luminous);
    box(V(x, y + h + 2, z), w * 0.74, 3, d * 0.7, t, 0x222c41);
    if (h > 105) {
      for (let i of [-1, 1]) {
        const px = x + i * w * 0.48 * Math.cos(t) - d * 0.5 * Math.sin(t),
          pz = z - i * w * 0.48 * Math.sin(t) - d * 0.5 * Math.cos(t);
        box(V(px, y + h * 0.56, pz), 0.72, h * 0.88, 0.74, t, cap, luminous);
      }
      if (rand() > 0.6) {
        box(V(x, y + h + 10, z), 0.9, 21, 0.9, t, pole);
        box(V(x, y + h + 21, z), 1.3, 1.2, 1.3, t, 0xff1818, luminous);
      }
    }
  }
  for (let [x, z, w, d, h] of geo.buildings) {
    if (z < 770 && z > 48 && x < 650 && x > -380) continue;
    if (near(x, z, Math.max(w, d) * 0.75 + 35)) continue;
    if (x < 310 && x > 80 && z > 720 && z < 920) continue;
    const H = h || range(23, 120);
    tower(
      x,
      z,
      w * 0.81,
      d * 0.81,
      H,
      range(-0.34, 0.34),
      z > 785 ? range(-26, 6) : -49,
      Math.floor(range(0, 4)),
    );
  }
  for (let i = 0; i < 238; i++) {
    const x = range(-1850, 1340),
      z = range(966, 1600) - Math.max(0, -x - 470) * 0.27;
    if (near(x, z, 97)) continue;
    tower(
      x,
      z,
      range(18, 57),
      range(25, 63),
      range(58, 244),
      range(-0.5, 0.5),
      -23,
      i % 4,
    );
  }
  for (let i = 0; i < 97; i++) {
    const x = range(-1820, -180),
      z = range(-220, 235);
    tower(
      x,
      z,
      range(18, 60),
      range(18, 64),
      range(45, 188),
      range(-0.25, 0.25),
      -47,
      i % 4,
    );
  }
  const leaves = new T.IcosahedronGeometry(1, 1);
  const crown = new T.MeshStandardMaterial({
    flatShading: true,
    roughness: 0.95,
  });
  // Retaining walls keep the river mouth open. The hillside rises in terraces.
  for (let s = 920; s < goal + 126; s += 20) {
    let a = at(s, -62, -6);
    box(a, 74, 55, 33, base(s).angle, 0x7a7a8d, textures[1]);
    const ang = base(s).angle;
    for (let j = 0; j < 3; j++) {
      const b = at(s, -25.5 + j * 0.34, 2 + j * 5.1);
      box(b, 5.7, 4.86, 20, ang, 0x9d8259, textures[j === 0 ? 4 : 0]);
      box(at(s, -25 + j * 0.34, 4.45 + j * 5.1), 8, 0.5, 20, ang, 0x27273a);
      box(
        at(s, -20.93 + j * 0.34, 4.49 + j * 5.1),
        0.13,
        0.18,
        20,
        ang,
        0xff932b,
        luminous,
      );
    }
    for (let tree = 0; tree < 2; tree++) {
      let ds = s + tree * 10,
        h = 4.25 + Math.sin(ds * 0.11) * 1.38;
      box(at(ds, -14, h * 0.42), 0.3, h * 1.4, 0.3, ang, 0x492c23);
      for (let j = 0; j < 9; j++) {
        const theta = j * 2.4,
          k = 1.3 + Math.cos(ds * 1.02 + j * 34) * 0.38;
        let p = at(
          ds + 1.59 * Math.sin(theta),
          -14.7 + 1.61 * Math.cos(theta),
          h + j * 0.12 + 0.4 * Math.sin(theta * 8),
        );
        add(
          leaves,
          crown,
          p,
          V(k * 1.26, k * 1.22, k),
          q.setFromAxisAngle(Y, theta),
          [0x174151, 0x22675b, 0x336548, 0x16463f][j % 4],
        );
      }
    }

    if (s % 80 === 0 || s < 1140) continue;
    const z = range(52, 201);
    tower(
      a.x,
      a.z,
      range(26, 45),
      range(21, 37),
      z,
      base(s).angle,
      a.y + 20,
      Math.floor(rand() * 4),
    );
  }
  // Broken orange and blue traces on the Jialing, visible through the railings.
  for (let j = 0; j < 68; j++) {
    const x = -1700 + j * 28,
      z = 208 + 42 * Math.sin(x / 100);
    box(V(x, -44, z - 54), 36, 31, 124, -0.07, 0x17233d);
    box(V(x, -27, z), 31, 0.53, 1, 0, 0xff982a, luminous);
    for (let k = 0; k < 12; k++)
      box(
        V(x + Math.sin(k * 14) * 6, -52.97, z + 7 + k * 14),
        7 + (k % 3) * 3,
        0.18,
        2,
        -0.06,
        k % 3 === 1 ? 0x537cbc : 0x92604a,
      );
  }
  // A distant second crossing
  for (let i = 0; i < 21; i++) {
    let a = V(-1310, 24, -200 + i * 40);
    box(a, 23, 4, 41, 0, 0x473c52);
    if (i % 4 === 0) box(a.clone().add(V(0, -41, 0)), 6, 80, 11, 0, 0x333450);
    for (let x of [-12, 12])
      box(a.clone().add(V(x, 1, 0)), 0.37, 0.5, 41, 0, 0xff8042, luminous);
  }
  // Road ribbons, real mileage UVs
  const pos = [],
    uv = [],
    inds = [];
  for (let i = -20; i <= goal + 120; i += 2) {
    let n = pos.length / 3;
    for (let x of [-9.85, 9.85]) {
      pos.push(...at(i, x).toArray());
      uv.push(x, i);
    }
    if (n) inds.push(n - 2, n - 1, n, n, n - 1, n + 1);
  }
  const geoRoad = new T.BufferGeometry();
  geoRoad.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geoRoad.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geoRoad.setIndex(inds);
  const road = new T.Mesh(geoRoad, roadMaterial(target, vp, clock));
  scene.add(road);
  for (let s = -16; s < goal + 108; s += 8) {
    const bridge = s < 725,
      tunnel = s > 1590 && s < 1876;
    for (let side of [1, -1]) {
      const A = (i, x, y) => at(i, x * side, y);
      beam(
        A(s, 10, 0.12),
        A(s + 8, 10, 0.12),
        0.86,
        0.56,
        bridge ? 0x65343a : 0x505164,
        steel,
      );
      beam(
        A(s, 9.56, 0.32),
        A(s + 8, 9.56, 0.32),
        0.09,
        0.086,
        bridge ? 0xff7528 : teal,
        luminous,
      );
      beam(A(s, 10, 0.995), A(s + 8, 10, 0.995), 0.19, 0.146, 0x8d94ac, steel);
      beam(A(s, 10, 0.617), A(s + 8, 10, 0.617), 0.088, 0.095, 0x394156);
      for (let i = 0; i < 2; i++) {
        box(
          A(s + i * 4, 9.99, 0.575),
          0.142,
          0.92,
          0.12,
          base(s).angle,
          bridge ? 0xff6025 : 0x747b8b,
        );
        box(
          A(s + i * 4, 9.82, 0.642),
          0.18,
          0.22,
          0.15,
          base(s).angle,
          i ? 0xf8ecb8 : 0xff5530,
          luminous,
        );
      }
      if (s % 32 === 0 && !tunnel) {
        const a = base(s).angle,
          top = A(s, 10.46, 9.63);
        beam(A(s, 10.9, -0.5), top, 0.17, 0.18, pole, steel);
        beam(top, A(s, 8.64, 10.21), 0.15, 0.13, pole);
        beam(
          A(s, 8.95, 10.18),
          A(s, 7.44, 10.18),
          0.3,
          0.2,
          0xffedcf,
          luminous,
        );
        bulb(A(s, 8.21, 10), 4.5, s % 64 ? 0xffd7a2 : 0x8ddeff);
        if (bridge) {
          box(A(s, 10.39, 5.66), 0.19, 4, 0.22, a, 0xff6225, luminous);
        }
      }
      if (tunnel) {
        box(A(s, 10.52, 3.3), 1.3, 9.65, 10, base(s).angle, 0x273148, steel);
        beam(
          A(s, 9.78, 2.81),
          A(s + 8, 9.78, 2.81),
          0.16,
          0.22,
          teal,
          luminous,
        );
        for (let z of [5.5, 8.75])
          beam(
            A(s, z, 7.18),
            A(s + 7, z, 7.18),
            0.23,
            0.11,
            z > 7 ? 0xff812c : 0x93edff,
            luminous,
          );
        bulb(A(s, 5.5, 7.15), 3, 0x46caff);
      }
    }
    if (tunnel)
      box(at(s, 0, 7.6), 23, 0.74, 10, base(s).angle, 0x12233b, steel);
  }
  // The orange single mast sweeps over four lanes. Anchors are moved out of the racing line.
  const towerS = 363,
    arm = base(towerS).angle;
  const rib = (x, y, d = 0) => at(towerS + d, x, y);
  for (let side of [-1, 1]) {
    const mast = (y) =>
      side *
      (y < 7
        ? 11.9 + y * 0.114
        : 12.698 * Math.pow(Math.max(0.0, 1 - (y - 7) / 99), 0.61));
    for (let h = -46; h < 106; h += 2) {
      let a = mast(h),
        b = mast(h + 2);
      beam(
        rib(a, h),
        rib(b, h + 2),
        h > 88 ? 2.3 : 3.35,
        4.65,
        0xe13b1b,
        steel,
      );
      for (let k of [-1, 1])
        beam(
          rib(a + side * 1.54, h, 2.3 * k),
          rib(b + side * 1.54, h + 2, 2.3 * k),
          0.34,
          0.35,
          0xff6816,
          luminous,
        );
      beam(
        rib(a - side * 0.29, h, -2.35),
        rib(b - side * 0.29, h + 2, -2.35),
        0.82,
        0.51,
        0xff6425,
      );
    }
    for (let j = 0; j < 12; j++) {
      const y = 46 + j * 5.18;
      const tip = rib(mast(y), y);
      for (let sign of [-1, 1]) {
        const end = at(towerS + sign * (69 + j * 19.5), side * 11.35, 1);
        beam(end, tip, 0.25, 0.25, 0xff6021, luminous);
        beam(end, end.clone().lerp(tip, 0.048), 0.56, 0.66, 0xcd3a15, steel);
      }
    }
    for (let j = 0; j < 3; j++)
      bulb(rib(mast(j * 40 + 16), j * 40 + 16, -3), 10, 0xff5325);
  }
  box(rib(0, 90), 7, 32, 5, arm, 0xd74619, steel);
  box(rib(0, 106), 6.2, 0.7, 5.4, arm, 0xffab33, luminous);

  // Hongya: step the riverside facade up the hillside, following the surveyed parcel.
  const lot = geo.ways["939578294"];
  const dir = Math.atan2(lot[0][0] - lot[3][0], lot[0][1] - lot[3][1]);
  const centre = V(lot[0][0], -26, lot[0][1]);
  const normal = V(Math.cos(dir), 0, -Math.sin(dir)),
    tangent = V(Math.sin(dir), 0, Math.cos(dir));
  function bay(j, l, b, y) {
    return centre
      .clone()
      .addScaledVector(tangent, -j)
      .addScaledVector(normal, l)
      .add(V(0, y, b));
  }
  for (let j = -18; j <= 188; j += 15) {
    const levels = 7 + Math.floor(rand() * 5),
      width = range(14, 17);
    for (let i = 0; i < levels; i++) {
      const y = 6 + i * 6.25 + (j % 3) * 0.16,
        l = 20 + Math.floor(i / 3) * 6 + Math.cos(j * 0.28) * 2;
      box(bay(j, l, 0, y), 17.5, 6.3, width, dir, 0x53141d);
      box(
        bay(j, l - 8.82, 0, y),
        0.4,
        5.25,
        width - 0.64,
        dir,
        [0xeeaa57, 0xffe198, 0xff8131, 0x865748, 0xe97237][
          (i + Math.floor(j / 15) + 10) % 5
        ],
        textures[4],
      );
      for (let k = 0; k < 6; k++) {
        const loc = bay(j + (k - 2.5) * 2.38, l - 9.07, 0, y);
        box(loc, 0.65, 5.5, 0.23, dir, 0x831e13);
        if (k % 2 === 0) {
          add(
            leaves,
            luminous,
            bay(j + (k - 2.5) * 2.38, l - 10.09, 0, y + 1.21),
            V(0.54, 0.72, 0.54),
            q.setFromAxisAngle(Y, dir),
            0xff2805,
          );
          box(
            bay(j + (k - 2.5) * 2.38, l - 10.06, 0, y + 0.3),
            0.13,
            0.7,
            0.13,
            dir,
            0xff7714,
          );
          box(
            bay(j + (k - 2.5) * 2.38, l - 10.06, 0, y + 2.3),
            0.12,
            0.8,
            0.12,
            dir,
            0xffaf44,
          );
          bulb(
            bay(j + (k - 2.5) * 2.38, l - 10.52, 0, y + 1.21),
            2.28,
            0xff680e,
          );
        }
      }
      box(bay(j, l - 10.4, 0, y - 1.37), 0.18, 0.19, width, dir, 0xb4310c);
      box(
        bay(j, l - 10.41, 0, y - 1.11),
        0.17,
        0.068,
        width,
        dir,
        0xff9723,
        luminous,
      );
      for (let k = -7; k < 7; k++)
        box(bay(j + k, l - 10.4, 0, y - 2.08), 0.12, 1.64, 0.17, dir, 0x462023);
      box(bay(j, l - 4.9, 0, y + 2.9), 14, 0.78, width + 1, dir, 0x30192a);
      box(
        bay(j, l - 11.94, 0, y + 2.86),
        0.22,
        0.25,
        width + 1,
        dir,
        0xffaf29,
        luminous,
      );
      if (i % 3 === 2 || i === levels - 1) {
        const p = bay(j, l, 0, y + 3.1);
        for (let k = 0; k < 5; k++)
          box(
            p.clone().add(V(0, k * 0.62, 0)),
            24 - k * 3,
            0.67,
            width + 2 - k * 2.2,
            dir,
            k === 0 ? 0xe76c1a : 0x291926,
          );
        for (let side of [-1, 1]) {
          const rise = bay(j + side * 7, l - 12.1, 0, y + 4.05),
            tip = bay(j + side * 9.1, l - 12.9, 0, y + 5.21);
          beam(
            bay(j, l - 12.1, 0, y + 3),
            rise,
            0.34,
            0.27,
            0xffb12e,
            luminous,
          );
          beam(rise, tip, 0.34, 0.27, 0xffb12e, luminous);
          beam(
            tip,
            bay(j + side * 8.55, l - 12.4, 0, y + 5.64),
            0.29,
            0.28,
            0xffd745,
            luminous,
          );
        }
      }
    }
  }
  function board(text, subtitle, color = "#0e5f60", scale = 1) {
    const map = texture(1024, 256, (c, w, h) => {
      c.fillStyle = color;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#dafcff";
      c.lineWidth = 8;
      c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = "#edffff";
      c.textAlign = "center";
      c.font = "bold 101px system-ui";
      c.fillText(text, 512, 125, 946);
      c.font = "bold 46px system-ui";
      c.fillText(subtitle, 512, 208, 950);
    });
    return flat(0xffffff, { map });
  }
  function sign(s, text, en, color, width = 12, off = 0) {
    const a = base(s).angle;
    for (const j of [-1, 1]) {
      box(at(s, 10.59 * j, 3.66), 0.23, 7.5, 0.23, a, 0x4b6170, steel);
      beam(
        at(s + 0.1, 10.5 * j, 5.18),
        at(s + 0.1, 8 * j, 7.15),
        0.12,
        0.16,
        0x637680,
      );
    }
    box(at(s, 0, 7.22), 21.5, 0.43, 0.31, a, pole);
    add(
      panel,
      board(text, en, color),
      at(s - 0.24, off, 7.3),
      V(width, width / 4, 1),
      q.setFromAxisAngle(Y, a + Math.PI),
    );
  }
  sign(87, "千 厮 门 大 桥  ↑", "QIANSIMEN BRIDGE   /   渝中", "#125554", 10);
  sign(626, "洪 崖 洞    ↗", "HONGYA CAVE    180m", "#68411d", 11);
  sign(1204, "嘉陵江滨江路  ↑", "JIALING RIVERSIDE", "#095557", 11);
  sign(1556, "临 江 隧 道  ↑", "RIVER TUNNEL  •  280 m", "#1b4265", 11);
  sign(1980, "连续弯道    ↱", "S  BEND   •   120 m", "#8d410d", 10);
  sign(goal, "终    点", "F I N I S H    /    CHONGQING", "#b53120", 16);
  for (let s = 689; s < 1080; s += 28) {
    if (s < 862) continue;
    const p = at(s, -12.8, 5.5);
    box(p, 1.05, 13, 1.05, base(s).angle, 0x86371a);
    box(at(s, -12.8, 11.2), 1.6, 1.62, 1.62, base(s).angle, 0xff790e, luminous);
    bulb(at(s, -12.8, 12.2), 6, 0xff4400);
  }
  for (let j of [25, 103, 149]) {
    let signMat = flat(0xffffff, {
      map: texture(128, 768, (c, w, h) => {
        c.fillStyle = "#610e0b";
        c.fillRect(0, 0, w, h);
        c.strokeStyle = "#ffc357";
        c.lineWidth = 6;
        c.strokeRect(4, 6, w - 8, h - 12);
        c.fillStyle = "#ffd990";
        c.textAlign = "center";
        c.font = "900 88px system-ui";
        [
          ...(j === 25 ? "嘉陵江畔" : j === 103 ? "巴渝山城" : "洪崖洞"),
        ].forEach((s, i) => c.fillText(s, 64, 181 + i * 145));
      }),
    });
    add(
      panel,
      signMat,
      bay(j, 3.5, 0, 22),
      V(5.1, 31, 1),
      q.setFromAxisAngle(Y, dir - Math.PI / 2),
    );
  }
  const banner = board("洪   崖   洞", "H O N G  Y A    C A V E", "#661917");
  add(
    panel,
    banner,
    bay(75, 0, 0, 27),
    V(42, 10.5, 1),
    q.setFromAxisAngle(Y, dir - Math.PI / 2),
  );
  // Repeated lit direction chevrons
  const chevrons = [-1, 1].map((s) =>
    flat(0xffffff, {
      map: texture(256, 128, (c, w, h) => {
        c.fillStyle = "#211022";
        c.fillRect(0, 0, w, h);
        c.lineWidth = 18;
        c.strokeStyle = "#ffba31";
        for (let i = 0; i < 3; i++) {
          let x = 44 + 84 * i;
          c.beginPath();
          c.moveTo(x - 21 * s, 9);
          c.lineTo(x + 14 * s, 64);
          c.lineTo(x - 21 * s, 119);
          c.stroke();
        }
        c.fillStyle = "#ffb832";
        c.fillRect(0, 0, 256, 4);
        c.fillRect(0, 124, 256, 4);
      }),
    }),
  );
  for (let s = 625; s <= goal; s += 12) {
    const turn = bend(s + 14);
    if (Math.abs(turn) < 0.0038) continue;
    const k = Math.sign(turn);
    add(
      panel,
      chevrons[k > 0 ? 1 : 0],
      at(s, -9.65 * k, 1.97),
      V(3.1, 1.55, 1),
      q.setFromAxisAngle(Y, base(s).angle + Math.PI + k * 1.03),
    );
  }
  // Roadside flags and hanging lanterns
  const pennant = flat(0xffffff, {
    map: texture(128, 384, (c) => {
      c.fillStyle = "#bf2919";
      c.fillRect(0, 0, 128, 384);
      c.fillStyle = "#fff6c1";
      c.textAlign = "center";
      c.font = "bold 79px system-ui";
      [..."山城重庆"].forEach((ch, i) => c.fillText(ch, 64, 82 + i * 93));
    }),
  });
  for (let s = 100; s < goal; s += 64)
    if (s < 688 || (s > 928 && s < 1550) || s > 1880) {
      for (let k of [-1, 1])
        add(
          panel,
          pennant,
          at(s - 4, k * 10.42, 5.68),
          V(1, 3, 1),
          q.setFromAxisAngle(Y, base(s).angle + Math.PI + k * 0.48),
        );
    }
  finish();
  // One draw for near lamp bloom
  const N = lamps.length,
    pts = new T.BufferGeometry();
  pts.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      lamps.flatMap(([p]) => p.toArray()),
      3,
    ),
  );
  pts.setAttribute(
    "size",
    new T.Float32BufferAttribute(
      lamps.map((l) => l[1]),
      1,
    ),
  );
  pts.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      lamps.flatMap((l) => col(l[2]).toArray()),
      3,
    ),
  );
  const glows = new T.Points(
    pts,
    new T.ShaderMaterial({
      vertexColors: true,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float size;varying vec3 co;void main(){vec4 p=modelViewMatrix*vec4(position,1.);co=color*(1.-smoothstep(60.,450.,-p.z));gl_PointSize=clamp(690.*size/max(1.,-p.z),1.,200.);gl_Position=projectionMatrix*p;}`,
      fragmentShader: `varying vec3 co;void main(){vec2 p=gl_PointCoord-.5;float a=max(0.,1.-2.*length(p));gl_FragColor=vec4(co, .74*a*a*a);}`,
    }),
  );
  scene.add(glows);
  return { sky, road, sea, glows };
}
