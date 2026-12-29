import { createWorld, STEP } from "./world.js";
import { display } from "./display.js";
import { V } from "./forms.js";
export function launch(recipe, look) {
  const $ = (id) => document.getElementById(id);
  const main = document.querySelector("main"),
    canvas = $("world"),
    overlay = $("overlay");
  const textFor = (cn, en) => (playxZh ? cn : en);
  function adapt(obj, key) {
    if (!playxZh && obj?.[key + "En"]) obj[key] = obj[key + "En"];
  }
  adapt(recipe, "title");
  adapt(recipe, "intro");
  adapt(look, "name");
  adapt(recipe.scene, "win");
  adapt(recipe.scene, "label");
  adapt(recipe.scene.tool, "name");
  for (const o of recipe.scene.objectives) adapt(o, "title");
  const { scene } = recipe,
    sim = createWorld(scene),
    { s } = sim;

  const observe = s.kit.mode === "observe",
    touch =
      navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches;
  const quality = playxZh ? ["自动", "精细", "轻量"] : ["Auto", "High", "Low"];
  let renderer,
    scale = touch ? 0.8 : 1,
    mode = "title",
    tier = 0,
    sound = true,
    lastError = false,
    depth = 0;
  let last = 0,
    spent = 0,
    frames = [],
    cycle = [],
    news = 0,
    lastEvent = "",
    tries = 0,
    audio,
    locked = false,
    hadLock = false;
  let joystick = null,
    lookTouch = null,
    lx = 0,
    ly = 0,
    sx = 0,
    sy = 0,
    dx = 0,
    dy = 0,
    ax = 0,
    ay = 0;
  let aim = false,
    mouseFire = false,
    mouseAim = false,
    drag = null;
  const keys = new Set(),
    pressed = new Set(),
    touches = new Map();
  const keymap = {
    KeyW: "up",
    KeyA: "left",
    KeyS: "down",
    KeyD: "right",
    KeyE: "use",
    KeyF: "melee",
    KeyR: "reload",
    Space: "jump",
    KeyC: "crouch",
    ControlLeft: "crouch",
    ShiftLeft: "sprint",
    ArrowUp: "raise",
    ArrowDown: "lower",
    ArrowLeft: "turnLeft",
    ArrowRight: "turnRight",
    Enter: "fire",
  };
  document.title = recipe.title;
  main.style.setProperty("--ink", look.accent);
  main.style.setProperty(
    "--font",
    look.type === "book" ? "Georgia,serif" : "system-ui",
  );
  main.style.setProperty("--r", look.type === "book" ? "26px" : "3px");
  main.classList.toggle("touch", touch);
  const txt = (sel, text) => {
    const node = document.querySelector(sel);
    if (node.textContent !== text) node.textContent = text;
  };
  if (!playxZh) {
    canvas.setAttribute("aria-label", "First-person scene");
    $("pause").setAttribute("aria-label", "Pause");
    for (const [id, caption] of Object.entries({
      jump: "Jump",
      reload: "Reload",
      aim: "Aim",
      use: "Use",
    }))
      txt("[data-act=" + id + "]", caption);
    txt("#audio", "Sound · On");
    txt("#quality", "Quality · Auto");
    txt("#restart", "Restart");
  }
  const toolLabel =
    s.kit.name ||
    (observe ? textFor("观察镜", "Scope") : textFor("脉冲器", "Pulse caster"));
  document.querySelector("[data-act=fire]").textContent = observe
    ? textFor("记录", "Record")
    : textFor("发射", "Fire");
  document.querySelector("[data-act=reload]").hidden = observe;
  document.querySelector("[data-act=use]").hidden = !s.objectives.some(
    (o) => o.kind === "hold",
  );
  function size() {
    const dpr = Math.min(1.45, devicePixelRatio || 1);
    const resolution =
      Math.min(dpr, 1520 / Math.max(innerWidth, innerHeight)) * scale;
    canvas.width = Math.round(innerWidth * resolution);
    canvas.height = Math.round(innerHeight * resolution);
    overlay.width = innerWidth;
    overlay.height = innerHeight;
  }
  function configure() {
    scale = tier === 2 ? 0.66 : tier === 1 ? 1 : touch ? 0.8 : 1;
    size();
    if (renderer) renderer.dispose();
    depth = 0;
    renderer = display(
      canvas,
      overlay,
      recipe,
      look,
      sim,
      tier === 2 ? "low" : tier === 1 ? "high" : touch ? "low" : "normal",
    );
  }
  function notify(text, seconds = 2) {
    news = s.t + seconds;
    lastEvent = text;
  }
  function ownedLock() {
    return document.pointerLockElement === canvas;
  }
  function clear() {
    keys.clear();
    pressed.clear();
    touches.clear();
    drag = lookTouch = joystick = null;
    dx = dy = ax = ay = 0;
    mouseFire = mouseAim = aim = false;
    $("stick").removeAttribute("style");
    document.querySelector("#stick i").removeAttribute("style");
  }
  function screen(v) {
    mode = v;
    $("menu").dataset.state = v;
    clear();
    const play = v === "play";
    $("menu").hidden = play;
    $("hud").hidden = !play;
    $("controls").hidden = !play || !touch;
    if (!play && ownedLock()) document.exitPointerLock();
    $("restart").hidden = v !== "pause";
    const status = {
      title: recipe.title,
      pause: textFor("暂停", "Paused"),
      lost: textFor("再试一次", "Try again"),
      won: scene.win || textFor("任务完成", "Mission complete"),
    };
    const done = v === "lost" || v === "won";
    txt("h1", status[v] || "");
    txt(
      "#label",
      look.name +
        "   /   " +
        (scene.label || textFor("第一人称", "First person")),
    );
    const count = s.objectives.filter((o) => o.done).length;
    const metric = observe
      ? ""
      : textFor("　命中 ", "   Hit rate ") +
        (s.shots ? Math.round((s.hits / s.shots) * 100) : 0) +
        "%";
    txt(
      "#message",
      done
        ? !playxZh
          ? "Complete " +
            count +
            " / " +
            s.objectives.length +
            "   Time " +
            s.t.toFixed(1) +
            " s" +
            metric +
            "   Retries " +
            tries
          : "完成 " +
            count +
            " / " +
            s.objectives.length +
            "　用时 " +
            s.t.toFixed(1) +
            " 秒" +
            metric +
            "　重试 " +
            tries +
            " 次"
        : recipe.intro,
    );
    txt(
      "#play",
      v === "title"
        ? textFor("开始体验　→", "Play →")
        : v === "pause"
          ? textFor("继续", "Continue")
          : textFor("再玩一局", "Play again"),
    );
    txt(
      "#instructions",
      !playxZh
        ? touch
          ? "Move on the left · Drag on the right to look · Hold the action button"
          : "WASD move · Mouse or arrows look · Space jump · Shift sprint · C crouch · " +
            (observe
              ? "LMB record"
              : "LMB fire · RMB aim · R reload · F strike") +
            (s.objectives.some((o) => o.kind === "hold")
              ? " · E interact"
              : "") +
            " · P pause"
        : touch
          ? "左侧移动 · 右侧拖动转向 · 长按操作按钮"
          : "WASD 移动　鼠标或方向键转向　空格跳跃　Shift 冲刺　C 蹲伏　" +
            (observe ? "左键记录" : "左键发射　右键聚焦　R 装填　F 近击") +
            (s.objectives.some((o) => o.kind === "hold") ? "　E 交互" : "") +
            "　P 暂停",
    );
  }
  function start(restart = false) {
    if (lastError) return;
    if (mode !== "pause" || restart) {
      if (mode !== "title") tries++;
      sim.reset();
      news = 0;
      renderer.react({ type: "reset" });
    }
    if (sound && typeof AudioContext !== "undefined") {
      try {
        audio ??= new AudioContext();
        audio.resume().catch(() => {});
      } catch {}
    }
    screen("play");
    spent = 0;
    last = 0;
    if (!touch && canvas.requestPointerLock)
      try {
        canvas
          .requestPointerLock()
          ?.catch(() =>
            notify(
              textFor(
                "按住鼠标拖动转向，回车操作",
                "Drag to turn. Press Enter to act.",
              ),
            ),
          );
      } catch {}
  }
  function pause() {
    if (mode === "play") screen("pause");
  }
  $("play").onclick = () => start();
  $("restart").onclick = () => start(true);
  $("pause").onclick = pause;
  $("quality").onclick = () => {
    tier = (tier + 1) % 3;
    txt("#quality", textFor("画质 · ", "Quality · ") + quality[tier]);
    configure();
  };
  $("audio").onclick = () => {
    sound = !sound;
    txt(
      "#audio",
      textFor("音效 · ", "Sound · ") +
        (sound ? textFor("开", "On") : textFor("关", "Off")),
    );
  };
  function cue(type) {
    if (!sound || !audio || audio.state !== "running") return;
    const soundMap = {
      fire: [210, 51, 0.105],
      hit: [670, 290, 0.075],
      down: [180, 43, 0.21],
      complete: [490, 1090, 0.26],
      warning: [784, 620, 0.12],
      reload: [180, 90, 0.09],
      loaded: [420, 530, 0.06],
      hurt: [94, 49, 0.19],
      won: [380, 1010, 0.4],
      lost: [235, 49, 0.5],
      swing: [150, 42, 0.16],
      jump: [120, 270, 0.08],
      step: [82, 49, 0.052],
    };
    const profile = soundMap[type];
    if (!profile) return;
    const [from, to, duration] = profile;
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime;
    osc.type = type === "fire" ? "sawtooth" : "triangle";
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(
      type === "step" ? 0.026 : 0.072,
      t + 0.006,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }
  document.addEventListener("pointerlockchange", () => {
    locked = ownedLock();
    if (hadLock && !locked) pause();
    hadLock = locked;
  });
  window.addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener("resize", () => {
    size();
    depth = 0;
  });
  window.addEventListener("keydown", (e) => {
    if (mode !== "play") return;
    if (e.code === "Escape" || e.code === "KeyP") {
      pause();
      return;
    }
    const k = keymap[e.code];
    if (k) {
      e.preventDefault();
      keys.add(k);
      if (!e.repeat) pressed.add(k);
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(keymap[e.code]));
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  const buttons = [...document.querySelectorAll("[data-act]")];
  function begin(e) {
    if (mode !== "play") return;
    e.preventDefault();
    if (!locked) e.currentTarget.setPointerCapture(e.pointerId);
    if (e.currentTarget.dataset.act) {
      const a = e.currentTarget.dataset.act;
      if (a === "aim") aim = !aim;
      else {
        touches.set(e.pointerId, a);
        pressed.add(a);
      }
      if (a === "fire") {
        lookTouch = e.pointerId;
        lx = e.clientX;
        ly = e.clientY;
      }
    } else if (e.pointerType === "touch" || e.pointerType === "pen") {
      if (e.clientX < innerWidth * 0.46 && joystick === null) {
        joystick = e.pointerId;
        sx = e.clientX;
        sy = e.clientY;
        $("stick").style.left = sx + "px";
        $("stick").style.top = sy - 100 + "px";
      } else {
        lookTouch = e.pointerId;
        lx = e.clientX;
        ly = e.clientY;
      }
    } else {
      if (e.button === 0) {
        mouseFire = true;
        pressed.add("fire");
      }
      if (e.button === 2) mouseAim = true;
      if (!locked) drag = e.pointerId;
    }
  }
  for (const b of [canvas, ...buttons])
    b.addEventListener("pointerdown", begin);
  window.addEventListener("pointermove", (e) => {
    if (mode !== "play") return;
    if (joystick === e.pointerId) {
      ax = V.bound((e.clientX - sx) / 45, -1, 1);
      ay = V.bound((sy - e.clientY) / 45, -1, 1);
      document.querySelector("#stick i").style.transform =
        "translate(" + ax * 27 + "px," + -ay * 27 + "px)";
    } else if (lookTouch === e.pointerId) {
      dx += (e.clientX - lx) * 0.005;
      dy -= (e.clientY - ly) * 0.005;
      lx = e.clientX;
      ly = e.clientY;
    } else if (e.pointerType === "mouse" && (locked || drag === e.pointerId)) {
      dx += e.movementX * 0.0021;
      dy -= e.movementY * 0.0021;
    }
  });
  function release(e) {
    if (joystick === e.pointerId) {
      joystick = null;
      ax = ay = 0;
      $("stick").removeAttribute("style");
      document.querySelector("#stick i").removeAttribute("style");
    }
    if (lookTouch === e.pointerId) lookTouch = null;
    if (e.pointerType === "mouse") {
      mouseFire = mouseAim = false;
      drag = null;
    }
    touches.delete(e.pointerId);
    if (e.type === "pointercancel") pressed.clear();
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("pointercancel", clear);
  function sample() {
    const pad =
      typeof navigator.getGamepads === "function"
        ? [...navigator.getGamepads()].find((g) => g?.mapping === "standard")
        : null;
    const axis = (i) => (Math.abs(pad?.axes[i] || 0) > 0.16 ? pad.axes[i] : 0);
    const padBtn = (i) => pad?.buttons[i]?.pressed;
    const on = (k) =>
      Number(
        keys.has(k) ||
          pressed.has(k) ||
          Array.from(touches.values()).includes(k),
      );
    const sens = 1 - 0.46 * s.aim;
    const a = {
      forward: ay + on("up") - on("down") - axis(1),
      right: ax + on("right") - on("left") + axis(0),
      lookX:
        (dx + (on("turnRight") - on("turnLeft") + axis(2)) * STEP * 2.2) * sens,
      lookY: (dy + (on("raise") - on("lower") - axis(3)) * STEP * 1.7) * sens,
      jump: pressed.has("jump") || padBtn(0),
      melee: pressed.has("melee") || padBtn(11),
      crouch: on("crouch") || padBtn(1),
      use: on("use") || padBtn(3),
      sprint: on("sprint") || ay > 0.94 || padBtn(10),
      aim: aim || mouseAim || padBtn(6),
      fire: mouseFire || on("fire") || padBtn(7),
      reload: pressed.has("reload") || padBtn(2),
    };
    dx = dy = 0;
    pressed.clear();
    return a;
  }
  function hud() {
    const count = s.objectives.filter((o) => o.done).length;
    const task = s.focus || s.objectives.find((o) => sim.active(o));
    const text = task?.title || "";
    const suffix =
      task?.kind === "score"
        ? " " + s.score + "/" + task.count
        : task?.kind === "defend"
          ? " " + Math.round(task.progress * 100) + "%"
          : "";
    txt("#objective b", text + suffix);
    txt(
      "#objective .sub",
      textFor("目标  ", "Objective  ") +
        count +
        " / " +
        s.objectives.length +
        (s.timeLeft < Infinity ? "   ·   " + Math.ceil(s.timeLeft) + "s" : ""),
    );
    const deg = ((Math.round((s.yaw * 180) / Math.PI) % 360) + 360) % 360;
    txt(
      "#compass",
      (playxZh
        ? ["北", "东北", "东", "东南", "南", "西南", "西", "西北"]
        : ["N", "NE", "E", "SE", "S", "SW", "W", "NW"])[
        Math.round(deg / 45) % 8
      ] +
        "   " +
        deg +
        "°",
    );
    $("vitals").hidden = observe && !scene.initial?.length;
    txt("#vitals .sub", textFor("状态", "Health"));
    txt("#vitals b", String(Math.ceil(s.hp)));
    document.querySelector("#meter i").style.width =
      (s.hp / (scene.health ?? 100)) * 100 + "%";
    txt(
      "#tool b",
      observe
        ? count + " / " + s.objectives.length
        : s.ammo + " · " + s.reserve,
    );
    txt("#tool .sub", s.reload ? textFor("装填中", "Reloading") : toolLabel);
    const label =
      task?.kind === "scan"
        ? touch
          ? textFor("记录", "Record")
          : textFor("左键", "LMB")
        : touch
          ? textFor("交互", "Use")
          : "E";
    txt(
      "#prompt",
      s.focus
        ? textFor("按住 ", "Hold ") +
            label +
            "  ·  " +
            s.focus.title +
            "  " +
            Math.floor(100 * s.focus.progress) +
            "%"
        : "",
    );
    txt("#notice", s.t < news ? lastEvent : "");
  }
  function react() {
    for (const e of sim.drain()) {
      renderer.react(e);
      cue(e.type);
      if (e.type === "complete") notify("✓ " + e.title);
      if (e.type === "warning")
        notify(
          textFor("注意闪光，侧移躲避", "Watch for the flash. Dodge sideways."),
          0.85,
        );
    }
  }
  let metrics = {};
  function frame(t) {
    const dt = last ? V.bound((t - last) * 0.001, 0, 0.12) : 0;
    last = t;
    if (mode === "play") {
      spent += dt;
      const before = Math.floor(s.step / Math.PI);
      while (spent >= STEP) {
        sim.tick(sample());
        spent -= STEP;
      }
      if (s.ground && Math.floor(s.step / Math.PI) > before) cue("step");
      react();
      hud();
      if (s.status !== "playing") screen(s.status);
      if (dt > 0) {
        cycle.push(dt);
        frames.push(dt);
        if (frames.length > 600) frames.shift();
      }
      if (cycle.length >= 90) {
        const avg = cycle.reduce((a, b) => a + b, 0) / cycle.length;
        cycle = [];
        const target =
          avg > 0.032
            ? Math.max(0.6, scale - 0.12)
            : avg < 0.019
              ? Math.min(1, scale + 0.06)
              : scale;
        if (!tier && target !== scale) {
          scale = target;
          size();
        }
      }
    }
    if (mode === "play" || depth === 0) {
      metrics = renderer.draw(mode === "play" ? dt : 0);
      depth++;
    }
    requestAnimationFrame(frame);
  }
  try {
    configure();
    screen("title");
    window.playxStats = () => {
      const a = [...frames].sort((a, b) => a - b);
      return {
        mode,
        health: s.hp,
        position: [...s.p],
        yaw: s.yaw,
        shots: s.shots,
        score: s.score,
        ammo: s.ammo,
        objectives: s.objectives.map((o) => o.progress),
        time: s.t,
        calls: metrics.calls,
        triangles: metrics.triangles,
        resolution: [canvas.width, canvas.height],
        p99ms: a.length
          ? Math.round(a[Math.floor(a.length * 0.99)] * 1000)
          : null,
      };
    };
    requestAnimationFrame(frame);
  } catch (e) {
    lastError = true;
    txt("h1", textFor("无法启动", "Unable to start"));
    txt("#message", e.message);
    $("buttons").hidden = true;
    throw e;
  }
}
