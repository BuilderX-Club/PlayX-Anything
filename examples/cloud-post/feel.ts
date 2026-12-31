// Modified TypeScript adaptation of OpenGame OneHandInput, SafeAudioKit and
// GameFeel (Apache-2.0, see runtime/README.md). One contact, SFX only,
// a bounded 2D camera, no telemetry or second clock.
import type { Route } from "./route";
import type { Effects } from "playx/effects";
export { Effects } from "playx/effects";

// Age the impulse in milliseconds. A camera change cannot alter collision or replay.
export class TrackingShot {
  private left = 0;
  private age = 1;
  private stamp = 0;
  private phase = "ready";
  private scale = 0;
  constructor(private audio: Effects) {}
  update(r: Route, ms: number, reduced: boolean) {
    const dt = Math.min(Math.max(ms, 0), 100) / 1000;
    this.age += dt;
    if (r.phase !== this.phase) {
      if (r.phase === "jump") this.audio.play("jump");
      if (r.phase === "miss") {
        this.audio.play("miss");
        this.kick(1);
      }
      this.phase = r.phase;
    }
    if (this.stamp !== r.stamps) {
      this.stamp = r.stamps;
      if (r.stamps) {
        this.audio.play("stamp");
        this.kick(0.65);
      }
    }
    if (r.phase === "ready") {
      this.age = 1;
      this.left = 0;
    }
    const target = Math.max(0, Math.min(230, r.x - 338));
    this.left = reduced
      ? target
      : this.left + (target - this.left) * (1 - Math.exp(-12 * dt));
    const envelope = reduced
      ? 0
      : Math.max(0, 1 - this.age / 0.19) ** 2 * this.scale;
    this.audio.sample();
    return {
      left: Math.round(this.left + Math.sin(this.age * 97) * 4 * envelope),
      dy: Math.round(Math.sin(this.age * 71) * 3 * envelope),
      zoom: 1 + 0.024 * envelope,
    };
  }
  private kick(scale: number) {
    this.age = 0;
    this.scale = scale;
  }
}

// Claim one physical input across both UI surfaces. Swiping up cancels launch.
export function singleHand(
  canvas: HTMLCanvasElement,
  audio: Effects,
  press: () => void,
  release: () => void,
  cancel: () => void,
  reset: () => void,
) {
  const life = new AbortController(),
    options = { signal: life.signal };
  let owner: number | "key" | null = null,
    origin = 0;
  const stop = () => {
    owner = null;
    cancel();
  };
  function start(id: number | "key") {
    if (owner !== null) return false;
    owner = id;
    audio.unlock();
    audio.play("press");
    press();
    return true;
  }
  const finish = (id: number | "key") => {
    if (owner === id) {
      owner = null;
      audio.unlock();
      release();
    }
  };
  for (const el of [canvas, document.getElementById("hold")!]) {
    el.addEventListener(
      "pointerdown",
      (e) => {
        if (e.button !== 0 || !start(e.pointerId)) return;
        e.preventDefault();
        origin = e.clientY;
        el.setPointerCapture(e.pointerId);
      },
      options,
    );
    el.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerId === owner && origin - e.clientY >= 64) stop();
      },
      options,
    );
    el.addEventListener("pointerup", (e) => finish(e.pointerId), options);
    for (const type of ["lostpointercapture", "pointercancel"] as const)
      el.addEventListener(
        type,
        (e) => {
          if (e.pointerId === owner) stop();
        },
        options,
      );
  }
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.code === "KeyR") {
        stop();
        reset();
      }
      if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        start("key");
      }
    },
    options,
  );
  window.addEventListener(
    "keyup",
    (e) => {
      if (e.code === "Space") finish("key");
    },
    options,
  );
  document.getElementById("retry")!.addEventListener(
    "click",
    () => {
      stop();
      reset();
    },
    options,
  );
  window.addEventListener(
    "blur",
    () => {
      stop();
      audio.suspend(true);
    },
    options,
  );
  window.addEventListener(
    "focus",
    () => audio.suspend(document.hidden),
    options,
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      stop();
      audio.suspend(document.hidden);
    },
    options,
  );
  window.addEventListener("resize", stop, options);
  return () => life.abort();
}
