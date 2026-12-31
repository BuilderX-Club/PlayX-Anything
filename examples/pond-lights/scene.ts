import Phaser from "phaser";
import { Effects } from "playx/effects";
import { eventsCrossed, frameAt } from "playx/forge";
import { createLanguage } from "playx/language";
import { pondCopy } from "./messages";
import { Pond, levels, count, has, solvableFork, type Position } from "./rules";
import { water, pads, frog, xy } from "./paint";

const byId = (id: string) => document.getElementById(id)!;
const button = (id: string) => byId(id) as HTMLButtonElement;
const action = {
  duration_ms: [68, 110, 120, 82],
  loop: false,
  events_ms: [{ name: "touchdown", at_ms: 298 }],
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const ui = createLanguage("pond-lights", pondCopy);
const sfx = new Effects();
type Prompt =
  "locked" | "adjacent" | "undone" | "suggest" | "blocked" | "restored";
type Hop = { from: number; dest: Position; ms: number };
class Night extends Phaser.Scene {
  private basin = new Pond(0);
  private current = this.basin.start;
  private history: Position[] = [];
  private hops: Hop[] = [];
  private surface!: Phaser.Textures.CanvasTexture;
  private sceneArt!: Phaser.Textures.CanvasTexture;
  private hint = -1;
  private prompt?: Prompt;
  private rewound = 0;
  private t = 0;
  private face = 1;
  private ripple = 0;
  private wake = 0;
  private frozen = false;
  private cells: HTMLButtonElement[] = [];
  create() {
    this.sceneArt = this.textures.createCanvas("water", 600, 600)!;
    this.surface = this.textures.createCanvas("pads", 600, 600)!;
    this.add.image(0, 0, "water").setOrigin(0);
    this.add.image(0, 0, "pads").setOrigin(0);
    const controller = new AbortController(),
      opts = { signal: controller.signal };
    this.cells = Array.from({ length: 16 }, (_, i) => {
      const el = document.createElement("button");
      el.id = "pad" + i;
      el.addEventListener("click", () => this.choose(i), opts);
      return el;
    });
    byId("squares").replaceChildren(...this.cells);
    const unbind = ui.bind(button("lang"), () => {
      document.title = ui.t("title") + " · PlayX";
      byId("name").textContent = ui.t("title");
      byId("squares").setAttribute("aria-label", ui.t("board"));
      for (const key of ["undo", "again", "hint", "fork"] as const)
        button(key).textContent = ui.t(key);
      button("sound").textContent = ui.t(
        button("sound").getAttribute("aria-pressed") === "true"
          ? "muted"
          : "sound",
      );
      this.sync(this.prompt);
    });
    button("fork").addEventListener("click", () => this.backToFork(), opts);
    button("undo").addEventListener("click", () => this.undo(), opts);
    button("hint").addEventListener("click", () => this.suggest(), opts);
    button("again").addEventListener(
      "click",
      () => this.begin(this.basin.index),
      opts,
    );
    button("next").addEventListener("click", () => this.next(), opts);
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
        const step: Record<string, number> = {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowUp: -4,
          ArrowDown: 4,
        };
        if (Object.prototype.hasOwnProperty.call(step, e.code)) {
          e.preventDefault();
          this.choose(this.current.at + step[e.code]);
        } else if (e.code === "KeyR") this.begin(this.basin.index);
        else if (e.code === "KeyZ") this.undo();
        else if (e.code === "KeyH") this.suggest();
        else if (e.code === "Enter" && !(e.target instanceof HTMLButtonElement))
          this.next();
      },
      opts,
    );
    const pause = () => {
      this.frozen = true;
      sfx.suspend(true);
    };
    const resume = () => {
      this.frozen = document.hidden;
      sfx.suspend(this.frozen);
    };
    document.addEventListener("visibilitychange", resume, opts);
    window.addEventListener("blur", pause, opts);
    window.addEventListener("focus", resume, opts);
    this.events.once("shutdown", () => {
      unbind();
      controller.abort();
      this.textures.remove("water");
      this.textures.remove("pads");
    });
    this.begin(0);
  }
  private begin(i: number) {
    this.basin = new Pond(i);
    this.current = this.basin.start;
    this.hops = [];
    this.history = [];
    this.ripple = this.t = 0;
    this.hint = -1;
    this.face = 1;
    water(this.sceneArt.getContext(), i);
    this.sceneArt.refresh();
    this.sync();
  }
  private next() {
    if (!this.hops.length && this.basin.status(this.current) === "won")
      this.begin((this.basin.index + 1) % levels.length);
  }
  private choose(i: number) {
    if (this.hops.length || this.basin.status(this.current) === "won") return;
    const path = this.basin.move(this.current, i);
    if (!path) {
      this.sync(
        this.basin.board[i] === "X" &&
          count(this.current.lights) < this.basin.target
          ? "locked"
          : "adjacent",
      );
      return;
    }
    sfx.unlock();
    sfx.play("jump");
    this.frozen = false;
    this.hint = -1;
    this.history.push(this.current);
    let from = this.current.at;
    this.hops = path.map((dest) => {
      const hop = { from, dest, ms: 0 };
      from = dest.at;
      return hop;
    });
    this.sync();
  }
  private undo() {
    const prev = this.history.pop();
    if (!prev) return;
    this.hops = [];
    this.hint = -1;
    this.current = prev;
    this.ripple = 0;
    this.sync("undone");
  }
  private suggest() {
    if (this.hops.length) return;
    const path = this.basin.solve(this.current);
    this.hint = path?.[0] ?? -1;
    this.sync(path ? "suggest" : "blocked");
  }
  private backToFork() {
    if (this.hops.length || this.basin.status(this.current) !== "stuck") return;
    const index = solvableFork(this.basin, this.history);
    if (index < 0) return;
    this.rewound = this.history.length - index;
    this.current = this.history[index];
    this.history.length = index;
    this.ripple = 0;
    this.hint = -1;
    this.sync("restored");
  }
  private sync(msg?: Prompt) {
    this.prompt = msg;
    const b = this.basin,
      p = this.current,
      n = count(p.lights),
      busy = this.hops.length > 0;
    const state = busy ? "hop" : b.status(p),
      win = state === "won",
      last = b.index === levels.length - 1;
    const level = levels[b.index];
    const copy = ui.lang === "zh" ? level : level.en;
    byId("stage").textContent = ui.t("stage", {
      i: b.index + 1,
      n: levels.length,
      name: copy.name,
    });
    byId("lamps").replaceChildren(
      ...Array.from({ length: b.target }, (_, i) => {
        const el = document.createElement("i");
        if (i < n) el.className = "on";
        return el;
      }),
    );
    byId("lamps").setAttribute(
      "aria-label",
      ui.t("lights", { n, total: b.target }),
    );
    byId("msg").dataset.win = String(win);
    byId("msg").textContent = win
      ? last
        ? ui.t("finished")
        : ui.t("won", { n: this.history.length })
      : state === "stuck"
        ? ui.t("stuck")
        : msg
          ? ui.t(msg, { n: this.rewound })
          : n === b.target
            ? ui.t("complete")
            : p.bridge
              ? ui.t("bridge")
              : copy.rule;
    button("undo").disabled = !this.history.length;
    button("next").hidden = !win;
    button("fork").hidden =
      state !== "stuck" || solvableFork(b, this.history) < 0;
    button("hint").hidden = win || state === "stuck";
    button("hint").disabled = busy;
    button("next").textContent = ui.t(last ? "restart" : "next");
    const names: Record<string, keyof typeof pondCopy.zh> = {
      "*": "firefly",
      X: "lotus",
      B: "drop",
      b: "submerged",
      ">": "right",
      v: "down",
      "^": "up",
      "<": "left",
      "#": "water",
    };
    this.cells.forEach((el, i) => {
      const target = b.move(p, i);
      el.disabled = !target || busy || win;
      const cell = b.board[i];
      const what = has(p.sunk, i)
        ? "water"
        : (cell === "b" && p.bridge) ||
            (cell === "*" && has(p.lights, i)) ||
            (cell === "B" && p.bridge)
          ? "pad"
          : (names[cell] ?? "pad");
      el.setAttribute(
        "aria-label",
        ui.t("square", {
          row: 1 + Math.floor(i / 4),
          col: 1 + (i % 4),
          what: ui.t(what),
        }),
      );
    });
    byId("state").textContent = [
      b.index + 1,
      state,
      p.at,
      n,
      this.history.length,
      p.bridge ? "lit" : "dark",
      "hint=" + this.hint,
    ].join(" ");
  }
  update(_now: number, dt: number) {
    if (this.frozen) return;
    const ms = Math.min(70, dt);
    this.t += ms / 1000;
    this.ripple = Math.max(0, this.ripple - ms);
    const c = this.surface.getContext(),
      b = this.basin,
      hop = this.hops[0];
    if (hop) {
      const before = hop.ms;
      hop.ms += ms * (reduced.matches ? 1.45 : 1);
      for (const hit of eventsCrossed(action, before, hop.ms))
        if (hit.name === "touchdown") {
          const old = this.current;
          this.current = hop.dest;
          this.ripple = 480;
          this.wake = hop.from;
          if (
            old.lights !== this.current.lights ||
            old.bridge !== this.current.bridge
          )
            sfx.play("stamp");
          else sfx.play("press");
        }
      if (hop.ms >= 380) {
        this.hops.shift();
        this.sync();
      }
    }
    const time = reduced.matches ? 0 : this.t;
    c.clearRect(0, 0, 600, 600);
    pads(c, b, this.current, time, this.hint);
    let [x, y]: number[] = Array.from(xy(this.current.at));
    let height = 0,
      stretch = 0;
    if (hop) {
      const [ax, ay] = xy(hop.from),
        [bx, by] = xy(hop.dest.at);
      const u = Phaser.Math.Clamp((hop.ms - 68) / 230, 0, 1);
      if (ax !== bx) this.face = bx > ax ? 1 : -1;
      x = ax + (bx - ax) * u;
      y = ay + (by - ay) * u;
      if (!reduced.matches) {
        height = 66 * Math.sin(Math.PI * u);
        stretch = [-0.85, 0.85, 0.35, -0.65][
          frameAt(action.duration_ms, hop.ms, "oneshot").frame
        ];
      }
    }
    if (this.ripple && !reduced.matches) {
      const [a, z] = xy(this.wake);
      c.strokeStyle = "rgba(184,255,230," + this.ripple / 800 + ")";
      c.beginPath();
      c.ellipse(
        a,
        z,
        68 - this.ripple / 14,
        47 - this.ripple / 20,
        0,
        0,
        2 * Math.PI,
      );
      c.lineWidth = 2;
      c.stroke();
    }
    frog(
      c,
      x,
      y,
      height,
      stretch,
      time,
      this.face,
      b.board[this.current.at] === "X",
    );
    this.surface.refresh();
    sfx.sample();
  }
}
export function launch() {
  new Phaser.Game({
    parent: "view",
    width: 600,
    height: 600,
    scene: Night,
    type: Phaser.AUTO,
    backgroundColor: "#0b3941",
    banner: false,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    fps: { smoothStep: false },
  });
}
