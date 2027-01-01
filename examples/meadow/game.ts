import { createLanguage } from "playx/language";
import { Soundscape } from "playx/soundscape";
import { Clock, WalkInput } from "playx/walk";
import { Journey, type Event } from "./rules";
import { createView } from "./view";

const ui = createLanguage("meadow", {
  zh: {
    title: "风起草生",
    keys: "WASD 走动，拖动环视。去碰那颗发光的种子",
    touch: "左手拖动走路，右手拖动环视。去碰那颗发光的种子",
    near: "按空格，碰一碰它",
    nearTouch: "点一下种子",
    goal: "去最高的石崖顶上看看。怎么上去，你来定",
    wall: "顶着石头往前，就能爬上去。留意力气",
    sail: "在空中再按一次，撑开叶子滑翔",
    rings: "从花环里穿过去，别停",
    miss: "花环散了，回到山坡上再来",
    under: "风铃就在下面，收起叶子落下去",
    wait: "这口风铃只应从花环里飞来的人。花环从山坡顶上开始",
    chime: "风铃响了，力气更足了",
    rise: "三口风铃都响了。瀑布前的风往上吹",
    tired: "没力气了，歇一会儿",
    splash: "水太深，从空中过去",
    summit: "到顶了。撑开叶子，随便飞",
    seed: "碰",
    jump: "跳",
    open: "滑翔",
    close: "收起",
    drop: "松手",
    again: "重来",
    sound: "声音",
    fail: "请用支持 WebGL 2 的浏览器打开",
  },
  en: {
    title: "Greenwake",
    keys: "WASD to walk, drag to look. Go and touch the glowing seed",
    touch: "Drag left to walk, right to look. Go and touch the glowing seed",
    near: "Press Space to touch it",
    nearTouch: "Tap the seed",
    goal: "See the view from the highest rock. How you get up is up to you",
    wall: "Keep pushing against a stone to climb it. Mind your breath",
    sail: "Press again in the air to glide on a leaf",
    rings: "Fly on through the rings",
    miss: "The rings are gone. Start again from the hill",
    under: "The chime is right below. Fold the leaf and drop",
    wait: "This one answers those who fly in through the rings. They start on the hill",
    chime: "The chime sounds. You have more breath",
    rise: "All three chimes sound. The wind rises by the waterfall",
    tired: "Out of breath. Rest a moment",
    splash: "Too deep. Cross it in the air",
    summit: "The top. Open the leaf and fly where you like",
    seed: "Touch",
    jump: "Jump",
    open: "Glide",
    close: "Fold",
    drop: "Let go",
    again: "Again",
    sound: "Sound",
    fail: "Open this in a browser with WebGL 2",
  },
});
type Line = Parameters<typeof ui.t>[0];
const el = (id: string) => document.getElementById(id)!;
const canvas = el("scene") as HTMLCanvasElement;
const coarse = matchMedia("(pointer: coarse)");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const trip = new Journey();
const clock = new Clock();
const bell = (hz: number, gain: number, delay = 0) => [
  { hz, end: hz, ms: 2600, gain, delay },
  { hz: hz * 2.76, end: hz * 2.76, ms: 1100, gain: gain * 0.35, delay },
];
const sound = new Soundscape(
  {
    step: [{ wave: "noise", hz: 1500, end: 500, ms: 90, gain: 0.035 }],
    hands: [{ wave: "noise", hz: 700, end: 300, ms: 110, gain: 0.05 }],
    turn: [
      { hz: 196, end: 392, ms: 1500, gain: 0.1 },
      { hz: 294, end: 587, ms: 2100, gain: 0.07, delay: 180 },
      { hz: 440, end: 880, ms: 2900, gain: 0.045, delay: 420 },
      { wave: "noise", hz: 300, end: 3200, ms: 3600, gain: 0.05 },
    ],
    jump: [{ wave: "noise", hz: 500, end: 1400, ms: 130, gain: 0.04 }],
    open: [{ wave: "noise", hz: 400, end: 1800, ms: 320, gain: 0.07 }],
    close: [{ wave: "noise", hz: 1400, end: 400, ms: 200, gain: 0.05 }],
    land: [{ wave: "noise", hz: 420, end: 160, ms: 150, gain: 0.09 }],
    splash: [{ wave: "noise", hz: 2200, end: 300, ms: 600, gain: 0.12 }],
    tired: [{ hz: 240, end: 150, ms: 420, gain: 0.06 }],
    miss: [{ hz: 420, end: 210, ms: 380, gain: 0.05 }],
    wait: bell(330, 0.03),
    ring1: bell(523, 0.06),
    ring2: bell(587, 0.06),
    ring3: bell(659, 0.06),
    ring4: bell(784, 0.06),
    ring5: bell(880, 0.07),
    chime1: [...bell(659, 0.09), ...bell(988, 0.05, 160)],
    chime2: [...bell(784, 0.09), ...bell(1175, 0.05, 160)],
    chime3: [...bell(880, 0.09), ...bell(1319, 0.05, 160)],
    rise: [
      { wave: "noise", hz: 200, end: 2400, ms: 3000, gain: 0.09 },
      ...bell(523, 0.07, 500),
      ...bell(659, 0.07, 700),
      ...bell(784, 0.07, 900),
    ],
    summit: [
      ...bell(523, 0.08),
      ...bell(659, 0.08, 220),
      ...bell(784, 0.08, 440),
      ...bell(1047, 0.09, 700),
    ],
  },
  0.03,
);

// One line of help at a time. Each is said when it first matters.
let line: Line | "" = "",
  left = 0;
const told = new Set<Line>();
function say(what: Line, seconds = 5, once = false) {
  if (once && told.has(what)) return;
  told.add(what);
  line = what;
  left = seconds;
}
const words: Partial<Record<Event, () => void>> = {
  grab: () => say("wall", 5, true),
  chime: () => say("chime"),
  ring: () => (trip.ring === 5 ? say("under", 4) : say("rings", 4, true)),
  wait: () => say("wait", 6),
  miss: () => say("miss"),
  rise: () => say("rise", 9),
  tired: () => say("tired", 4),
  splash: () => say("splash", 4),
  summit: () => say("summit", 9),
};
function hear() {
  for (const e of trip.events) {
    words[e]?.();
    if (e === "ring") sound.play(`ring${trip.ring as 1 | 2 | 3 | 4 | 5}`);
    else if (e === "chime")
      sound.play(`chime${trip.rung.filter(Boolean).length as 1 | 2 | 3}`);
    else if (e === "grab") sound.play("hands");
    else sound.play(e);
  }
}
function act() {
  sound.unlock();
  const before = trip.events.length;
  trip.act();
  const fresh = trip.events.slice(before);
  for (const e of fresh) sound.play(e as "turn");
  if (fresh.includes("turn")) line = "";
  if (fresh.includes("jump") && trip.wave.time > 5) say("sail", 4, true);
  show();
}
function reset() {
  trip.reset();
  sound.hush();
  told.clear();
  line = "";
  show();
}

let shown = "";
function show() {
  const { phase, offer } = trip;
  const rung = trip.rung.map(Number).join("");
  // Short text for offline.json and screen readers.
  const text = `${phase} ${trip.mode} ${rung}`;
  const touch = coarse.matches;
  const help: Line | "" =
    phase === "gray"
      ? trip.close
        ? touch
          ? "nearTouch"
          : "near"
        : touch
          ? "touch"
          : "keys"
      : line;
  const key = [text, offer, help, ui.lang, sound.muted, touch].join();
  if (key === shown) return;
  shown = key;
  el("state").textContent = text;
  document.title = el("name").textContent = ui.t("title");
  el("again").textContent = ui.t("again");
  el("again").hidden = phase === "gray";
  el("sound").textContent = ui.t("sound");
  el("sound").setAttribute("aria-pressed", String(!sound.muted));
  el("act").textContent = ui.t(offer);
  el("act").hidden = phase === "gray" && offer !== "seed";
  el("chimes").hidden = phase === "gray" || phase === "turning";
  [...el("chimes").children].forEach((c, i) =>
    c.classList.toggle("on", trip.rung[i]),
  );
  el("tip").textContent = help && ui.t(help);
  el("tip").hidden = !help;
}

async function begin() {
  const view = await createView(canvas, trip);
  const input = new WalkInput(
    canvas,
    {
      press: () => sound.unlock(),
      lift: () => sound.unlock(),
      // The hand holds the scene: drag it right and the view turns left.
      look(dx, dy) {
        const turn = 2.4 / Math.min(innerWidth, innerHeight);
        trip.look(-dx * turn, dy * turn);
      },
      tap(x, y) {
        if (trip.offer === "seed" || (view.onSeed(x, y) && trip.close)) act();
        else if (trip.mode === "foot") trip.target = view.pick(x, y);
      },
      key(code) {
        sound.unlock();
        if (code === "Space" || code === "KeyE") act();
        if (code === "KeyR") reset();
      },
      pause(paused) {
        trip.target = undefined;
        clock.pause();
        sound.suspend(paused);
      },
    },
    el("stick"),
  );
  // Pressed, not clicked: a jump must not wait for the finger to lift.
  el("act").onpointerdown = (e) => {
    e.preventDefault();
    act();
  };
  el("again").onclick = reset;
  el("sound").onclick = () => {
    sound.mute(!sound.muted);
    sound.unlock();
    show();
  };
  ui.bind(el("lang"), show);
  const breath = el("breath");
  let foot = 0;
  requestAnimationFrame(function frame(now) {
    clock.run(now, () => {
      const was = trip.phase;
      trip.step(input.aside, input.ahead, input.run);
      view.step();
      hear();
      if (was === "turning" && trip.phase === "world") say("goal", 9);
      if (left > 0 && (left -= 1 / 60) <= 0) line = "";
      const next = Math.floor(
        trip.walked / (trip.mode === "climb" ? 0.7 : 1.25),
      );
      if (next > foot)
        sound.play(
          trip.mode === "climb" ? "hands" : "step",
          next % 2 ? -0.2 : 0.2,
        );
      foot = next;
    });
    show();
    view.render(clock.time, calm.matches);
    const full = trip.breath >= trip.most;
    breath.hidden = full;
    if (!full) {
      const at = view.beside();
      breath.style.translate = `${at.x + 34}px ${at.y - 14}px`;
      breath.style.setProperty("--left", String(trip.breath / trip.most));
      breath.classList.toggle("low", trip.tired || trip.breath < 25);
    }
    requestAnimationFrame(frame);
  });
}
begin().catch((error) => {
  console.error(error);
  el("tip").textContent = ui.t("fail");
  el("tip").hidden = false;
});
