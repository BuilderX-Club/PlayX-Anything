import { plate } from "./print";
import Phaser from "phaser";
const el = (id: string) => document.getElementById(id)!;
const keys = [[4], [0, 8], [1, 5, 6], [0, 2, 4, 7], [1, 2, 3, 6, 8]];
const flip = (i: number) =>
  [0, 1, 2, 3, 4, 5, 6, 7, 8].reduce(
    (m, j) =>
      m +
      (Math.abs((i % 3) - (j % 3)) +
        Math.abs(Math.floor(i / 3) - Math.floor(j / 3)) <=
      1
        ? 1 << j
        : 0),
    0,
  );
let stage = 0,
  ink = 0,
  history: number[] = [],
  hint = -1;
const target = () => keys[stage].reduce((m, i) => m ^ flip(i), 0);
class Press extends Phaser.Scene {
  mask = 0;
  fade = 0;
  paint = () => {};
  update(_t: number, dt: number) {
    if (this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt / 165);
      this.paint();
    }
  }
  create() {
    const tex = this.textures.createCanvas("plate", 720, 720)!;
    this.add.image(360, 360, "plate");
    const c = tex.getContext();
    const redraw = () => {
      const win = ink === target(),
        left = keys[stage].length - history.length;

      const pulse = () => {
        for (let i = 0; i < 9; i++)
          plate(
            c,
            i,
            !!((ink >> i) & 1),
            !!((target() >> i) & 1),
            hint === i,
            (this.mask >> i) & 1 ? this.fade : 0,
          );
        tex.refresh();
      };
      this.paint = pulse;
      pulse();
      el("top").innerHTML =
        "<span>0" +
        (stage + 1) +
        " / 05　" +
        ["归帆", "对岸", "季风", "暗礁", "独月"][stage] +
        "</span><span>余墨 " +
        left +
        " / " +
        keys[stage].length +
        "</span>";
      el("msg").textContent = win
        ? stage === 4
          ? "五幅海图已集齐！再试试不用提示通关。"
          : "套印成功，下一版多一滴墨。"
        : !left
          ? "余墨已尽，撤回一步再试。"
          : hint === -2
            ? "这条路线墨量不够，请先撤回。"
            : hint >= 0
              ? "试试橙框中的第 " + (hint + 1) + " 格。"
              : "已经对齐 " +
                Array.from(
                  { length: 9 },
                  (_, i) => 1 - (((target() ^ ink) >> i) & 1),
                ).filter(Boolean).length +
                " / 9 格　·　点按或按数字 1–9";
      el("next").textContent = win
        ? stage === 4
          ? "再玩一次"
          : "下一版"
        : "提示";
      (el("next") as HTMLButtonElement).disabled = !win && !left;
      (el("undo") as HTMLButtonElement).disabled = !history.length;
      el("state").textContent = [
        win ? "win" : left ? "play" : "dry",
        stage + 1,
        ink,
        left,
      ].join(" ");
    };
    let ctx: AudioContext | undefined,
      on = true;
    const knock = () => {
      if (!on || !window.AudioContext) return;
      ctx ??= new AudioContext();
      void ctx.resume();
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime;
      o.frequency.setValueAtTime(ink === target() ? 780 : 235, t);
      o.frequency.exponentialRampToValueAtTime(70, t + 0.11);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.connect(g);
      g.connect(ctx.destination);
      o.start();
      o.stop(t + 0.14);
    };
    el("sound").onclick = () => {
      on = !on;
      el("sound").textContent = on ? "音效 开" : "音效 关";
      knock();
    };
    const press = (i: number) => {
      if (ink === target() || history.length === keys[stage].length) return;
      this.fade = matchMedia("(prefers-reduced-motion:reduce)").matches ? 0 : 1;
      this.mask = flip(i);
      history.push(i);
      ink ^= flip(i);
      hint = -1;
      redraw();
      knock();
    };
    for (let i = 0; i < 9; i++) {
      let b = document.createElement("button");
      b.id = "b" + i;
      b.ariaLabel = "落印 " + (i + 1);
      b.onclick = () => press(i);
      el("grid").append(b);
    }
    const reset = () => {
      this.fade = 0;
      ink = 0;
      history = [];
      hint = -1;
      redraw();
    };
    el("reset").onclick = reset;
    el("undo").onclick = () => {
      this.fade = 0;
      const i = history.pop();
      if (i !== undefined) ink ^= flip(i);
      hint = -1;
      redraw();
    };
    el("next").onclick = () => {
      if (ink === target()) {
        stage = (stage + 1) % 5;
        reset();
      } else {
        hint =
          history.some((i) => !keys[stage].includes(i)) ||
          new Set(history).size !== history.length
            ? -2
            : (keys[stage].find((k) => !history.includes(k)) ?? -1);
        redraw();
      }
    };
    const input = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key)) press(Number(e.key) - 1);
      if (e.key === "z") el("undo").click();
      if (e.key === "r") reset();
    };
    window.addEventListener("keydown", input);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener("keydown", input);
      void ctx?.close();
    });
    redraw();
  }
}
new Phaser.Game({
  parent: "view",
  width: 720,
  height: 720,
  type: Phaser.AUTO,
  scene: Press,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  audio: { noAudio: true },
  input: { keyboard: false, mouse: false, touch: false },
  banner: false,
});
