import { V, basis, makeForm, point } from "./forms.js";
import { createRenderer } from "./light.js";
import { facing } from "./world.js";
export function batch(forms) {
  const size = forms.reduce((sum, f) => sum + f.length, 0);
  if (size > 13000000) throw Error("Reduce static mesh detail");
  const data = new Float32Array(size);
  let end = 0;
  for (const form of forms) {
    data.set(form, end);
    end += form.length;
  }
  return data;
}
export function buildScene(recipe, look) {
  const { scene, models } = recipe;
  const fixed = [];
  const ground = makeForm(
    {
      base: [
        {
          size: [scene.size[0] + 6, 0.2, scene.size[1] + 6],
          at: [0, -0.1, 0],
          mat: scene.floor,
        },
      ],
    },
    "base",
    { materials: look.materials },
  );
  fixed.push(ground.vertices);
  for (const o of scene.objects || []) {
    const { at, rot, scale } = o;
    const f = makeForm(models, o.model, look, { at, rot, scale });
    fixed.push(f.vertices);
  }
  const actors = new Set(
    [
      scene.tool?.model,
      ...scene.objectives.map((o) => o.model),
      ...Object.values(scene.actors || {}).map((a) => a.model),
    ].filter(Boolean),
  );
  const geo = { fixed: batch(fixed) };
  for (const name of actors)
    geo["m:" + name] = makeForm(models, name, look).vertices;
  for (const [k, col] of [
    ["accent", look.accent],
    ["alarm", look.alarm || "#ff633b"],
    ["chalk", "#ffffdb"],
  ]) {
    const key = "fx:" + k;
    geo[key] = makeForm(
      { dot: [{ shape: "ball", sides: 6, mat: "c" }] },
      "dot",
      { materials: { c: { color: col, glow: 1.9 } } },
    ).vertices;
  }
  return geo;
}
export function display(canvas, overlay, recipe, look, sim, quality) {
  const c = overlay.getContext("2d"),
    { s } = sim;
  const renderer = createRenderer(canvas, look, {
    span: Math.max(...s.scene.size) * 0.71,
    shadowSize: quality === "low" ? 0 : quality === "high" ? 2048 : 1024,
    detail: quality !== "low",
  });
  const geo = buildScene(recipe, look);
  for (const [key, data] of Object.entries(geo)) renderer.upload(key, data);
  const fixed = [{ id: "fixed" }];
  let effects = [],
    hit = 0,
    notice = 0,
    hurt = 0,
    feedback = 0,
    swing = 0;
  const simple = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sparks = (p, color, n) => {
    for (let i = 0; i < n; i++)
      effects.push({
        p: [...p],
        v: [
          Math.sin(i * 71) * 1.75,
          1 + Math.cos(i * 17) * 1.6,
          Math.cos(i * 97) * 2,
        ],
        life: 0.24 + (i % 6) * 0.04,
        color,
      });
    effects = effects.slice(-100);
  };
  function react(e) {
    if (e.type === "reset") {
      effects = [];
      hit = notice = feedback = hurt = swing = 0;
    }
    if (e.type === "swing") swing = 0.45;
    if (e.type === "fire") feedback = 0.087;
    if (e.type === "hurt") hurt = 0.32;
    if (e.type === "complete") notice = 0.48;
    if (e.type === "hit" || e.type === "down") hit = 0.19;
    if (["hit", "impact", "down"].includes(e.type))
      sparks(
        e.p,
        e.type === "impact" ? "chalk" : "accent",
        e.type === "down" ? 23 : 6,
      );
  }
  function draw(dt) {
    const w = overlay.width,
      h = overlay.height,
      cx = w / 2,
      cy = h / 2;
    const factor = V.bound(Math.min(w / 900, h / 580), 0.72, 1.6);
    const world = [],
      held = [];
    const tick = (v) => Math.max(0, v - dt);
    hit = tick(hit);
    notice = tick(notice);
    feedback = tick(feedback);
    hurt = tick(hurt);
    swing = tick(swing);
    const bob = simple ? 0 : Math.sin(s.step) * s.move;
    const eye = sim.eye();
    eye[1] += 0.028 * bob;
    const direction = facing(
      s.yaw,
      s.pitch + s.kick + (simple ? 0 : Math.sin(s.t * 92) * s.shake * 0.085),
    );
    function place(id, at, rot = [0, 0, 0], scale = 1) {
      world.push({ id, matrix: basis({ at, rot, scale }) });
    }
    const marker = (p, size, color = "accent") =>
      place("fx:" + color, p, [0, 0, 0], size);
    for (const o of s.objectives)
      if (o.model) {
        const y = o.float ? Math.sin(s.t * 1.8) * 0.1 : 0;
        place(
          "m:" + o.model,
          [o.at[0], y, o.at[1]],
          [0, o.spin ? s.t * o.spin : o.angle || 0, 0],
          o.done ? 0.68 : 1,
        );
        if (sim.active(o))
          marker(
            [o.at[0], o.beacon ?? 2.05, o.at[1]],
            0.15 + Math.cos(s.t * 4) * 0.025,
          );
      }
    for (const e of s.actors) {
      const base = [...e.p];
      base[1] += e.def.fly
        ? Math.sin(s.t * 3 + e.id) * 0.07
        : Math.abs(Math.sin(s.t * 5 + e.id)) * 0.035;
      place("m:" + e.def.model, base, [
        0,
        (e.turn * 180) / Math.PI,
        Math.sin(e.id * 1.3 + s.t * 2.5) * (e.hit ? 14 : 3),
      ]);
      marker(
        V.add(base, [0, (e.def.center ?? 0.72) + (e.def.weakY ?? 0.53), 0]),
        e.wind ? 0.5 : 0.19,
        e.wind ? "alarm" : "accent",
      );
    }
    for (const b of s.orbs) {
      marker(b.p, 0.27, "alarm");
      for (let k = 1; k < 5; k++)
        marker(V.add(b.p, V.mul(b.dir, -k * 0.12)), 0.16 / k, "alarm");
    }
    for (const d of s.decals) marker(d.p, 0.045);
    effects = effects.filter((e) => {
      e.p = V.add(e.p, V.mul(e.v, dt));
      e.v[1] -= 5 * dt;
      e.life -= dt;
      if (e.life <= 0) return false;
      marker(e.p, 0.095 * e.life, e.color);
      return true;
    });
    if (s.kit.model) {
      const r = s.reload ? Math.sin((Math.PI * s.reload) / s.kit.reload) : 0;
      const hand = s.kit.pose || [0.25, -0.21, -0.66];
      const at = [
        hand[0] * (1 - s.aim) * Math.min(1, w / h) + bob * 0.008 - 0.18 * r,
        hand[1] + (s.kit.lift ?? 0.06) * s.aim + 0.009 * bob - r * 0.12,
        hand[2] + s.kick * 1.7 - swing * 0.48 + s.aim * 0.075,
      ];
      const scale = V.bound(w / h, 0.66, 1) * (s.kit.scale ?? 1);
      held.push({
        id: "m:" + s.kit.model,
        matrix: basis({
          at,
          rot: [s.kick * 160 - 21 * r, 8 * r, -50 * r + swing * 83],
          scale,
        }),
      });
    }
    const frame = renderer.frame({
      eye,
      dir: direction,
      fov: (s.scene.fov ?? 73) - s.aim * 20,
      world,
      fixed,
      held,
      time: s.t,
      flash: s.flash * 17,
    });
    function project(p) {
      const a = point(frame.vp, p),
        d = V.dot(V.sub(p, eye), direction);
      if (d < 0.07) return null;
      return [(a[0] / d + 1) * cx, (1 - a[1] / d) * cy, d];
    }
    c.clearRect(0, 0, w, h);
    if (look.weather === "rain" && !simple) {
      c.strokeStyle = "#cbeffc5c";
      c.lineWidth = 0.7 * factor;
      c.beginPath();
      for (let i = 0; i < Math.round(w / 8); i++) {
        const x = (((i * 43.13 - s.t * 57) % w) + w) % w,
          y = (i * 217 + s.t * (640 + (i % 4) * 160)) % h;
        c.moveTo(x, y);
        c.lineTo(x - 2, y + 11 + (i % 10));
      }
      c.stroke();
    }
    if (look.weather === "pollen" && !simple) {
      c.fillStyle = "#fff6afba";
      for (let i = 0; i < 40; i++) {
        const x = (w + i * 71 + Math.sin(i * 9 + s.t * 0.8) * 40) % w,
          y = (h + i * 179 + Math.sin(i + s.t * 0.5) * 18) % h;
        c.fillRect(x, y, (i % 3) + 1, (i % 3) + 1);
      }
    }
    for (const e of s.actors)
      if (e.wind > 0 || e.hit) {
        const pos = project(V.add(e.p, [0, (e.def.center ?? 0.72) + 1, 0]));
        if (pos && s.grid.visible(eye, e.p)) {
          c.fillStyle = e.wind ? look.alarm || "#ff5432" : "#fff";
          c.font = "bold " + 18 * factor + "px system-ui";
          c.textAlign = "center";
          c.fillText(e.wind ? "!" : "×", pos[0], pos[1]);
        }
      }
    if (hurt || notice > 0) {
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(cx, cy));
      g.addColorStop(0.4, "transparent");
      g.addColorStop(1, hurt ? "#e43414bd" : look.accent + "66");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }

    // Objective markers remain on-screen for things behind the player.
    for (const o of s.objectives) {
      if (!sim.active(o) || !o.at || s.focus === o) continue;
      const target = [o.at[0], o.beacon ?? 2.1, o.at[1]],
        diff = V.sub(target, eye);
      const angle = Math.atan2(diff[0], -diff[2]) - s.yaw;
      const pos = project(target),
        sign = Math.sin(angle) > 0 ? 1 : -1;
      let x = pos ? pos[0] : cx + sign * w,
        y = pos ? pos[1] : cy;
      const off = x < 32 || x > w - 32;
      x = V.bound(x, 38, w - 38);
      y = V.bound(y, h * 0.22, h * 0.7);
      if (Math.abs(x - cx) < 52 && Math.abs(y - cy) < 93) y = cy - 96 * factor;
      c.save();
      c.translate(x, y);
      c.scale(factor, factor);
      c.fillStyle = "#091625c9";
      c.beginPath();
      c.arc(0, 0, 15, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = look.accent;
      c.lineWidth = 2;
      c.stroke();
      c.textAlign = "center";
      c.fillStyle = look.accent;
      c.font = "bold 17px system-ui";
      c.fillText(off ? (sign > 0 ? "›" : "‹") : o.mark || "◆", 0, 6);
      c.fillStyle = "white";
      c.shadowColor = "#101822";
      c.shadowBlur = 4;
      c.font = "bold 13px monospace";
      c.fillText(Math.round(Math.hypot(...diff)) + " m", 0, 31);
      c.restore();
    }
    c.save();
    c.translate(cx, cy);
    c.scale(factor, factor);
    c.shadowColor = "black";
    c.shadowBlur = 3;
    c.strokeStyle = hit ? look.accent : "#fffeea";
    c.lineWidth = 2;
    if (hit) c.rotate(Math.PI / 4);
    for (let j = 0; j < 4; j++) {
      c.rotate(Math.PI / 2);
      const r =
        (s.kit.mode === "observe" ? 21 : 5) + feedback * 74 + s.move * 3;
      c.beginPath();
      c.moveTo(r, 0);
      c.lineTo(r + 7, 0);
      c.stroke();
    }
    if (s.focus?.progress || s.reload) {
      const progress = s.reload
        ? 1 - s.reload / s.kit.reload
        : s.focus.progress;
      c.strokeStyle = look.accent;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(0, 0, 33, -Math.PI / 2, progress * 2 * Math.PI - Math.PI / 2);
      c.stroke();
    }
    c.restore();
    return frame;
  }
  return { draw, react, dispose: renderer.dispose };
}
