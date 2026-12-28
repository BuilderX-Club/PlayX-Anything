import { V, basis, compose, rgb } from "./forms.js";
const identity = basis();
function view(eye, dir) {
  const f = V.unit(dir),
    s = V.unit(V.cross(f, [0, 1, 0])),
    u = V.cross(s, f);
  return [
    s[0],
    u[0],
    -f[0],
    0,
    s[1],
    u[1],
    -f[1],
    0,
    s[2],
    u[2],
    -f[2],
    0,
    -V.dot(s, eye),
    -V.dot(u, eye),
    V.dot(f, eye),
    1,
  ];
}
function perspective(fov, aspect, near, far) {
  const t = 1 / Math.tan((fov * Math.PI) / 360),
    q = near - far;
  return [
    t / aspect,
    0,
    0,
    0,
    0,
    t,
    0,
    0,
    0,
    0,
    (far + near) / q,
    -1,
    0,
    0,
    (2 * near * far) / q,
    0,
  ];
}
const vs = `
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 albedo;
layout(location=3) in vec4 material;
uniform mat4 world, vp, lamp;
out vec3 P,N,color;
out vec4 M, lightPos;
void main(){
 vec4 w=world*vec4(pos,1.);
 P=w.xyz;
 N=mat3(transpose(inverse(world)))*normal;
 color=albedo; M=material;
 lightPos=lamp*w;
 gl_Position=vp*w;
}`;
const fs = `
in vec3 P,N,color;
in vec4 M,lightPos;
uniform vec3 eye,sun,sky,air,lightColor,ambient,accent;
uniform float mist,wet,time,flash,steps,detail;
uniform sampler2D shade;
uniform int showShadow,hand;
out vec4 pixel;
float hash(vec2 a){
 vec3 p=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float vis(vec3 normal){
 vec3 q=lightPos.xyz*.5+.5;
 if(showShadow==0||hand==1||any(greaterThan(abs(q-.5),vec3(.496))))return 1.;
 float bias=.00122+.00175*(1.-clamp(dot(normal,sun),0.,1.));
 vec2 size=1./vec2(textureSize(shade,0));
 float total=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  total+=step(q.z-bias,texture(shade,q.xy+vec2(float(i),float(j))*size).r);
 }
 return .2+.8*total/9.;
}
void main(){
 vec3 n=normalize(N),v=normalize(eye-P);
 float d=length(eye-P),rough=M.x,metal=M.y,glow=M.z;
 vec3 base=color;
 float puddle=0.;
 if(M.w>.5&&detail>.0){
  vec2 uv=abs(n.y)>.65?P.xz:(abs(n.z)>.65?P.xy:P.zy);
  float a=noise(uv*2.3),b=noise(uv*39.),c=noise(uv*9.);
  if(M.w<1.5){
   float cut=step(.989,max(fract(uv.x*.5),fract(uv.y*.5)));
   base*=.78+.18*a+.1*b+.13*c-.27*cut;
   puddle=wet*smoothstep(.35,.67,a*.7+c*.3)*max(0.,n.y);
   n=normalize(n+vec3(.025*(b-.5),0.,.023*(c-.5)));
  }else if(M.w<2.5){
   float flake=smoothstep(.73,.86,a*.28+b*.45+c*.27);
   base=mix(base*(.8+.18*c+.1*b),vec3(.36,.2,.12),flake*.7);
   rough+=flake*.2;
  }else if(M.w<3.5){
   float ripple=sin(uv.x*5.+time)*sin(uv.y*8.+time*.48);
   n=normalize(n+vec3(.08*ripple,0.,.16*(noise(uv*4.+time*.3)-.5)));
   puddle=.95;
  }else{
   base*=.86+.12*c+.07*sin(uv.x*55.+a*9.)+.06*b;
  }
 }
 float occ=vis(n),diff=max(dot(n,sun),0.);
 if(steps>0.)diff=floor(diff*steps+.5)/steps;
 vec3 h=normalize(sun+v);
 rough=mix(rough,.11,puddle);
 float spec=pow(max(0.,dot(n,h)),mix(146.,5.,rough))*(.22+.78*metal+puddle)*occ;
 float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
 vec3 amb=ambient*(.74+.26*n.y);
 vec3 lit=base*(amb+lightColor*diff*occ)+mix(lightColor,base,metal)*spec;
 lit+=sky*rim*(.07+.28*metal);
 vec3 reflected=reflect(-v,n);
 lit=mix(lit,mix(air,sky,clamp(reflected.y,0.,1.)),puddle*(.13+.48*rim));
 lit+=glow*base+flash*accent*exp(-d*.72)*.95;
 float fog=hand==1?0.:1.-exp(-d*mist);
 vec3 col=mix(lit,air,fog)+lightColor*pow(max(0.,dot(sun,-v)),8.)*fog*.4;
 pixel=vec4(col,1.);
}`;
const skyVS = `
out vec2 coord;
void main(){coord=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(coord,.999999,1.);}`;
const skyFS = `
in vec2 coord;
uniform mat4 vp;
uniform vec3 eye,sun,sky,air,lightColor;
out vec4 pixel;
void main(){
 vec4 end=inverse(vp)*vec4(coord,1.,1.);
 vec3 dir=normalize(end.xyz/end.w-eye);
 float q=max(dot(dir,sun),0.);
 vec3 col=mix(air,sky,pow(clamp(dir.y*1.72,0.,1.),.64));
 col+=lightColor*(pow(q,12.)*.17+pow(q,160.)*.4+smoothstep(.9981,.9987,q)*.9);
 pixel=vec4(col,1.);
}`;
export function createRenderer(
  canvas,
  look,
  { shadowSize = 1024, detail = true, focus = [0, 0, 0], span = 24 } = {},
) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) throw Error("WebGL 2 unavailable on this device");
  const resources = [];
  function program(v, f) {
    const p = gl.createProgram();
    for (const [src, type] of [
      [v, gl.VERTEX_SHADER],
      [f, gl.FRAGMENT_SHADER],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(
        shader,
        "#version 300 es\nprecision highp float;\n" + src,
      );
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p));
    resources.push(() => gl.deleteProgram(p));
    const map = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(p, i);
      map[name] = gl.getUniformLocation(p, name);
    }
    return { p, ...map };
  }
  const surface = program(vs, fs),
    sky = program(skyVS, skyFS);
  const depth = program(
    "layout(location=0) in vec3 pos;uniform mat4 world,vp;void main(){gl_Position=vp*world*vec4(pos,1.);}",
    "void main(){}",
  );
  const models = new Map();
  function upload(key, vertices) {
    const vao = gl.createVertexArray(),
      buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    for (let n = 0; n < 4; n++) {
      gl.enableVertexAttribArray(n);
      gl.vertexAttribPointer(n, n === 3 ? 4 : 3, gl.FLOAT, false, 52, n * 12);
    }
    models.set(key, { vao, count: vertices.length / 13 });
    resources.push(() => {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(buf);
    });
  }
  const sun = V.unit(look.sun || [-0.55, 0.85, -0.43]);
  const lightEye = V.add(focus, V.mul(sun, span * 2));
  const lamp = compose(
    [
      1 / span,
      0,
      0,
      0,
      0,
      1 / span,
      0,
      0,
      0,
      0,
      -1 / (span * 2),
      0,
      0,
      0,
      -1,
      1,
    ],
    view(lightEye, V.mul(sun, -1)),
  );
  const shadow = gl.createTexture(),
    fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, shadow);
  const res = shadowSize || 1;
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.DEPTH_COMPONENT24,
    res,
    res,
    0,
    gl.DEPTH_COMPONENT,
    gl.UNSIGNED_INT,
    null,
  );
  for (const k of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.TEXTURE_2D,
    shadow,
    0,
  );
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw Error("Depth target unavailable");
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  resources.push(() => {
    gl.deleteTexture(shadow);
    gl.deleteFramebuffer(fb);
  });
  for (const p of [surface, sky]) {
    gl.useProgram(p.p);
    gl.uniform3fv(p.sun, sun);
    for (const [k, def] of [
      ["sky", "#6292b8"],
      ["air", "#ffe2bc"],
      ["lightColor", "#ffe5c5"],
    ])
      gl.uniform3fv(p[k], rgb(look[k] || def));
  }
  gl.useProgram(surface.p);
  gl.uniform3fv(surface.ambient, rgb(look.ambient || "#888b9a"));
  gl.uniform3fv(surface.accent, rgb(look.accent || "#ffc54b"));
  gl.uniformMatrix4fv(surface.lamp, false, lamp);
  gl.uniform1f(surface.mist, look.mist ?? 0.02);
  gl.uniform1f(surface.wet, look.wet ?? 0);
  gl.uniform1f(surface.steps, look.steps ?? 0);
  gl.uniform1f(surface.detail, Number(detail));
  gl.uniform1i(surface.showShadow, shadowSize ? 1 : 0);
  gl.uniform1i(surface.shade, 0);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  let stats,
    dirty = true;
  function draw(p, list) {
    for (const item of list) {
      const m = models.get(item.id);
      if (!m) throw Error("Geometry was not uploaded: " + item.id);
      gl.uniformMatrix4fv(p.world, false, item.matrix || identity);
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
      stats.calls++;
      stats.triangles += m.count / 3;
    }
  }
  function frame({
    eye,
    dir,
    fov = 70,
    world = [],
    fixed = [],
    held = [],
    handFov = 53,
    time = 0,
    flash = 0,
    near = 0.045,
    far = 160,
    shadowsDirty = false,
  }) {
    stats = { calls: 0, triangles: 0 };
    const aspect = canvas.width / canvas.height;
    if (shadowSize && (dirty || shadowsDirty)) {
      gl.useProgram(depth.p);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, res, res);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(depth.vp, false, lamp);
      draw(depth, fixed);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, shadow);
      dirty = false;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const vp = compose(perspective(fov, aspect, near, far), view(eye, dir));
    for (const p of [sky, surface]) {
      gl.useProgram(p.p);
      gl.uniformMatrix4fv(p.vp, false, vp);
      gl.uniform3fv(p.eye, eye);
      if (p === sky) {
        gl.bindVertexArray(null);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    gl.uniform1i(surface.hand, 0);
    gl.uniform1f(surface.time, time);
    gl.uniform1f(surface.flash, flash);
    draw(surface, fixed);
    draw(surface, world);
    if (held.length) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(surface.hand, 1);
      gl.uniform3fv(surface.eye, [0, 0, 0]);
      gl.uniformMatrix4fv(
        surface.vp,
        false,
        perspective(handFov, aspect, 0.012, 10),
      );
      draw(surface, held);
    }
    gl.bindVertexArray(null);
    return { ...stats, vp };
  }
  return {
    upload,
    frame,
    dispose: () => {
      for (const fn of resources) fn();
    },
  };
}
