import { frameAt, eventsCrossed, gaitFrame, HitStopClock } from "playx/forge";

export const deck = 316,
  edge = 294;
type Phase =
  "ready" | "charge" | "run" | "jump" | "land" | "miss" | "next" | "done";
const landing = {
  duration_ms: [70, 150],
  loop: false,
  events_ms: [{ name: "seal", at_ms: 70 }],
};

export class Route {
  phase: Phase = "ready";
  x = 110;
  y = deck;
  power = 0;
  elapsed = 0;
  stamps = 0;
  foot = 0;
  readonly pause = new HitStopClock();
  readonly start: number;
  constructor(readonly level: 1 | 2) {
    this.start = level === 1 ? 501 : 451;
  }
  get end() {
    return this.start + 94;
  }
  press() {
    if (this.phase === "next") return 2;
    if (this.phase === "done") return 1;
    if (this.phase === "miss") return this.level;
    if (this.phase === "ready") this.phase = "charge";
  }
  cancel() {
    if (this.phase === "charge") {
      this.phase = "ready";
      this.power = 0;
    }
  }
  release() {
    if (this.phase === "charge") {
      this.phase = "run";
      this.elapsed = 0;
    }
  }
  private set(phase: Phase) {
    this.phase = phase;
    this.elapsed = 0;
  }
  step() {
    if (!this.pause.tick()) return;
    const old = this.elapsed;
    this.elapsed += 1000 / 60;
    if (this.phase === "charge") this.power = Math.min(1, this.power + 1 / 60);
    else if (this.phase === "run") {
      this.x = Math.min(edge, this.x + 5);
      this.foot = gaitFrame(this.x - 110, 48, 8).frame;
      if (this.x >= edge) this.set("jump");
    } else if (this.phase === "jump") {
      const u = Math.min(1, this.elapsed / 880);
      this.x = edge + u * (76 + 250 * this.power);
      this.y = deck - 4 * u * (1 - u) * (55 + 122 * this.power);
      // A low cable changes the winning action in the second district.
      if (
        this.level === 2 &&
        this.x >= 372 &&
        this.x <= 430 &&
        this.y - 46 < 150
      )
        this.set("miss");
      else if (u === 1)
        this.set(this.x >= this.start && this.x <= this.end ? "land" : "miss");
    } else if (this.phase === "land") {
      for (const event of eventsCrossed(landing, old, this.elapsed))
        if (event.name === "seal") {
          this.stamps++;
          this.pause.hitStop(5);
        }
      if (this.elapsed > 220) this.set(this.level === 1 ? "next" : "done");
    }
  }
  private balance = 0;
  advance(ms: number) {
    this.balance += Math.min(Math.max(ms, 0), 100);
    while (this.balance >= 1000 / 60) {
      this.balance -= 1000 / 60;
      this.step();
    }
  }
  get pose() {
    return this.phase === "land"
      ? frameAt([70, 65, 85], this.elapsed, "oneshot").frame
      : -1;
  }
  get status() {
    return this.level + " " + this.phase + " stamps=" + this.stamps;
  }
}
