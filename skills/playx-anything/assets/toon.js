// Outline visible surfaces from a depth attachment. Draw the stage offscreen then project labels onto its canvas.
function toonStage(
  width,
  height,
  {
    outline = "#231f39",
    strength = 0.93,
    weight = 1.3,
    background = "#ffdd98",
  } = {},
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const m = miniature(canvas, { toon: true, background });
  if (!m) throw Error("WebGL 2 required");
  const g = canvas.getContext("webgl2");
  const f = g.createFramebuffer();
  g.bindFramebuffer(g.FRAMEBUFFER, f);
  function texture(unit, fmt, format, type, attachment) {
    const tex = g.createTexture();
    g.activeTexture(unit);
    g.bindTexture(g.TEXTURE_2D, tex);
    g.texImage2D(g.TEXTURE_2D, 0, fmt, width, height, 0, format, type, null);
    for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER])
      g.texParameteri(g.TEXTURE_2D, k, g.NEAREST);
    for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T])
      g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE);
    g.framebufferTexture2D(g.FRAMEBUFFER, attachment, g.TEXTURE_2D, tex, 0);
  }
  texture(g.TEXTURE0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, g.COLOR_ATTACHMENT0);
  texture(
    g.TEXTURE1,
    g.DEPTH_COMPONENT24,
    g.DEPTH_COMPONENT,
    g.UNSIGNED_INT,
    g.DEPTH_ATTACHMENT,
  );
  if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE)
    throw Error("Depth buffer unavailable");
  const prog = g.createProgram();
  function shade(type, src) {
    const s = g.createShader(type);
    g.shaderSource(s, "#version 300 es\n" + src);
    g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS))
      throw Error(g.getShaderInfoLog(s));
    g.attachShader(prog, s);
    g.deleteShader(s);
  }
  shade(
    g.VERTEX_SHADER,
    "out vec2 uv; void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}",
  );
  shade(
    g.FRAGMENT_SHADER,
    `precision highp float;
 uniform highp sampler2D depthMap;uniform sampler2D art;
 uniform vec3 ink;uniform float weight,strength;
 in vec2 uv;out vec4 result;
 void main(){
 vec2 d=weight/vec2(textureSize(art,0));
 float z=texture(depthMap,uv).r;
 vec2 dx=vec2(d.x,0.),dy=vec2(0.,d.y);
 float ex=abs(texture(depthMap,uv+dx).r+texture(depthMap,uv-dx).r-2.*z);
 float ey=abs(texture(depthMap,uv+dy).r+texture(depthMap,uv-dy).r-2.*z);
 float edge=smoothstep(.00058,.0025,max(ex,ey));
 result=vec4(mix(texture(art,uv).rgb,ink,edge*strength),1.);
 }`,
  );
  g.linkProgram(prog);
  if (!g.getProgramParameter(prog, g.LINK_STATUS))
    throw Error(g.getProgramInfoLog(prog));
  g.useProgram(prog);
  const at = (k) => g.getUniformLocation(prog, k);
  g.uniform1i(at("art"), 0);
  g.uniform1i(at("depthMap"), 1);
  g.uniform1f(at("weight"), weight);
  g.uniform1f(at("strength"), strength);
  g.uniform3fv(
    at("ink"),
    outline
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16) / 255),
  );
  function project(
    [x, y, z],
    { yaw, tilt, target, halfHeight, distance = Infinity },
  ) {
    x -= target[0];
    y -= target[1];
    z -= target[2];
    const right = x * Math.cos(yaw) - z * Math.sin(yaw),
      forward = x * Math.sin(yaw) + z * Math.cos(yaw);
    const up = y * Math.cos(tilt) - forward * Math.sin(tilt),
      depth = y * Math.sin(tilt) + forward * Math.cos(tilt);
    const scale = height / (2 * halfHeight * (1 - depth / distance));
    return [width / 2 + scale * right, height / 2 - scale * up, scale];
  }
  function ball(x, y, z, sx, sy, sz, color, segments = 12) {
    const point = (a, b) => [
      x + sx * Math.cos(b) * Math.cos(a),
      y + sy * Math.sin(b),
      z + sz * Math.cos(b) * Math.sin(a),
    ];
    const rings = Math.ceil(segments / 2);
    for (let j = 0; j < rings; j++)
      for (let i = 0; i < segments; i++) {
        const a = (i * 2 * Math.PI) / segments,
          b = (j * Math.PI) / rings - Math.PI / 2;
        const c = a + (2 * Math.PI) / segments,
          d = b + Math.PI / rings;
        m.quad(point(a, b), point(a, d), point(c, d), point(c, b), color);
      }
  }
  function draw(camera, fixed = []) {
    const moving = m.bake();
    const buf = new Float32Array(fixed.length + moving.length);
    buf.set(fixed);
    buf.set(moving, fixed.length);
    g.bindFramebuffer(g.FRAMEBUFFER, f);
    g.enable(g.DEPTH_TEST);
    m.draw(buf, camera);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.disable(g.DEPTH_TEST);
    g.useProgram(prog);
    g.drawArrays(g.TRIANGLES, 0, 3);
    return canvas;
  }
  // Allocate speech boxes in projected left-to-right order. Keep each tail on the actual speaker.
  function labels(
    points,
    camera,
    { x = 0, y = 0, scale = 1, width = canvas.width, gap = 6 },
    widths,
  ) {
    if (
      widths.length !== points.length ||
      widths.some((w) => !Number.isFinite(w) || w <= 0) ||
      widths.reduce((s, n) => s + n, 0) + gap * (points.length + 1) > width
    )
      throw Error(
        "Labels exceed row width; shorten text or reduce the number of simultaneous labels",
      );
    const all = points.map((p, i) => {
      const [u, v] = project(p, camera);
      return { id: i, x: x + u * scale, y: y + v * scale, width: widths[i] };
    });
    const sorted = [...all].sort((a, b) => a.x - b.x);
    let cursor = gap;
    for (const q of sorted) {
      q.center = Math.max(cursor + q.width / 2, q.x);
      cursor = q.center + q.width / 2 + gap;
    }
    cursor = width - gap;
    for (const q of sorted.reverse()) {
      q.center = Math.min(cursor - q.width / 2, q.center);
      cursor = q.center - q.width / 2 - gap;
    }
    return all;
  }
  function reaction(clock, age, mood, phase = 0, reduced = false) {
    if (reduced) return 0;
    const bob = 0.045 * Math.sin(clock * 2.4 + phase);
    return (
      bob +
      (mood > 0
        ? 0.28 * Math.sin(Math.PI * Math.min(1, age / 0.51))
        : mood < 0
          ? -0.14
          : 0)
    );
  }
  return { ...m, ball, project, draw, canvas, labels, reaction };
}
