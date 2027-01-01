import { createLanguage } from "playx/language";
import { Soundscape } from "playx/soundscape";
import { Clock, WalkInput, clamp } from "playx/walk";
import { Night } from "./dunes";
import { createView } from "./view";

const ui = createLanguage("moonbloom", {
  zh: {
    title: "月下开花",
    keys: "WASD 走动，Shift 快走，拖动环视。走到石拱下，碰一碰种子石",
    touch: "左手拖动走路，右手拖动环视。走到石拱下，碰一碰种子石",
    near: "点一下种子石，或按空格",
    nearTouch: "点一下种子石",
    far: "太远了，再走近一点",
    opening: "花从你脚下开过去",
    bloom: "到处走走。按 R 回到夜里",
    bloomTouch: "到处走走",
    again: "重来",
    sound: "声音",
    fail: "请用支持 WebGL 2 的浏览器打开",
  },
  en: {
    title: "Moonbloom",
    keys: "WASD to walk, Shift to hurry, drag to look. Touch the seed stone under the arch",
    touch:
      "Drag left to walk, right to look. Touch the seed stone under the arch",
    near: "Tap the seed stone, or press Space",
    nearTouch: "Tap the seed stone",
    far: "Too far. Walk closer",
    opening: "The flowers run out from your hand",
    bloom: "Wander. Press R for the night again",
    bloomTouch: "Wander as long as you like",
    again: "Again",
    sound: "Sound",
    fail: "Open this in a browser with WebGL 2",
  },
});
const el = (id: string) => document.getElementById(id)!;
const canvas = el("scene") as HTMLCanvasElement;
const coarse = matchMedia("(pointer: coarse)");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const night = new Night();
const clock = new Clock();
const sound = new Soundscape(
  {
    step: [{ wave: "noise", hz: 900, end: 380, ms: 110, gain: 0.05 }],
    far: [{ hz: 210, end: 150, ms: 160, gain: 0.07 }],
    bloom: [
      { hz: 196, end: 392, ms: 1500, gain: 0.1 },
      { hz: 294, end: 587, ms: 2100, gain: 0.07, delay: 180 },
      { hz: 440, end: 880, ms: 2900, gain: 0.045, delay: 420 },
      { wave: "noise", hz: 300, end: 3200, ms: 3600, gain: 0.05 },
    ],
  },
  0.035,
);

function touch() {
  if (night.touch()) sound.play("bloom");
  else if (night.phase === "far") sound.play("far");
  show();
}
function reset() {
  night.reset();
  sound.hush();
  show();
}
// Short text for offline.json and screen readers.
let shown = "";
function show() {
  const { phase } = night;
  const spot = night.close ? "stone" : night.walked < 1 ? "camp" : "dunes";
  const text = `${phase} ${spot}`;
  const key = [text, ui.lang, sound.muted, coarse.matches].join();
  if (key === shown) return;
  shown = key;
  el("state").textContent = text;
  document.title = el("name").textContent = ui.t("title");
  el("again").textContent = ui.t("again");
  el("again").hidden = phase !== "bloom" && phase !== "opening";
  el("sound").textContent = ui.t("sound");
  el("sound").setAttribute("aria-pressed", String(!sound.muted));
  const finger = coarse.matches;
  el("tip").textContent = ui.t(
    phase === "bloom"
      ? finger
        ? "bloomTouch"
        : "bloom"
      : phase !== "night"
        ? phase
        : night.close
          ? finger
            ? "nearTouch"
            : "near"
          : finger
            ? "touch"
            : "keys",
  );
}

function begin() {
  const view = createView(canvas, night);
  const input = new WalkInput(
    canvas,
    {
      press: () => sound.unlock(),
      lift: () => sound.unlock(),
      // The hand holds the scene: drag it right and the view turns left.
      look(dx, dy) {
        const turn = 2.2 / Math.min(innerWidth, innerHeight);
        night.yaw -= dx * turn;
        night.pitch = clamp(night.pitch + dy * turn, -0.9, 1.1);
      },
      tap(x, y) {
        // Within reach any tap will do.
        if (view.onStone(x, y) || (night.close && night.phase === "night"))
          touch();
        else night.target = view.pick(x, y);
      },
      key(code) {
        sound.unlock();
        if (code === "Space" || code === "KeyE") touch();
        if (code === "KeyR") reset();
      },
      pause(paused) {
        night.target = undefined;
        clock.pause();
        sound.suspend(paused);
      },
    },
    el("stick"),
  );
  el("again").onclick = reset;
  el("sound").onclick = () => {
    sound.mute(!sound.muted);
    sound.unlock();
    show();
  };
  ui.bind(el("lang"), show);
  let foot = 0;
  requestAnimationFrame(function frame(now) {
    clock.run(now, () => {
      night.step(input.aside, input.ahead, input.run);
      const next = Math.floor(night.walked / 0.77);
      if (next > foot) sound.play("step", next % 2 ? -0.2 : 0.2);
      foot = next;
    });
    show();
    view.render(clock.time, calm.matches);
    requestAnimationFrame(frame);
  });
}
try {
  begin();
} catch (error) {
  console.error(error);
  el("tip").textContent = ui.t("fail");
}
