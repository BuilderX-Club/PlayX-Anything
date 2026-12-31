import { Journey, flavors } from "./rules";
import { ui } from "./strings";
import { brew, pigments, skies } from "./glass";
import { plate, procedural } from "./hero";
import { island } from "./island";
import { Effects } from "../../../runtime/effects";

const get = (id: string) => document.getElementById(id)!;
const canvas = (id: string) => get(id) as HTMLCanvasElement;
const btn = (id: string) => get(id) as HTMLButtonElement;
const j = new Journey(),
  less = matchMedia("(prefers-reduced-motion: reduce)");
const field = get("world"),
  over = canvas("land"),
  actor = canvas("photo"),
  back = canvas("model");
const sounds = new Effects(),
  tea = get("tea");
const names = ["t0", "t1", "t2", "t3"] as const;
const labels = ["HIBISCUS", "BLUE PEA", "GINGER", "MINT"];
const controls = flavors.map((_, i) => {
  const b = document.createElement("button"),
    dot = document.createElement("i");
  dot.style.setProperty("--pigment", pigments[i]);
  get("marks").append(dot);
  b.id = "tone" + i;
  b.style.setProperty("--pigment", pigments[i]);
  b.innerHTML = "<b>0" + (i + 1) + "</b><span></span><i>✓</i>";
  b.insertBefore(brew(i), b.querySelector("span"));
  b.onclick = () => choose(i);
  get("flavors").append(b);
  return b;
});
let view: "auto" | "map" | "close" = "auto",
  zoom = 0,
  stay = 0,
  t = 0,
  ready = false,
  paused = false,
  last = 0,
  balance = 0;
let map: ReturnType<typeof island> | undefined;
let hero: ReturnType<typeof procedural> | undefined;
let lastText = "",
  lastHero = "",
  previousColor = -1;
function choose(i: number) {
  sounds.unlock();
  sounds.play("press");
  if (!ready) return;
  j.select(i);
  if (view === "close" && j.phase === "walk" && j.elapsed === 0) view = "auto";
  sync();
}
function sync() {
  const wide = zoom > 0.5;
  const state = j.status + (wide ? " map" : " close");
  const key = state + ui.lang;
  if (key === lastText) return;
  lastText = key;
  get("state").textContent = ready ? state : "loading";
  get("name").textContent = ui.t("title");
  document.title = ui.t("title") + " · Chroma Garden";
  get("visited").textContent = ui.t("tour");
  get("count").textContent = j.count + " / 4";
  get("copy").textContent =
    j.phase === "rest"
      ? ui.t(j.complete ? "all" : "intro")
      : ui.t(j.phase === "walk" ? "walking" : "painting", {
          tea: ui.t(names[j.target]),
        });
  get("note").textContent =
    j.pending !== null
      ? ui.t("choice", { tea: ui.t(names[j.pending]) })
      : wide
        ? ui.t("tip")
        : "";
  get("viewText").textContent = ui.t(wide ? "close" : "island");
  get("view").setAttribute("aria-pressed", String(wide));
  btn("sound").textContent = ui.t(
    btn("sound").getAttribute("aria-pressed") === "true"
      ? "soundOff"
      : "soundOn",
  );
  btn("restart").textContent = ui.t("reset");
  over.setAttribute("aria-label", ui.t("islandView"));
  controls.forEach((b, i) => {
    b.querySelector("span")!.textContent = ui.t(names[i]);
    b.setAttribute("aria-pressed", String(i === j.target));
    b.classList.toggle("visited", !!(j.visited & (1 << i)));
    get("marks").children[i].classList.toggle(
      "active",
      !!(j.visited & (1 << i)),
    );
  });
}
ui.bind(btn("lang"), () => {
  lastText = "";
  sync();
});
btn("view").onclick = () => {
  view = zoom > 0.5 ? "close" : "map";
  sounds.unlock();
  sounds.play("press");
};
btn("restart").onclick = () => {
  j.reset();
  view = "auto";
  stay = 0;
  zoom = 0;
  map?.reset();
  sync();
};
window.addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (/^Digit[1-4]$/.test(e.code)) choose(+e.code.slice(-1) - 1);
  if (e.code === "KeyR") btn("restart").click();
  if (e.code === "KeyM") btn("view").click();
  if (map && zoom > 0.5 && e.code.startsWith("Arrow")) {
    e.preventDefault();
    view = "map";
    map.drag(
      e.code === "ArrowRight" ? 32 : e.code === "ArrowLeft" ? -32 : 0,
      e.code === "ArrowUp" ? 22 : e.code === "ArrowDown" ? -22 : 0,
    );
  }
});
let drag: { id: number; x: number; y: number; distance: number } | null = null;
over.addEventListener("pointerdown", (e) => {
  if (drag || zoom < 0.5) return;
  over.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 };
  view = "map";
});
over.addEventListener("pointermove", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.distance += Math.hypot(dx, dy);
  map?.drag(dx, dy);
});
over.addEventListener("pointerup", (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (drag.distance < 9) {
    const r = over.getBoundingClientRect();
    const next = map!.pick(
      ((e.clientX - r.x) / r.width) * 2 - 1,
      1 - (2 * (e.clientY - r.y)) / r.height,
    );
    if (next >= 0) choose(next);
  }
  drag = null;
});
for (const event of ["pointercancel", "lostpointercapture"])
  over.addEventListener(event, () => {
    drag = null;
  });
document.addEventListener("visibilitychange", () => {
  paused = document.hidden;
  last = 0;
  sounds.suspend(paused);
  drag = null;
});
window.addEventListener("blur", () => {
  sounds.suspend(true);
  drag = null;
});
window.addEventListener("focus", () => sounds.suspend(document.hidden));

function step() {
  t += 1 / 60;
  if (stay > 0) stay--;
  const old = j.current;
  j.step();
  if (j.current !== old) {
    sounds.play("stamp");
    stay = 110;
  }
  const show =
    view === "map" ||
    (view === "auto" && (j.phase !== "rest" ? j.progress > 0.42 : stay > 0));
  const speed = less.matches ? 1 : 0.055;
  zoom = show ? Math.min(1, zoom + speed) : Math.max(0, zoom - speed);
}
function draw() {
  if (!ready || !hero) return;
  const scale = Math.min(
    2.2,
    Math.max(1.25, window.devicePixelRatio || 1),
    1820 / field.clientWidth,
  );
  const w = Math.round(field.clientWidth * scale),
    height = Math.round(field.clientHeight * scale);
  const alpha = zoom * zoom * (3 - 2 * zoom);
  const a = skies[j.current],
    b = skies[j.target],
    q = Math.min(1, j.progress * 1.55);
  const bg =
    a === b
      ? b
      : "#" +
        [1, 3, 5]
          .map((i) =>
            Math.round(
              parseInt(a.slice(i, i + 2), 16) * (1 - q) +
                parseInt(b.slice(i, i + 2), 16) * q,
            )
              .toString(16)
              .padStart(2, "0"),
          )
          .join("");
  document.body.style.setProperty("--bg", bg);
  if (alpha < 1) {
    const signature = [
      w,
      height,
      j.elapsed,
      j.current,
      j.target,
      less.matches,
    ].join("/");
    if (!window.plate || signature !== lastHero) {
      const label = hero(j, t, w, height, less.matches);
      lastHero = signature;
      const tone = label.next ? j.target : j.current;
      if (tone !== previousColor) {
        tea.innerHTML = labels[tone] + "<br>TEA<small>Chroma<br>Garden</small>";
        tea.style.color = tone === 2 ? "#56300a" : "#fff1da";
        previousColor = tone;
      }
      tea.style.left = 100 * label.x + "%";
      tea.style.top = 100 * label.y + "%";
      tea.style.width = 100 * label.width + "%";
      tea.style.visibility = label.visible ? "visible" : "hidden";
    }
  }
  for (const layer of [actor, back, tea])
    layer.style.opacity = String(1 - alpha);
  const title = document.querySelector("h1")!;
  const retreat =
    j.phase === "rest" || less.matches
      ? 0
      : Math.min(1, Math.max(0, (j.elapsed - 20) / 36)) *
        Math.min(1, (300 - j.elapsed) / 40);
  title.style.transform =
    "scale(" + (1 - 0.67 * Math.max(alpha, retreat)) + ")";
  over.style.opacity = String(alpha);
  over.style.pointerEvents = zoom > 0.5 ? "auto" : "none";
  over.style.transform = "scale(" + (0.72 + 0.28 * alpha) + ")";
  if (alpha > 0) {
    map ??= island(over);
    const k = Math.min(scale, 1240 / over.clientWidth);
    map.draw(
      j,
      less.matches ? 0 : t,
      Math.round(over.clientWidth * k),
      Math.round(over.clientHeight * k),
      less.matches,
    );
  }
  sync();
}
function frame(now: number) {
  if (!paused) {
    balance += last ? Math.min(100, Math.max(0, now - last)) : 0;
    while (balance >= 1000 / 60 - 0.000001) {
      step();
      balance -= 1000 / 60;
    }
    draw();
  }
  last = now;
  requestAnimationFrame(frame);
}
async function init() {
  hero = window.plate
    ? await plate(actor, window.plate)
    : procedural(actor, back);
  ready = true;
  document.body.dataset.loaded = "yes";
  lastText = "";
  draw();
  requestAnimationFrame(frame);
}
init().catch((error) => {
  get("state").textContent = "error";
  console.error(error);
});
