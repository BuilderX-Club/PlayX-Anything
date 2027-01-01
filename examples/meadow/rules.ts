// The journey. Touch the seed and the gray hall becomes a world. Then the highest rock is the
// goal, and how to get there is yours: climb it ledge by ledge, or find three wind chimes and
// let the wind carry you. No engine here, so a test can play it to the end.
import {
  STEP,
  Walker,
  Wave,
  clamp,
  dist,
  smooth,
  type Solid,
} from "playx/walk";
import {
  EDGE,
  HALL,
  chimes,
  crags,
  draught,
  girth,
  grove,
  hill,
  lake,
  middle,
  rings,
  seed,
  start,
  summit,
  wood,
  type Crag,
} from "./place";

// Metres a second, and breath a second out of 100.
export const PACE = { walk: 4.6, run: 7, climb: 1.75, glide: 7.4 };
const COST = { run: 7, climb: 10.5, glide: 2.6 };
const BODY = 0.34;
// A ledge this high is a step, not a wall.
const LEDGE = 0.5;

const trees: Solid[] = [...grove, ...wood].map((t) => ({
  x: t.x,
  z: t.z,
  r: girth(t),
}));

export type Event =
  | "turn"
  | "jump"
  | "open"
  | "close"
  | "land"
  | "grab"
  | "splash"
  | "tired"
  | "ring"
  | "miss"
  | "wait"
  | "chime"
  | "rise"
  | "summit";

export class Journey extends Walker {
  y = 0;
  vy = 0;
  pitch = 0;
  mode: "foot" | "air" | "glide" | "climb" = "foot";
  // The side of the stone it holds on to, and where round it.
  wall?: Crag;
  round = 0;
  breath = 100;
  tired = false;
  // Metres covered on foot or up a wall. Limbs move with it, never with time.
  walked = 0;
  // The world grows out from the seed: the hall in two seconds, the far cliff in four.
  readonly wave = new Wave(60, 3.6);
  // Which chimes have sounded, and seconds since all had.
  rung = [false, false, false];
  private asked = false;
  wind = -1;
  // The next ring on the way down to the third chime, and seconds left to reach it.
  ring = 0;
  haste = 0;
  // Seconds since the top was reached, and since the journey began.
  done = -1;
  time = 0;
  // What happened in this step, for sound and picture.
  events: Event[] = [];
  private pushed = 0;
  private dry = { x: 0, y: 0, z: 0 };
  // The view lifts by itself to follow the change, until the player looks around.
  private led = false;
  // Seconds since the player last turned the view.
  private idle = 0;
  constructor() {
    super();
    this.reset();
  }
  reset() {
    Object.assign(this, {
      x: start.x,
      z: start.z,
      y: 0,
      vy: 0,
      yaw: Math.atan2(seed.x - start.x, start.z - seed.z),
      pitch: -0.1,
      facing: Math.PI,
      speed: 0,
      mode: "foot",
      wall: undefined,
      target: undefined,
      breath: 100,
      tired: false,
      walked: 0,
      rung: [false, false, false],
      asked: false,
      wind: -1,
      ring: 0,
      haste: 0,
      done: -1,
      time: 0,
      events: [],
      pushed: 0,
      led: false,
    });
    this.dry = { x: start.x, y: 0, z: start.z };
    this.wave.reset();
  }
  get close() {
    return dist(this, seed) < 2.6;
  }
  get most() {
    return 100 + 20 * this.rung.filter(Boolean).length;
  }
  get phase() {
    if (this.wave.time < 0) return "gray";
    if (this.wave.time < 5.5) return "turning";
    if (this.done >= 0) return "summit";
    return this.wind >= 0 ? "wind" : "world";
  }
  look(turn: number, rise: number) {
    this.led = false;
    this.idle = 0;
    this.yaw += turn;
    this.pitch = clamp(this.pitch + rise, -1.2, 0.75);
  }
  // Hills rise as the change passes.
  ground(x: number, z: number) {
    return hill(x, z) * smooth(0, 1.4, this.wave.age({ x, z }));
  }
  // What the feet can rest on: the ground, or a stone whose top is not above a step.
  floor(x: number, z: number, y = this.y) {
    let h = this.ground(x, z);
    for (const c of crags)
      if (c.top > h && c.top <= y + LEDGE && dist(c, { x, z }) < c.r) h = c.top;
    return h;
  }
  // One button does what the moment asks for.
  get offer(): "seed" | "jump" | "open" | "close" | "drop" {
    if (this.wave.time < 0 && this.close) return "seed";
    if (this.mode === "climb") return "drop";
    if (this.mode === "glide") return "close";
    return this.mode === "air" ? "open" : "jump";
  }
  act() {
    const { offer } = this;
    if (offer === "seed") {
      this.led = true;
      this.target = undefined;
      this.wave.start(seed);
      this.events.push("turn");
    } else if (offer === "jump") {
      this.mode = "air";
      this.vy = 6.6;
      this.events.push("jump");
    } else if (offer === "open") {
      if (this.tired || this.y - this.floor(this.x, this.z) < 0.6) return;
      this.mode = "glide";
      this.events.push("open");
    } else if (offer === "close") {
      this.mode = "air";
      this.events.push("close");
    } else this.letGo(3.2);
  }
  private letGo(up: number) {
    const c = this.wall;
    if (!c) return;
    this.wall = undefined;
    this.mode = "air";
    this.vy = up;
    this.x = c.x + Math.sin(this.round) * (c.r + BODY + 0.3);
    this.z = c.z + Math.cos(this.round) * (c.r + BODY + 0.3);
    this.pushed = -0.45;
  }
  step(aside: number, ahead: number, run: boolean) {
    this.events = [];
    this.wave.step();
    if (this.wave.time >= 0 && this.done < 0) this.time += STEP;
    if (this.wind >= 0) this.wind += STEP;
    if (this.done >= 0) this.done += STEP;
    if (this.led) this.pitch += (0.1 - this.pitch) * 0.016;
    // Left alone, the view comes round behind the traveller.
    this.idle += STEP;
    if (this.idle > 0.9 && this.mode !== "climb") this.yaw += aside * 0.016;
    if (this.mode === "climb") this.climb(aside, ahead);
    else this.move(aside, ahead, run);
    this.find();
  }
  private spend(rate: number) {
    this.breath = Math.max(0, this.breath - rate * STEP);
    if (this.breath > 0 || this.tired) return;
    this.tired = true;
    this.events.push("tired");
  }
  private move(aside: number, ahead: number, run: boolean) {
    const foot = this.mode === "foot",
      glide = this.mode === "glide";
    const runs =
      run && foot && !this.tired && !!(aside || ahead || this.target);
    const pace = glide
      ? PACE.glide
      : runs
        ? PACE.run
        : PACE.walk * (this.tired ? 0.7 : 1);
    // A jump keeps the speed it began with.
    const way = this.steer(
      aside,
      ahead,
      foot || glide ? pace : Math.max(this.speed, 2.6),
    );
    if (glide) this.spend(COST.glide);
    else if (runs) this.spend(COST.run);
    else if (foot) {
      this.breath = Math.min(this.most, this.breath + 34 * STEP);
      if (this.breath === this.most) this.tired = false;
    }
    if (glide && this.tired) this.mode = "air";

    // A glider always moves on, and turns toward where you push.
    const go =
      way ??
      (glide
        ? { x: Math.sin(this.facing), z: Math.cos(this.facing) }
        : undefined);
    if (glide && !way) this.speed = PACE.glide * 0.55;
    if (go) {
      const walls = crags.filter((c) => c.top > this.y + LEDGE);
      const before = { x: this.x, z: this.z };
      const walked = this.advance(go, [...trees, ...walls], BODY, (at) => {
        if (this.wave.time < 5.5) {
          at.x = clamp(at.x, 0.8 - HALL, HALL - 0.8);
          at.z = clamp(at.z, 0.8 - HALL, HALL - 0.8);
        }
        const d = dist(at, middle);
        if (d <= EDGE) return;
        at.x = middle.x + ((at.x - middle.x) * EDGE) / d;
        at.z = middle.z + ((at.z - middle.z) * EDGE) / d;
      });
      if (foot) this.walked += walked;
      // Push on against a stone for a moment and the hands take hold of it.
      const m = Math.hypot(go.x, go.z);
      const wall = walls.find((c) => {
        const d = dist(c, this);
        const into =
          ((c.x - before.x) * go.x + (c.z - before.z) * go.z) / (d * m);
        return d < c.r + BODY + 0.06 && into > 0.55 && c.top - this.y > 0.9;
      });
      if (wall && way && !this.tired) {
        this.pushed += STEP;
        if (this.pushed > (foot ? 0.14 : 0.02)) this.hold(wall);
      } else this.pushed = Math.min(0, this.pushed + STEP);
    } else this.pushed = Math.min(0, this.pushed + STEP);
    if (this.mode !== "climb") this.fall();
  }
  private hold(c: Crag) {
    this.wall = c;
    this.mode = "climb";
    this.round = Math.atan2(this.x - c.x, this.z - c.z);
    this.vy = this.speed = this.pushed = 0;
    this.target = undefined;
    this.events.push("grab");
  }
  private fall() {
    const floor = this.floor(this.x, this.z);
    if (this.mode === "foot") {
      // Down a slope the feet stay on the ground. Over an edge they do not.
      if (this.y - floor < 0.35) this.y = floor;
      else this.mode = "air";
      this.vy = 0;
    } else {
      const lift =
        this.wind > 1 &&
        this.y < draught.top &&
        dist(this, draught) < draught.r;
      if (this.mode === "glide") {
        const want = lift ? 8.5 : -1.5;
        this.vy +=
          (want - this.vy) * (lift ? 0.05 : this.vy < want ? 0.16 : 0.05);
        if (lift) this.breath = Math.min(this.most, this.breath + 20 * STEP);
      } else this.vy = Math.max(-22, this.vy - 19 * STEP);
      this.y += this.vy * STEP;
      if (this.y <= floor) {
        this.y = floor;
        this.mode = "foot";
        this.vy = 0;
        this.events.push("land");
      }
    }
    if (this.y < lake.level - 0.9 && dist(this, lake) < lake.r + 6) {
      // Too deep to stand. It sets you back on the last dry ground.
      Object.assign(this, this.dry, {
        mode: "foot",
        vy: 0,
        speed: 0,
        target: undefined,
      });
      this.events.push("splash");
    } else if (
      this.mode === "foot" &&
      floor > lake.level + 0.2 &&
      floor === this.ground(this.x, this.z)
    )
      this.dry = { x: this.x, y: this.y, z: this.z };
  }
  private climb(aside: number, ahead: number) {
    const c = this.wall!;
    // Ahead is up. Sideways follows the picture, whichever way the camera looks at the wall.
    const side =
      Math.cos(this.yaw) * Math.cos(this.round) -
      Math.sin(this.yaw) * Math.sin(this.round);
    const m = Math.max(1, Math.hypot(aside, ahead));
    const up = (ahead / m) * PACE.climb,
      across = (aside / m) * PACE.climb * 0.9 * (side < 0 ? -1 : 1);
    this.spend(aside || ahead ? COST.climb : COST.climb * 0.25);
    if (this.tired) return this.letGo(0);
    const round = this.round + (across / c.r) * STEP;
    const at = {
      x: c.x + Math.sin(round) * (c.r + BODY),
      z: c.z + Math.cos(round) * (c.r + BODY),
    };
    // Another stone may stand in the way round.
    if (
      !crags.some(
        (o) =>
          o !== c && o.top > this.y + LEDGE && dist(o, at) < o.r + BODY * 0.5,
      )
    ) {
      this.round = round;
      this.x = at.x;
      this.z = at.z;
    }
    this.y += up * STEP;
    this.walked += Math.hypot(up, across) * STEP * 1.3;
    this.facing = this.round + Math.PI;
    if (this.y > c.top - 0.25) {
      // Over the edge and on to its top.
      this.y = c.top;
      this.x = c.x + Math.sin(this.round) * (c.r - 0.45);
      this.z = c.z + Math.cos(this.round) * (c.r - 0.45);
      this.wall = undefined;
      this.mode = "foot";
      this.events.push("land");
    } else {
      const floor = this.floor(this.x, this.z);
      if (this.y > floor || up > 0) return;
      this.y = floor;
      this.wall = undefined;
      this.mode = "foot";
      this.pushed = -0.5;
    }
  }
  // Chimes, rings and the top answer when you get there.
  private find() {
    if (this.wave.time < 5) return;
    chimes.forEach((c, i) => {
      if (this.rung[i] || Math.abs(this.y - c.y) > 2.6) return;
      // The third one only answers to those who came by the rings. To others it says so.
      const waits = i === 2 && this.ring < rings.length;
      if (waits && dist(c, this) > 4) this.asked = false;
      if (dist(c, this) > 2.2) return;
      if (waits) {
        if (!this.asked) this.events.push("wait");
        this.asked = true;
        return;
      }
      this.rung[i] = true;
      this.breath = this.most;
      this.tired = false;
      this.events.push("chime");
      if (this.rung.every(Boolean)) {
        this.wind = 0;
        this.events.push("rise");
      }
    });
    if (this.ring < rings.length) {
      const next = rings[this.ring];
      if (dist(next, this) < 2 && Math.abs(this.y + 0.9 - next.y) < 2.4) {
        this.ring++;
        this.haste = 7;
        this.events.push("ring");
      } else if (this.ring > 0) {
        this.haste -= STEP;
        if (this.haste <= 0) {
          this.ring = 0;
          this.events.push("miss");
        }
      }
    }
    if (
      this.done < 0 &&
      this.mode === "foot" &&
      this.y > summit.top - 0.5 &&
      dist(summit, this) < 3.4
    ) {
      this.done = 0;
      this.events.push("summit");
    }
  }
}
