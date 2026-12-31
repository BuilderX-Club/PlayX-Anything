import { Route } from "./route";
import { courier, district } from "./paint";
import { show, bindLanguage } from "./ui";
import { cloudLanguage } from "./messages";
import { Effects, TrackingShot, singleHand } from "./feel";
const ui = cloudLanguage();
const sound = new Effects();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const el = document.createElement("canvas");
el.width = 720;
el.height = 405;
document.getElementById("view")!.append(el);
function art(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext("2d")!;
}
const ctx = el.getContext("2d")!,
  bg = art(950, 405),
  person = art(110, 94);
let r: Route;
function start(n: 1 | 2) {
  r = new Route(n);
  district(bg, r);
  show(r, ui);
}
function down() {
  const go = r.press();
  if (go) start(go);
}
start(1);
bindLanguage(ui, () => r);
const shot = new TrackingShot(sound);
singleHand(
  el,
  sound,
  down,
  () => r.release(),
  () => r.cancel(),
  () => start(1),
);
let last = 0;
function draw(now: number) {
  r.advance(last ? now - last : 0);
  const { left, dy, zoom } = shot.update(r, now - last, reduced.matches);
  last = now;
  ctx.save();
  ctx.translate(360, 202.5);
  ctx.scale(zoom, zoom);
  ctx.translate(-360, -202.5 - dy);
  ctx.drawImage(bg.canvas, -left, 0);
  courier(person, r);
  ctx.drawImage(person.canvas, r.x - left - 58, r.y - 80);
  ctx.restore();
  show(r, ui);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
