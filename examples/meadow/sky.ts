// The sky: overcast at first, then blue climbs from the horizon and clouds fill out. The
// clouds are heaps of balls painted once at the start, so they are round and crisp up close.
import * as THREE from "three";
import { random } from "playx/walk";
import { sun, type Air } from "./paint";

// Red is light, green cover, blue how deep inside the cloud, for letting it swell.
function cumulus(key: number, wide: number, high: number, long: number) {
  const r = random(key, 88);
  type Ball = { x: number; y: number; z: number; r: number };
  const balls: Ball[] = [];
  const foot = high * 0.1;
  // A few great domes, each with smaller ones on its rim, and smaller ones on theirs.
  const heap = (b: Ball, deep: number) => {
    balls.push(b);
    if (deep === 0) return;
    const many = [0, 7, 9, 10][deep];
    for (let i = 0; i < many; i++) {
      const a = -0.35 + ((i + r()) / many) * 3.8,
        small = b.r * (0.24 + r() * 0.26),
        far = b.r * (0.76 + r() * 0.22);
      heap(
        {
          x: b.x + Math.cos(a) * far,
          y: b.y + Math.sin(a) * far * 0.94,
          z: b.z + (r() - 0.6) * b.r * 0.8,
          r: small,
        },
        deep - 1,
      );
    }
  };
  const peak = 0.35 + r() * 0.3;
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7,
      rise = Math.exp(-(((t - peak) / (0.16 + long * 0.2)) ** 2));
    const ball = high * (0.13 + 0.17 * rise);
    heap(
      {
        x: wide * (0.16 + 0.68 * t),
        y: foot + ball * 0.5 + rise * high * (0.34 - long * 0.2),
        z: (r() - 0.5) * ball,
        r: ball,
      },
      3,
    );
  }
  const data = new Uint8Array(wide * high * 4),
    top = new Float32Array(wide * high).fill(-1e9);
  const way = [-0.5, 0.72, 0.48];
  for (const b of balls) {
    const x0 = Math.max(0, Math.floor(b.x - b.r - 1)),
      x1 = Math.min(wide - 1, Math.ceil(b.x + b.r + 1)),
      y0 = Math.max(0, Math.floor(b.y - b.r - 1)),
      y1 = Math.min(high - 1, Math.ceil(b.y + b.r + 1));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = x - b.x,
          dy = y - b.y,
          d = Math.hypot(dx, dy),
          k = y * wide + x,
          cover = Math.min(1, Math.max(0, b.r - d + 0.5));
        if (!cover) continue;
        // Its underside is cut off level.
        const cut = Math.min(1, Math.max(0, (y - foot + 3) / 6));
        data[k * 4 + 1] = Math.max(data[k * 4 + 1], cover * cut * 255);
        data[k * 4 + 2] = Math.max(
          data[k * 4 + 2],
          (1 - d / b.r) * Math.min(1, b.r / (high * 0.2)) * 255,
        );
        const up = Math.sqrt(Math.max(0, b.r * b.r - d * d)),
          z = b.z + up;
        if (z < top[k] || d > b.r) continue;
        top[k] = z;
        const light = (dx * way[0] + dy * way[1] + up * way[2]) / b.r;
        // The whole heap is bright above and blue below, and each ball repeats it.
        const whole = Math.min(1, (y - foot) / (high * 0.62));
        // The small ones only show at the rim. Inside they melt into the large.
        const own = 0.16 + 0.3 * Math.min(1, b.r / (high * 0.12));
        data[k * 4] = Math.min(
          255,
          Math.max(0, (0.3 + own * (light - 0.35) + 0.52 * whole) * 255),
        );
      }
  }
  // Edge pixels take the light of their neighbours, so no dark line runs round the cloud.
  for (let pass = 0; pass < 2; pass++)
    for (let k = wide; k < wide * (high - 1); k++)
      if (top[k] === -1e9)
        for (const o of [-1, 1, -wide, wide])
          if (top[k + o] > -1e9 && !data[k * 4])
            data[k * 4] = data[(k + o) * 4];
  const map = new THREE.DataTexture(data, wide, high);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Azimuth to the right of the first view and height above the horizon, in degrees.
const places = [
  { at: 9, up: 3, wide: 44, sort: 0 },
  { at: -31, up: 2.5, wide: 30, sort: 1 },
  { at: -14, up: 27, wide: 15, sort: 2 },
  { at: 33, up: 24, wide: 19, sort: 2 },
  { at: 52, up: 3, wide: 38, sort: 1 },
  { at: 96, up: 2, wide: 50, sort: 0 },
  { at: 128, up: 20, wide: 22, sort: 2 },
  { at: 160, up: 3, wide: 40, sort: 1 },
  { at: -72, up: 3, wide: 46, sort: 0 },
  { at: -98, up: 25, wide: 20, sort: 2 },
  { at: -128, up: 2, wide: 44, sort: 1 },
];

export function sky(air: Air) {
  const { uniforms, head } = air;
  const group = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(390, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
varying vec3 dir;
void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader: `${head}
varying vec3 dir;
void main(){
  vec3 d=normalize(dir);float up=max(0.,d.y),near=max(0.,dot(d,SUN)),round_=atan(d.x,-d.z);
  vec3 c=mix(vec3(.17,.45,.80),vec3(.40,.70,.93),exp(-up*3.));
  c=mix(c,vec3(.80,.93,.97),exp(-up*7.5)*.95);
  c=mix(c,vec3(1.,.98,.90),pow(near,8.)*.55+pow(near,80.)*.5);
  c=mix(c,vec3(1.),smoothstep(.9992,.9996,near));
  float come=smoothstep(3.4,6.4,waveTime);
  // Brushed streaks, high and thin.
  if(d.y>.16){
    vec2 q=mat2(.82,.57,-.57,.82)*(d.xz/(d.y+.16))+vec2(time*.0016,0.);
    q.x+=(noise2(q*.9)-.5)*.45;
    float strand=noise2(q*vec2(7.,.8)+4.)*.55+noise2(q*vec2(24.,1.6)+9.)*.45;
    c=mix(c,vec3(.97,.99,1.),smoothstep(.36,.9,strand)*smoothstep(.46,.84,noise2(q*vec2(1.6,.9)+7.7))*smoothstep(.16,.5,d.y)*.62*come);
  }
  // Two ranges of hills beyond the last land.
  for(int i=0;i<2;i++){
    float k=float(i);vec2 x=normalize(d.xz)*(5.+k*3.)+k*9.;
    float top=.052-.018*k+.05*(noise2(x)-.3)+.018*noise2(x*3.7);
    // Each stands in the mist of the valley before it.
    vec3 range=mix(mix(vec3(.55,.74,.88),vec3(.47,.68,.80),k),vec3(.76,.89,.94),smoothstep(.03,-.05,d.y));
    c=mix(c,range,smoothstep(top+.0025,top-.0025,d.y)*come*(.55+.3*k));
  }
  // Overcast, with soft folds. The blue opens it from the horizon up.
  float folds=layers(d.xz/(up+.3)*1.7+time*.006);
  vec3 gray=mix(vec3(.60,.63,.66),vec3(.36,.39,.43),smoothstep(.0,.75,up))+(folds-.5)*.16;
  float rise=max(0.,waveTime-.9)/2.6,wave_=(noise2(vec2(round_*2.6,up*4.-time*.15))-.5)*.24;
  float open=waveTime<0.?0.:smoothstep(.32,0.,up-1.5*rise*rise*1.1+wave_+.06)*smoothstep(0.,.12,rise);
  if(rise>1.2)open=1.;
  c=mix(gray,c,open)+vec3(.9,.9,.7)*open*(1.-open)*.5;
  c+=(hash2(gl_FragCoord.xy)-.5)/200.;
  gl_FragColor=vec4(c,1.);
}`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -3;
  group.add(dome);

  const small = air.software ? 2 : 1;
  const maps = [
    cumulus(3, 640 / small, 360 / small, 0.2),
    cumulus(8, 512 / small, 256 / small, 0.6),
    cumulus(5, 384 / small, 128 / small, 1),
  ];
  const shape = [360 / 640, 0.5, 1 / 3];
  for (const [i, p] of places.entries()) {
    const a = (p.at * Math.PI) / 180,
      far = 380,
      w = (p.wide * Math.PI * far) / 180,
      h = w * shape[p.sort];
    // Its light side stays toward the sun.
    const right = Math.cos(a) * sun.x + Math.sin(a) * sun.z > 0;
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h).translate(0, h * 0.4, 0),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          ...uniforms,
          map: { value: maps[p.sort] },
          late: { value: 3.1 + (i % 4) * 0.25 },
        },
        vertexShader: `
varying vec2 at;varying vec3 way;
void main(){at=${right ? "vec2(1.-uv.x,uv.y)" : "uv"};vec4 world=modelMatrix*vec4(position,1.);way=world.xyz;
gl_Position=projectionMatrix*viewMatrix*vec4(world.xyz+cameraPosition,1.);}`,
        fragmentShader: `${head}
uniform sampler2D map;uniform float late;varying vec2 at;varying vec3 way;
void main(){
  float come=clamp((waveTime-late)/2.4,0.,1.);come=come*(2.-come);
  // Its edge moves slowly, like something soft in the wind.
  vec2 q=at+(vec2(noise2(at*9.+time*.05),noise2(at*9.+20.-time*.04))-.5)*.016;
  vec4 t=texture2D(map,q);
  float grown=smoothstep(1.02-come*1.2-.1,1.02-come*1.2+.1,t.b+(noise2(at*14.)-.5)*.2);
  float cover=smoothstep(.2,.8,t.g)*mix(grown,1.,smoothstep(.85,1.,come))*step(.001,come);
  vec3 c=mix(vec3(.60,.74,.90),vec3(.80,.89,.97),smoothstep(.12,.42,t.r));
  c=mix(c,vec3(.97,.985,1.),smoothstep(.42,.66,t.r));
  c=mix(c,vec3(1.,.995,.965),smoothstep(.7,.95,t.r));
  // The foot of a tall cloud sinks into the haze.
  c=mix(c,vec3(.80,.93,.97),exp(-max(0.,normalize(way).y)*15.)*.8);
  gl_FragColor=vec4(c,cover);
}`,
      }),
    );
    const y = Math.tan((p.up * Math.PI) / 180) * far;
    sheet.position
      .set(Math.sin(a) * far, y, -Math.cos(a) * far)
      .multiplyScalar(far / Math.hypot(far, y));
    sheet.lookAt(0, 0, 0);
    sheet.frustumCulled = false;
    sheet.renderOrder = -2;
    group.add(sheet);
  }
  return group;
}
