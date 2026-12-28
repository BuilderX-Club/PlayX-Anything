// A small offline canvas host. The author supplies every rule, graphic and control.
export function stage(canvas, make, lookId, still = false, edition = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas 2D unavailable");
  const title = document.querySelector("title");
  const listeners = [];
  const motion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const live = still ? null : document.getElementById("state");
  let previous = 0,
    remaining = 0,
    running = true,
    active = false,
    audio = null,
    req;
  let inputKey = null;
  const input = { x: 0, y: 0, dx: 0, dy: 0, down: false, keys: new Set() };
  const listen = (el, key, handler) => {
    el.addEventListener(key, handler);
    listeners.push(() => el.removeEventListener(key, handler));
  };
  let effect;
  function cue(hz = 350, to = 150, ms = 80, event = "action", x, y) {
    const item = edition.media?.[event];
    if (active && item?.rig && !still) effect = { rig: item.rig, t: 0, x, y };
    if (active && audio && item?.sound && !still) {
      playEffect(audio, item.sound, item.volume);
      return;
    }
    if (!active || still || !audio) return;
    const osc = audio.createOscillator(),
      amp = audio.createGain(),
      t = audio.currentTime;
    osc.type = "sine";
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
    amp.gain.setValueAtTime(0.035, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start(t);
    osc.stop(t + ms / 1000);
  }
  function unlock() {
    if (active) return;
    active = true;
    if (typeof AudioContext !== "undefined")
      try {
        audio = new AudioContext();
        audio.resume().catch(() => {});
      } catch {}
  }
  const api = {
    settings: Object.freeze({ ...edition.settings }),
    ctx,
    input,
    cue,
    actor(event, seconds, x, y, radius, loop = true) {
      const rig = edition.media?.[event]?.rig;
      if (!rig) return false;
      const t = Math.max(0, seconds);
      drawEffect(
        ctx,
        rig,
        motion ? 0 : loop ? t % rig.duration : t,
        x,
        y,
        radius,
      );
      return true;
    },
    sound(event) {
      const item = edition.media?.[event];
      if (active && audio && item?.sound && !still)
        playEffect(audio, item.sound, item.volume);
    },
    motion,
    look: lookId,
    still,
    rect(x, y, w, h, fill, r = 0) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
    },
    dot(x, y, r, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    },
    text(s, x, y, font, fill, align = "left") {
      ctx.fillStyle = fill;
      ctx.font = font;
      ctx.textAlign = align;
      ctx.textBaseline = "middle";
      ctx.fillText(s, x, y);
    },
    path(d, fill, stroke, width = 1) {
      const p = new Path2D(d);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill(p);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke(p);
      }
    },
  };
  const game = make(api);
  let { width: w, height: h } = game;
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    Math.min(w, h) < 1 ||
    Math.max(w, h) > 2048
  )
    throw Error("Invalid logical size");
  function fit() {
    const next = !still && game.layout?.(innerWidth, innerHeight);
    if (next) {
      w = next.width;
      h = next.height;
    }
    if (
      !Number.isInteger(w) ||
      !Number.isInteger(h) ||
      Math.min(w, h) < 1 ||
      Math.max(w, h) > 2048
    )
      throw Error("Invalid layout size");
    const dpr = Math.min(2, Math.max(1, devicePixelRatio || 1));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (!still) canvas.style.width = "min(100vw, " + (100 * w) / h + "svh)";
  }
  fit();
  canvas.setAttribute("aria-label", game.title + " · " + game.hint);
  if (!still) {
    title.textContent = edition.title || game.title;
    document.body.style.background = game.background || "#161a23";
    document.documentElement.lang = game.lang || "zh-CN";
    canvas.style.width = "min(100vw, " + (100 * w) / h + "svh)";
  }
  function draw() {
    ctx.save();
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    game.draw();
    if (effect) {
      const { rig, t, x, y } = effect,
        radius = Math.min(w, h) * 0.108;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (rig.duration - t) * 10);
      drawEffect(
        ctx,
        rig,
        motion ? 0 : t,
        x ?? w * 0.82,
        y ?? h * 0.32,
        radius,
      );
      ctx.restore();
    }
    ctx.restore();
    if (live) {
      const state = game.status();
      if (state !== live.textContent) live.textContent = state;
    }
  }
  function send(type, key) {
    game.action?.(type, key);
    draw();
  }
  function coords(e) {
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) * w) / box.width,
      y = ((e.clientY - box.top) * h) / box.height;
    input.dx = x - input.x;
    input.dy = y - input.y;
    input.x = x;
    input.y = y;
  }
  function cancel() {
    input.keys.clear();
    input.down = false;
    inputKey = null;
    send("cancel");
  }
  function loop(t) {
    remaining += previous
      ? Math.max(0, Math.min(0.15, (t - previous) / 1000))
      : 0;
    previous = t;
    if (running && active) {
      while (remaining >= 1 / 60) {
        if (effect && (effect.t += 1 / 60) >= effect.rig.duration)
          effect = null;
        game.tick?.(1 / 60);
        remaining -= 1 / 60;
      }
    } else remaining = 0;
    if (running) draw();
    req = requestAnimationFrame(loop);
  }
  draw();
  if (still) return { game, draw };
  listen(window, "resize", () => {
    cancel();
    fit();
    draw();
  });
  listen(canvas, "pointerdown", (e) => {
    if (inputKey !== null) return;
    unlock();
    coords(e);
    input.dx = 0;
    input.dy = 0;
    inputKey = e.pointerId;
    input.down = true;
    canvas.setPointerCapture(inputKey);
    send("down");
  });
  function dragTo(e) {
    const fromX = input.x,
      fromY = input.y;
    coords(e);
    const toX = input.x,
      toY = input.y;
    const n =
      game.dragStep > 0
        ? Math.min(
            128,
            Math.max(
              1,
              Math.ceil(Math.hypot(input.dx, input.dy) / game.dragStep),
            ),
          )
        : 1;
    input.dx /= n;
    input.dy /= n;
    for (let i = 1; i <= n; i++) {
      input.x = fromX + ((toX - fromX) * i) / n;
      input.y = fromY + ((toY - fromY) * i) / n;
      game.action?.("drag");
    }
    draw();
  }
  listen(canvas, "pointermove", (e) => {
    if (inputKey === e.pointerId) dragTo(e);
  });
  listen(canvas, "pointerup", (e) => {
    if (inputKey === e.pointerId) {
      if (game.dragStep) dragTo(e);
      coords(e);
      inputKey = null;
      input.down = false;
      send("up");
    }
  });
  listen(canvas, "pointercancel", cancel);
  listen(canvas, "lostpointercapture", (e) => {
    if (inputKey === e.pointerId) cancel();
  });
  listen(window, "keydown", (e) => {
    if (e.metaKey || e.altKey || e.ctrlKey || e.repeat || e.code === "Tab")
      return;
    unlock();
    e.preventDefault();
    input.keys.add(e.code);
    if (e.code === "KeyR") {
      cancel();
      effect = null;
      game.reset();
      draw();
    } else send("key", e.code);
  });
  listen(window, "keyup", (e) => {
    input.keys.delete(e.code);
    send("release", e.code);
  });
  listen(window, "blur", () => {
    running = false;
    cancel();
  });
  listen(window, "focus", () => {
    running = true;
    previous = 0;
  });
  listen(document, "visibilitychange", () => {
    running = !document.hidden;
    previous = 0;
    if (!running) cancel();
  });
  req = requestAnimationFrame(loop);
  return {
    game,
    draw,
    dispose() {
      for (const fn of listeners) fn();
      cancelAnimationFrame(req);
      audio?.close();
    },
  };
}
