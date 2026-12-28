// Tiny mesh builder. Coordinates are X right, Y up, Z toward the camera.
// Upright boxes and tapered rings are sufficient for a blockout and a small diorama.
function miniature(canvas, { toon = false, background = null } = {}) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  function shader(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, "#version 300 es\n" + source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  shader(
    gl.VERTEX_SHADER,
    `
 in vec3 position,normal,tint;
 uniform vec4 orbit;
 uniform vec3 target;
 uniform float scale, perspective, aspect;
 out vec3 color;
 void main(){
  vec3 v=position-target;
  float x=v.x*orbit.x-v.z*orbit.y;
  float z=v.x*orbit.y+v.z*orbit.x;
  float y=v.y*orbit.z-z*orbit.w;
  float depth=z*orbit.z+v.y*orbit.w;
  float w=1.-depth*perspective;
  gl_Position=vec4(x*scale/aspect,y*scale,-depth*.026,w);
  float diffuse=max(dot(normal,normalize(vec3(-.65,1.,.42))),0.);
 ${toon ? "diffuse=diffuse>.72?1.:diffuse>.25?.70:.24;" : ""}
  color=tint*(vec3(.59,.65,.77)+vec3(.56,.47,.33)*diffuse);
  color=mix(color,vec3(.92,.81,.70),clamp(-depth*.012,0.,.34)*step(.001,perspective));
 }`,
  );
  shader(
    gl.FRAGMENT_SHADER,
    `precision highp float;
 in vec3 color;out vec4 result;
 void main(){result=vec4(color,1.);}`,
  );
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  ["position", "normal", "tint"].forEach((key, i) => {
    const attr = gl.getAttribLocation(program, key);
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 3, gl.FLOAT, false, 36, i * 12);
  });
  const loc = (name) => gl.getUniformLocation(program, name);
  const uniforms = Object.fromEntries(
    ["orbit", "target", "scale", "perspective", "aspect"].map((k) => [
      k,
      loc(k),
    ]),
  );
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(
    ...(background
      ? background
          .slice(1)
          .match(/../g)
          .map((x) => parseInt(x, 16) / 255)
      : [0.91, 0.82, 0.69]),
    1,
  );
  const colors = new Map();
  let coords = [];
  function triangle(a, b, c, hex) {
    const u = b.map((v, i) => v - a[i]),
      v = c.map((val, i) => val - a[i]);
    const n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const len = Math.hypot(...n);
    if (!len) return;
    if (!colors.has(hex))
      colors.set(
        hex,
        hex.match(/../g).map((x) => parseInt(x, 16) / 255),
      );
    const normal = n.map((x) => x / len);
    for (const p of [a, b, c]) coords.push(...p, ...normal, ...colors.get(hex));
  }
  function quad(a, b, c, d, tint) {
    triangle(a, b, c, tint);
    triangle(a, c, d, tint);
  }
  // Dimensions are full width and depth. Bottom and top share the same centre axis.
  function solid(x, y, z, w, h, d, tint, sides = 4, top = 1, turn = 0) {
    const ring = (i, f, dy) => {
      const angle = ((i + (sides === 4 ? 0.5 : 0)) * Math.PI * 2) / sides;
      const r = f * (sides === 4 ? Math.SQRT1_2 : 0.5);
      const a = w * r * Math.cos(angle),
        b = d * r * Math.sin(angle);
      return [
        x + a * Math.cos(turn) - b * Math.sin(turn),
        y + dy,
        z + b * Math.cos(turn) + a * Math.sin(turn),
      ];
    };
    for (let i = 0; i < sides; i++) {
      const a = ring(i, 1, 0),
        b = ring(i + 1, 1, 0),
        c = ring(i + 1, top, h),
        d1 = ring(i, top, h);
      quad(a, d1, c, b, tint);
      triangle([x, y + h, z], c, d1, tint);
      triangle([x, y, z], a, b, tint);
    }
  }
  function bake() {
    const result = new Float32Array(coords);
    coords = [];
    return result;
  }
  function draw(scene, { yaw, tilt, target, halfHeight, distance = Infinity }) {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(
      uniforms.orbit,
      Math.cos(yaw),
      Math.sin(yaw),
      Math.cos(tilt),
      Math.sin(tilt),
    );
    gl.uniform3fv(uniforms.target, target);
    gl.uniform1f(uniforms.scale, 1 / halfHeight);
    gl.uniform1f(uniforms.aspect, canvas.width / canvas.height);
    gl.uniform1f(uniforms.perspective, 1 / distance);
    gl.bufferData(gl.ARRAY_BUFFER, scene, gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, scene.length / 9);
  }
  return { solid, triangle, quad, bake, draw };
}
