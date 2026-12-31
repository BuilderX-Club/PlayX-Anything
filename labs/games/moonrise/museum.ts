import type Phaser from "phaser";
import scout from "./assets/pivots/frames";
import { PerformanceClip, impulse, pose as placePose } from "playx/stagecraft";
import { Soundscape } from "playx/soundscape";
import { Room, echo, type State } from "./rules";
export const W = 1280,
  H = 1006,
  SX = 139,
  SY = 117,
  X = 223,
  Y = 369;
const x = (p: number) => X + (p % 7) * SX,
  y = (p: number) => Y + Math.floor(p / 7) * SY;
const aqua = 0x51ffea,
  gold = 0xffd582;
const noise = (
  hz: number,
  end: number,
  ms: number,
  gain: number,
  delay = 0,
) => ({ wave: "noise" as const, hz, end, ms, gain, delay });
const ping = (
  hz: number,
  end: number,
  ms: number,
  gain: number,
  delay = 0,
) => ({ hz, end, ms, gain, delay });
export const fx = new Soundscape(
  {
    press: [noise(940, 150, 115, 0.31), ping(177, 64, 110, 0.24)],
    jump: [
      noise(160, 5500, 490, 0.43),
      ping(1250, 115, 390, 0.13),
      noise(5800, 320, 340, 0.47, 168),
    ],
    stamp: [ping(1870, 1710, 520, 0.16), noise(4300, 850, 190, 0.24)],
    miss: [noise(135, 480, 190, 0.51), ping(165, 72, 190, 0.27)],
    gate: [
      noise(320, 2700, 215, 0.37),
      noise(2200, 470, 179, 0.34, 115),
      ping(702, 560, 320, 0.09, 122),
    ],
    tick: [noise(2200, 1700, 78, 0.095)],
    drop: [noise(1650, 780, 340, 0.12), ping(570, 880, 180, 0.047)],
    win: [
      noise(350, 4600, 590, 0.36),
      ping(1630, 1645, 950, 0.19),
      ping(3230, 3250, 820, 0.07, 54),
    ],
  },
  0.045,
);
const walk = () =>
  new PerformanceClip([2, 1, 3, 0], {
    duration_ms: [28, 55, 64, 36],
    loop: false,
    events_ms: [{ name: "step", at_ms: 142 }],
  });
type Sprite = Phaser.GameObjects.Image;
export class Museum {
  private bg: Sprite;
  private thief: Phaser.GameObjects.Sprite;
  private twin: Phaser.GameObjects.Sprite;
  private pad: Sprite[] = [];
  private bars: Sprite[] = [];
  private marked: Sprite[] = [];
  private shadow: Sprite[];
  private guide: Sprite;
  private cursor: Sprite;
  private coin: Sprite;
  private jewel: Sprite;
  private timer: Sprite;
  private route: Phaser.GameObjects.Graphics;
  private next: Sprite;
  private layer: Phaser.GameObjects.Container;
  private seen?: State;
  private current?: Room;
  private clip = walk();
  private elapsed = 0;
  private clock = 0;
  private air = 0;
  private event = 0;
  private theme = 0;
  private tile(i: number, name: string, w = 135, h = 117) {
    return this.scene.add.image(x(i), y(i), name).setDisplaySize(w, h);
  }
  constructor(private scene: Phaser.Scene) {
    this.bg = scene.add.image(W / 2, H / 2, "hall").setDisplaySize(W, H);
    this.layer = scene.add.container(0, 0);
    this.route = scene.add.graphics();
    this.coin = this.scene.add.image(0, 0, "items", 1).setDisplaySize(67, 71);
    this.jewel = this.scene.add
      .image(0, 0, "items", 0)
      .setDisplaySize(117, 121);
    this.next = this.tile(0, "halo", 111, 93).setTint(aqua);
    this.guide = this.tile(0, "target");
    this.shadow = [0, 1].map(() =>
      this.tile(0, "halo", 123, 42).setTint(0x000000),
    );
    this.twin = scene.add
      .sprite(0, 0, "thief", 0)
      .setOrigin(0.5, 1)
      .setTint(0x69fff7)
      .setAlpha(0.84);
    this.timer = this.tile(0, "clock", 31, 29);
    this.thief = scene.add.sprite(0, 0, "thief", 0).setOrigin(0.5, 1);
    this.cursor = this.tile(0, "cursor", 96, 82).setFlipY(true);
  }
  private build(r: Room) {
    this.layer.removeAll(true);
    this.bars = [];
    this.marked = [];
    this.pad = [];
    const index = (this.theme = Math.floor(r.n / 2)),
      tone = ["blue", "jade", "dusk"][index];
    this.bg.setTexture(["hall", "deep", "dawn"][index]).setDisplaySize(W, H);
    fx.ambience([0.041, 0.074, 0.054][index]);
    const scene = this.scene;
    const frame = scene.add.graphics();
    for (const [n, k] of [
      0x081423, 0x98613b, 0xffdf92, 0x322538, 0xc69058,
    ].entries()) {
      frame
        .fillStyle(k, 1)
        .fillRoundedRect(
          131 + n * 4,
          282 + n * 4,
          1018 - n * 8,
          635 - n * 8,
          30 - n * 3,
        );
    }
    frame.fillStyle(0x07121e).fillRoundedRect(151, 302, 978, 595, 12);
    this.layer.add(frame);
    for (let p = 0; p < 35; p++) {
      const ch = r.grid[p],
        a = r.seals.indexOf(p),
        g = r.gate(p);
      const floor = scene.add
        .image(x(p), y(p), "items", ch === "#" ? 4 : 3)
        .setDisplaySize(136, 114);
      if (ch === "#") floor.setTint(0x7c8396);
      else
        floor
          .setTint(
            [
              [0xc5d3e7, 0xeef4ff],
              [0x91e4be, 0xb0f5ea],
              [0xf2b5ef, 0xffdfee],
            ][index][p % 2],
          )
          .setFlipX(!!(p % 2))
          .setFlipY(!!(p % 3));
      this.layer.add(floor);
      if (g >= 0) {
        const bars = (this.bars[p] = scene.add
          .image(x(p), y(p) - 8, "items", 2)
          .setDisplaySize(123, 128));
        this.layer.add(bars);
      }
      if (ch === "G" || ch === "*" || a >= 0) {
        const light = this.tile(p, "halo", 168, 153)
          .setTint(
            ch === "G"
              ? 0xff375a
              : ch === "*"
                ? gold
                : [aqua, 0xff95de, 0xbcff77][a],
          )
          .setAlpha(0.55);
        this.layer.add(light);

        if (a >= 0) {
          const pad = (this.pad[p] = this.tile(p, "pad" + a, 119, 107));
          this.layer.add(pad);
        }
      }
      if (g >= 0 || ch === "!") {
        const gate = (this.marked[p] = this.tile(
          p,
          g >= 0 ? "door" + g : "beam1",
          124,
          112,
        ));
        this.layer.add(gate);
      }
    }
  }
  private burst(i: number, color: number, count: number) {
    if (i < 0) return;
    for (let j = 0; j < count; j++) {
      const a = (j * 6.283) / count + 0.17,
        d = 60 + (j % 4) * 16;
      const spark = this.tile(i, "star", 10 + (j % 3) * 6, 12 + (j % 3) * 7)
        .setTint(color)
        .setDepth(10);
      this.scene.tweens.add({
        targets: spark,
        x: x(i) + Math.cos(a) * d,
        y: y(i) + Math.sin(a) * d - 27,
        angle: 100,
        alpha: 0,
        duration: 450 + (j % 5) * 80,
        ease: "Cubic.easeOut",
        onComplete: () => spark.destroy(),
      });
    }
  }
  render(
    r: Room,
    s: State,
    prev: State,
    dt: number,
    dir: number,
    hint: number,
    still: boolean,
    bump: number,
  ) {
    const sameRoom = this.current === r,
      ghost = echo(s),
      ahead = echo(s, 1),
      was = echo(prev);
    if (!sameRoom) {
      this.build(r);
      this.current = r;
    }
    if (s !== this.seen) {
      this.elapsed = 0;
      this.clip.restart();
      this.seen = s;
      this.guide.setVisible(false);
      this.route.clear();
      if (s.ghost.length) {
        for (let i = 1; i < s.ghost.length; i++) {
          const p = s.ghost[i - 1],
            q = s.ghost[i];
          for (let j = 0; j < 7; j++)
            this.route
              .fillStyle(aqua, i > s.t ? 0.77 : 0.36)
              .fillCircle(
                x(p) + ((x(q) - x(p)) * j) / 7,
                y(p) + ((y(q) - y(p)) * j) / 7,
                j ? 3 : 6,
              );
        }
      }
      this.marked.forEach((gate, p) => {
        const g = r.gate(p),
          go = g >= 0 && r.seals[g] === ahead;
        if (g >= 0) {
          const bars = this.bars[p];
          this.scene.tweens.killTweensOf(bars);
          if (go && bars.visible && !still)
            this.scene.tweens.add({
              targets: bars,
              alpha: 0,
              y: y(p) - 38,
              duration: 140,
              onComplete: () => bars.setVisible(false),
            });
          else
            bars
              .setY(y(p) - 8)
              .setAlpha(1)
              .setVisible(!go);
          gate.setDisplaySize(go ? 124 : 103, go ? 112 : 96);
        }
        gate.setTexture(
          g < 0
            ? "beam" + Number(r.trap(p, s.t + 1))
            : (go ? "open" : "door") + g,
        );
        if (go && ghost !== ahead) {
          fx.play("gate", ((p % 7) - 3) * 0.18);
          if (!still) this.burst(p, aqua, 8);
        }
      });
      this.pad.forEach((pad, p) => pad.setAlpha(ghost === p ? 0.76 : 1));
      if (ghost !== was && r.seals.includes(ghost) && ghost >= 0 && !still)
        this.burst(ghost, aqua, 12);
      if (
        s.win ||
        s.fall ||
        (s.medal && !prev.medal) ||
        (ghost >= 0 && was < 0)
      ) {
        impulse(this.scene, s.win ? 0.035 : 0.016, 340, still);
        if (!still)
          this.burst(
            s.p,
            s.fall ? 0xff4747 : ghost >= 0 && was < 0 ? aqua : gold,
            22,
          );
      }
    }
    this.clock += dt;
    this.elapsed += dt;
    if ((this.air += dt) > [3400, 2250, 1500][this.theme]) {
      this.air = 0;
      fx.play(this.theme === 1 ? "drop" : "tick", -0.34);
    }
    const bob = still ? 0 : Math.sin(this.clock * 0.0035);
    this.jewel.setPosition(x(r.prize), y(r.prize) - 10 + 5 * bob);
    const medal = r.grid.indexOf("*");
    this.coin
      .setVisible(!s.medal)
      .setPosition(x(medal), y(medal) - 6 - 4 * bob);
    this.next
      .setVisible(ghost >= 0)
      .setPosition(x(ahead), y(ahead))
      .setAlpha(0.59 + 0.22 * bob);
    this.guide.setVisible(hint >= 0).setPosition(x(hint), y(hint));
    const rewind = ghost >= 0 && was < 0;
    const f =
      still || !sameRoom ? 1 : Math.min(1, this.elapsed / (rewind ? 365 : 183));
    const pose = this.clip.advance(dt, () => {
      if (s.p !== prev.p && !rewind && !s.win && !s.fall)
        fx.play("press", ((s.p % 7) - 3) * 0.15);
    });
    for (let i = 0; i < 2; i++) {
      const actor = i ? this.twin : this.thief,
        target = i ? ghost : s.p,
        old = i ? was : prev.p;
      const visible = target >= 0;
      actor.setVisible(visible);
      this.shadow[i].setVisible(visible);
      if (i) this.timer.setVisible(visible);
      if (!visible) continue;
      const together = s.p === ghost;
      let k = f * f * (3 - 2 * f),
        from = old < 0 ? target : old,
        to = target;
      if (!i && rewind && f < 1) {
        const u = (1 - f) * (s.ghost.length - 1),
          j = Math.floor(u);
        from = s.ghost[j];
        to = s.ghost[Math.min(j + 1, s.ghost.length - 1)];
        k = u - j;
      }
      const hop = from === to || f >= 1 ? 0 : Math.sin(f * Math.PI);
      const dx =
        x(from) +
        (x(to) - x(from)) * k +
        (together ? (i ? -29 : 25) : 0) +
        (i ? 0 : bump);
      const dy = y(from) + (y(to) - y(from)) * k + 39;
      actor.setFlipX(i ? x(from) > x(to) : dir < 0);
      placePose(
        actor,
        !i && s.win && f === 1
          ? 5
          : !i && (s.fall || bump)
            ? 4
            : !still && hop > 0
              ? rewind
                ? 2
                : pose
              : 0,
        scout.anchors,
      );
      const scale = together ? 0.205 : i ? 0.234 : 0.271;
      actor
        .setScale(scale, scale * (1 + bob * 0.013))
        .setPosition(dx, dy - hop * 21 - (i ? 4 : 0));
      this.shadow[i].setPosition(dx, dy - 4);
      if (i) this.timer.setPosition(dx + 29, dy - 97 - hop * 21);
      else this.cursor.setPosition(dx, dy - 20);
    }
    if (!still && this.clock > this.event) {
      this.event = this.clock + 310;
      const ax = (this.event * 2.733) % W;
      const spark = this.scene.add
        .image(ax, 250, "star")
        .setTint(this.theme === 1 ? aqua : gold)
        .setDisplaySize(8, 11)
        .setAlpha(0);
      this.scene.tweens.add({
        targets: spark,
        y: 40,
        x: ax + 40,
        alpha: 0.81,
        duration: 1750,
        yoyo: true,
        onComplete: () => spark.destroy(),
      });
    }
  }
}
