import * as T from "three";
import { brew } from "./glass";
import { creature } from "./creature";
import type { Journey } from "./rules";

type Plate = {
  still: string;
  mask: string;
  sheets: string[];
  frames: number[];
  positions: [number, number][];
};
declare global {
  interface Window {
    plate?: Plate;
  }
}
const hues = [
  [355, 1, 1.02],
  [240, 0.74, 0.9],
  [40, 0.97, 1.22],
  [98, 0.76, 0.78],
];
const basic = (v: string) =>
  Object.assign(new Image(), { src: v }) as HTMLImageElement;
// A private optional, user-supplied performance plate. Same source timeline for
// every flavour. Recolour only saturated areas; keep the eyes and rim highlights.
export async function plate(canvas: HTMLCanvasElement, data: Plate) {
  const still = basic(data.still),
    matte = basic(data.mask),
    film = data.sheets.map(basic);
  await Promise.all([still, matte, ...film].map((x) => x.decode()));
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  const tex = (image: HTMLImageElement | HTMLCanvasElement) => {
    const k = new T.Texture(image);
    k.flipY = false;
    k.minFilter = T.LinearFilter;
    k.generateMipmaps = false;
    k.needsUpdate = true;
    return k;
  };
  const band = document.createElement("canvas");
  band.width = 896;
  band.height = 308;
  const brush = band.getContext("2d")!;
  const fixed = tex(still),
    moving = tex(band);
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const un = {
    fixedFrame: { value: fixed },
    clip: { value: moving },
    matte: { value: tex(matte) },
    fromH: { value: hues[0] },
    toH: { value: hues[0] },
    blend: { value: 0 },
    frame: { value: -1 },
    cups: { value: [1179.5, 3600] },
    dims: { value: [0, 0, 0, 0] },
  };
  const shader = new T.ShaderMaterial({
    uniforms: un,
    transparent: true,
    depthTest: false,
    vertexShader: `varying vec2 st;void main(){st=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 st;
 uniform sampler2D fixedFrame,clip,matte;
 uniform vec4 dims;
 uniform vec3 fromH,toH;
 uniform vec2 cups;
 uniform float frame,blend;
 vec3 hue(vec3 c,vec3 t){
  float m=max(c.r,max(c.g,c.b)),s=(m-min(c.r,min(c.g,c.b)))/max(.001,m);
  vec3 a=mod(vec3(5.,3.,1.)+t.x/60.,6.);
  vec3 rgb=1.-clamp(min(a,4.-a),0.,1.);
  return mix(c,min(1.,m*t.z)*mix(vec3(1.),rgb,clamp(s*t.y,0.,1.)),smoothstep(.13,.36,s));
 }
 void main(){
  vec2 p=vec2(st.x*dims.x+dims.z,st.y*dims.y+dims.w);
  float top=200.,base=842.;
  float shadow=smoothstep(60.,215.,p.x)*exp(-pow(abs((p.y-840.)/18.),2.))*exp(-pow(abs((p.x-710.)/620.),4.))*.24;
  float dist=min(abs(p.x-cups.x),abs(p.x-cups.y));
  shadow+=.3*exp(-pow(dist/156.,4.)-pow(abs((p.y-841.)/14.),2.));
  vec4 layer=vec4(.27,.1,.035,shadow);
  if(p.y>196.&&p.y<846.&&p.x>1.&&p.x<1919.){
    float width=mix(163.,141.,clamp((p.y-205.)/633.,0.,1.));
    bool glass=dist<width+3.&&p.y>=top&&p.y<=base;
    vec3 c=frame<0.?texture2D(fixedFrame,p/vec2(1920.,1080.)).rgb:texture2D(clip,vec2(p.x/1920.,(p.y-190.)/660.)).rgb;
    float a=1.-smoothstep(.05,.32,c.g-max(c.r,c.b));
    float id=max(frame,0.);
    vec2 tile=vec2(mod(id,12.),floor(id/12.))*vec2(96.,54.);
    float mask=texture2D(matte,(tile+clamp(p/20.,vec2(.5),vec2(95.5,53.5)))/vec2(1152.,702.)).r;
    if(!glass)a*=smoothstep(.22,.77,mask)*max(smoothstep(.065,.15,c.r-c.b),1.-smoothstep(.16,.27,max(c.r,max(c.g,c.b))));
    c.g=min(c.g,max(c.r*.965,c.b));
    float shift=clamp((1150.-p.x)/1150.,0.,1.);
    float q=smoothstep(shift*.25,.75+shift*.25,blend);
    if(glass)q=abs(p.x-cups.x)<width+4.?0.:1.;
    vec3 color=mix(hue(c,fromH),hue(c,toH),q);
    if(glass && p.y<268.){
      float white=exp(-pow(abs((p.y-205.)/1.7),2.))*.84+.10;
      color=mix(color,vec3(1.),(1.-a)*white/max(.001,a+(1.-a)*white));
      a+=white*(1.-a);
    }
    if(a>.008)layer=vec4(color,a);
  }
  gl_FragColor=layer;
 }`,
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader));
  let last = -2;
  return (
    h: Journey,
    _time: number,
    w: number,
    height: number,
    reduced: boolean,
  ) => {
    const id =
      h.phase === "rest" || reduced
        ? -1
        : Math.min(71, Math.floor(h.progress * 83));
    const raw = id === -1 ? -1 : data.frames[id];
    const k = Math.min(
      w / (w / height < 2.05 ? 1315 : 1720),
      (height * 0.974) / 645,
    );
    const left = 62;
    const bottom = height * 0.976;
    if (
      id !== last ||
      renderer.domElement.width !== w ||
      renderer.domElement.height !== height
    ) {
      if (id >= 0) {
        const p = id % 24;
        brush.drawImage(
          film[Math.floor(id / 24)],
          (p % 4) * 896,
          Math.floor(p / 4) * 308,
          896,
          308,
          0,
          0,
          896,
          308,
        );
        moving.needsUpdate = true;
      }
      if (
        renderer.domElement.width !== w ||
        renderer.domElement.height !== height
      )
        renderer.setSize(w, height, false);
      last = id;
    }
    un.dims.value = [w / k, height / k, left, 836 - bottom / k];
    un.frame.value = raw;
    un.cups.value = id < 0 ? [1179.5, 3600] : data.positions[id];
    un.fromH.value = hues[h.current];
    un.toH.value = hues[h.target];
    un.blend.value = h.phase === "rest" ? 1 : Math.min(1, h.progress * 2.6);
    renderer.render(scene, camera);
    const center =
      id === -1
        ? 1179.5
        : raw < 71
          ? data.positions[id][0]
          : data.positions[id][1];
    return {
      x: ((center - left) * k) / w,
      y: 1 - ((836 - 447) * k) / height - 0.024,
      width: (320 * k) / w,
      visible: (center - left) * k > 0 && (center - left) * k < w,
      next: raw >= 71,
    };
  };
}
export function procedural(canvas: HTMLCanvasElement, view: HTMLCanvasElement) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-6.3, 6.3, 2.12, -2.12, 0.01, 100);
  cam.position.set(0, 0.4, 16);
  cam.lookAt(0, 0, 0);
  const webgl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const animal = creature(scene);
  const cups = [0, 1, 2, 3].map(brew);
  const ctx = view.getContext("2d")!;
  const draw = (
    h: Journey,
    t: number,
    w: number,
    height: number,
    reduced: boolean,
  ) => {
    if (canvas.width !== w || canvas.height !== height) {
      webgl.setSize(w, height, false);
      view.width = w;
      view.height = height;
    }
    const wide = w / height > 2.05,
      span = wide ? 12.6 : 9.88;
    cam.left = -6.1;
    cam.right = span - 6.1;
    cam.bottom = -1.57;
    cam.top = cam.bottom + (height * span) / w;
    cam.updateProjectionMatrix();
    const p = h.progress;
    const walking = h.phase === "walk";
    animal.root.position.x = walking ? 0.45 * Math.sin(p * 5.6) : 0.11;
    animal.update(t, h.current, h.target, p, t * 2, walking, reduced);
    webgl.render(scene, cam);
    const s = w / span,
      x = 7.34;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.clearRect(0, 0, span, height / s);
    const y = height / s - 0.1;
    function shadow(px: number, len: number) {
      ctx.save();
      ctx.translate(px, y);
      ctx.scale(len, 0.16);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, "#52180f5a");
      g.addColorStop(1, "#52180f00");
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    shadow(3.7, 3.72);
    shadow(x + 1.18, 1.45);
    ctx.drawImage(
      cups[p < 0.44 ? h.current : h.target],
      x - 0.22,
      y - 4.09,
      2.28,
      4.2,
    );
    return {
      x: (x + 0.92) / span,
      y: 1 - (2.25 * s) / height,
      width: 1.88 / span,
      visible: true,
      next: p >= 0.44,
    };
  };
  return draw;
}
