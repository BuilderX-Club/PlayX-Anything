// A place to walk through: ground, solid things, one clock, one input owner and a
// change that spreads. No engine and no page needed for the rules, so tests can run them.
// Metres, y up. Yaw 0 looks toward -z and grows to the right. Steps are fixed.
export type Point = { x: number; z: number };
// r is round. w and h are the half sizes of a box and replace r.
export type Solid = Point & { r: number; w?: number; h?: number };
export const STEP = 1 / 60;

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (n: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, n));
export function smooth(a: number, b: number, n: number) {
  const v = clamp((n - a) / (b - a));
  return v * v * (3 - 2 * v);
}

// The same place grows every time: a number depends only on where it is asked.
function hash(a: number, b: number) {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, z - j);
  return (
    (1 - v) * ((1 - u) * hash(i, j) + u * hash(i + 1, j)) +
    v * ((1 - u) * hash(i, j + 1) + u * hash(i + 1, j + 1))
  );
}
// A repeatable sequence for one tile or one kind of thing.
export function random(x: number, z: number) {
  let a = 1 + Math.floor(hash(x, z) * 2147483645);
  return () => (a = (a * 16807) % 2147483647) / 2147483647;
}
// Height on the triangles that are drawn, not on the formula behind them, so feet touch
// the ground on slopes. cell is the grid size of the ground mesh.
export function onMesh(height: (x: number, z: number) => number, cell: number) {
  return (x: number, z: number) => {
    const a = Math.floor(x / cell) * cell,
      b = Math.floor(z / cell) * cell,
      u = (x - a) / cell,
      v = (z - b) / cell;
    const h = height(a + cell, b),
      k = height(a, b + cell);
    return u + v < 1
      ? h * u + k * v + height(a, b) * (1 - u - v)
      : h * (1 - v) + k * (1 - u) + height(a + cell, b + cell) * (u + v - 1);
  };
}
// Moves a point of radius wide out of a solid thing, the shortest way.
export function keepOut(at: Point, b: Solid, wide: number) {
  const box = b.w && b.h,
    x = at.x - b.x,
    z = at.z - b.z,
    dx = (box ? b.w! : b.r) + wide - Math.abs(x),
    dz = (box ? b.h! : b.r) + wide - Math.abs(z);
  // Far things leave here, so a whole forest can be checked every step.
  if (dx <= 0 || dz <= 0) return;
  if (!box) {
    const d = dist(at, b);
    if (d >= b.r + wide) return;
    at.x = b.x + (d ? (x * (b.r + wide)) / d : b.r + wide);
    at.z = b.z + (d ? (z * (b.r + wide)) / d : 0);
  } else if (dx < dz) at.x += Math.sign(x || 1) * dx;
  else at.z += Math.sign(z || 1) * dz;
}

// The only clock. Rules advance in whole steps whatever the screen's refresh rate.
export class Clock {
  time = 0;
  private bank = 0;
  private last = 0;
  run(now: number, step: () => void) {
    this.bank += this.last ? clamp(now - this.last, 0, 100) : 0;
    this.last = now;
    while (this.bank >= 1000 * STEP - 0.000001) {
      this.bank -= 1000 * STEP;
      this.time += STEP;
      step();
    }
  }
  // Call it when the page hides, so the place does not leap on return.
  pause() {
    this.last = 0;
  }
}

export class Walker {
  x = 0;
  z = 0;
  yaw = 0;
  // Where the body points, for a character seen from outside.
  facing = 0;
  speed = 0;
  // Set it to walk to a tapped spot. Any key or stick cancels it.
  target?: Point;
  // Input to a direction in the world. Undefined when standing. pace is metres a second.
  steer(aside: number, ahead: number, pace: number): Point | undefined {
    if (aside || ahead) this.target = undefined;
    let x = aside * Math.cos(this.yaw) + ahead * Math.sin(this.yaw),
      z = aside * Math.sin(this.yaw) - ahead * Math.cos(this.yaw);
    if (this.target) {
      x = this.target.x - this.x;
      z = this.target.z - this.z;
      if (Math.hypot(x, z) < 0.065) {
        this.target = undefined;
        x = z = 0;
      }
    }
    const moving = x || z;
    this.speed += (moving ? pace - this.speed : -this.speed) * 0.25;
    return moving ? { x, z } : undefined;
  }
  // One step along that direction. Returns the metres walked, 0 against a wall.
  // bound keeps the spot inside the place and has the last word, so leave its line clear
  // of solid things. Things that touch each other can squeeze a walker through.
  advance(
    way: Point,
    solids: readonly Solid[],
    wide: number,
    bound: (at: Point) => void,
  ) {
    const turn = Math.atan2(way.x, way.z) - this.facing;
    this.facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.29;
    const m = Math.hypot(way.x, way.z);
    const at = {
      x: this.x + (this.speed * way.x) / m / 60,
      z: this.z + (this.speed * way.z) / m / 60,
    };
    for (const solid of solids) keepOut(at, solid, wide);
    bound(at);
    const walked = dist(at, this);
    this.x = at.x;
    this.z = at.z;
    if (walked < 0.0001) this.target = undefined;
    return walked;
  }
}

// A change that starts at one spot and runs outward, faster and faster. Everything in the
// place only asks how long ago it passed.
export class Wave {
  from: Point = { x: 0, z: 0 };
  // Seconds since it set off. Negative before the first one.
  time = -1;
  // It covers reach metres in this many seconds, then runs on past the horizon.
  constructor(
    readonly reach: number,
    readonly seconds: number,
  ) {}
  start(at: Point) {
    this.from = { x: at.x, z: at.z };
    this.time = 0;
  }
  step() {
    if (this.time >= 0) this.time += STEP;
  }
  reset() {
    this.time = -1;
  }
  // 0 as it sets off, 1 once it has covered reach. 1 also when nothing is moving.
  get progress() {
    return this.time < 0 ? 1 : Math.min(1, this.time / this.seconds);
  }
  // Metres from the start. It stops at 10 km, past any horizon and still exact in a shader.
  get radius() {
    return this.time < 0
      ? 0
      : Math.min(1e4, (this.time / this.seconds) ** 2 * this.reach);
  }
  // Seconds since it passed a spot. Negative while it has not.
  age(at: Point) {
    return this.time < 0
      ? -1
      : this.time - this.seconds * Math.sqrt(dist(at, this.from) / this.reach);
  }
}

type Hooks = {
  // Any first contact, such as to unlock sound. Return false to ignore this one.
  press?(): boolean | void;
  // A finger or button came up. Phones may let sound begin only here, so unlock it again.
  lift?(): void;
  // A drag, in page pixels.
  look(dx: number, dy: number): void;
  tap?(x: number, y: number): void;
  zoom?(delta: number): void;
  // Return true for a key the game used itself, so it does not count as held.
  key?(code: string): boolean | void;
  pause?(paused: boolean): void;
};
// Arrows or WASD and Shift, a drag to look, a tap, and a stick under the left thumb. Each
// finger has one job until it lifts. Losing focus or a cancelled touch releases everything.
export class WalkInput {
  // False while the view only turns, such as in a close-up. No finger becomes a stick.
  walking = true;
  private keys = new Set<string>();
  private stick = { id: -1, x: 0, y: 0, aside: 0, ahead: 0 };
  private drag = { id: -1, x: 0, y: 0 };
  // Where and when each finger landed, and how far it got. A short one that stays put is a
  // tap, also where the stick is: the thing to touch may stand there.
  private down = new Map<
    number,
    { x: number; y: number; at: number; far: number }
  >();
  // pad is a round element with position: fixed whose first child is the knob. Without one
  // the stick is unseen.
  constructor(
    canvas: HTMLCanvasElement,
    private hooks: Hooks,
    private pad?: HTMLElement,
  ) {
    const { stick, drag } = this;
    canvas.addEventListener("pointerdown", (e) => {
      if (hooks.press?.() === false) return;
      canvas.setPointerCapture(e.pointerId);
      const { clientX: x, clientY: y } = e;
      this.down.set(e.pointerId, { x, y, at: e.timeStamp, far: 0 });
      const box = canvas.getBoundingClientRect();
      if (
        e.pointerType === "touch" &&
        this.walking &&
        e.clientX - box.left < box.width * 0.42 &&
        e.clientY - box.top > box.height * 0.44 &&
        stick.id < 0
      ) {
        Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY });
        if (pad) {
          pad.style.display = "block";
          pad.style.left = e.clientX - pad.offsetWidth / 2 + "px";
          pad.style.top = e.clientY - pad.offsetHeight / 2 + "px";
        }
      } else if (drag.id < 0)
        Object.assign(drag, {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
        });
    });
    canvas.addEventListener("pointermove", (e) => {
      const from = this.down.get(e.pointerId);
      if (from)
        from.far = Math.max(
          from.far,
          Math.hypot(e.clientX - from.x, e.clientY - from.y),
        );
      if (stick.id === e.pointerId) {
        const x = e.clientX - stick.x,
          y = e.clientY - stick.y,
          d = Math.max(36, Math.hypot(x, y));
        stick.aside = x / d;
        stick.ahead = -y / d;
        this.knob(`translate(${stick.aside * 36}px,${-stick.ahead * 36}px)`);
      } else if (drag.id === e.pointerId) {
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y;
        Object.assign(drag, { x: e.clientX, y: e.clientY });
        hooks.look(dx, dy);
      }
    });
    const up = (e: PointerEvent) => {
      const from = this.down.get(e.pointerId);
      this.down.delete(e.pointerId);
      const walked = stick.id === e.pointerId;
      if (walked) this.dropStick();
      else if (drag.id === e.pointerId) drag.id = -1;
      else return;
      if (!from || e.type !== "pointerup") return;
      hooks.lift?.();
      // A finger trembles more than a mouse. A thumb that rests on the stick is no tap.
      const still = e.pointerType === "touch" ? 12 : 6;
      if (from.far < still && !(walked && e.timeStamp - from.at > 350))
        hooks.tap?.(e.clientX, e.clientY);
    };
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"])
      canvas.addEventListener(end, (e) => up(e as PointerEvent));
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        hooks.zoom?.(e.deltaY);
      },
      { passive: false },
    );
    // A button reached with Tab keeps its own Space. One that a finger tapped lets go of
    // it, or the same press would work both the game and the button.
    let tabbed = false;
    addEventListener("pointerdown", () => (tabbed = false), true);
    addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.code === "Tab") tabbed = true;
      const button = document.activeElement;
      if (e.code === "Space" && button instanceof HTMLButtonElement) {
        if (tabbed) return;
        button.blur();
      }
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      if (e.repeat || hooks.key?.(e.code) === true) return;
      this.keys.add(e.code);
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    const pause = (paused: boolean) => {
      this.release();
      hooks.pause?.(paused);
    };
    addEventListener("blur", () => pause(true));
    addEventListener("focus", () => hooks.pause?.(document.hidden));
    document.addEventListener("visibilitychange", () => pause(document.hidden));
  }
  private held(arrow: string, letter: string) {
    return Number(
      this.keys.has("Arrow" + arrow) || this.keys.has("Key" + letter),
    );
  }
  get aside() {
    return this.stick.aside + this.held("Right", "D") - this.held("Left", "A");
  }
  get ahead() {
    return this.stick.ahead + this.held("Up", "W") - this.held("Down", "S");
  }
  get run() {
    return this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
  }
  release() {
    this.dropStick();
    this.drag.id = -1;
    this.down.clear();
    this.keys.clear();
  }
  private dropStick() {
    Object.assign(this.stick, { id: -1, aside: 0, ahead: 0 });
    this.pad?.removeAttribute("style");
    this.knob("");
  }
  private knob(transform: string) {
    const knob = this.pad?.firstElementChild as HTMLElement | null | undefined;
    if (knob) knob.style.transform = transform;
  }
}
