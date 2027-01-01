import { spawnSync } from "node:child_process";
import {
  pictures,
  played,
} from "../skills/playx-anything/scripts/evidence.mjs";

export const hasFfmpeg = () =>
  spawnSync("ffmpeg", ["-version"], { stdio: "ignore", timeout: 3000 })
    .status === 0;

// A checkpoint can only end a clip after a player action and an animation.
// Use the tested timeline, not elapsed screenshot time, for playback.
export function edits(steps) {
  let tick = 0,
    input = false,
    start = 0;
  const cuts = [];
  for (const [i, action] of steps.entries()) {
    if (played(action)) tick += played(action);
    else if (action.expect) {
      if (/\bpause(d)?\b|暂停/i.test(action.expect.text)) start = tick;
      else if (input && tick > start) {
        const last = cuts.at(-1);
        if (last && tick - last.from <= 180 && last.to === start) {
          last.to = tick;
          last.step = i + 1;
        } else if (tick - start < 30) continue;
        else
          cuts.push({
            from: Math.max(start, tick - 180),
            to: tick,
            step: i + 1,
          });
        start = tick;
        input = false;
      }
    } else if (!action.capture && !action.view && !action.wait) input = true;
  }
  if (cuts.length <= 3) return cuts;
  // Keep opening, a substantial middle action, and the last tested payoff.
  const middle = cuts
    .slice(1, -1)
    .sort((a, b) => b.to - b.from - (a.to - a.from))[0];
  return [cuts[0], middle, cuts.at(-1)];
}

export function captureCuts(steps, names) {
  let tick = 0,
    prev = 0;
  return steps.flatMap((step, i) => {
    tick += played(step);
    const moment = pictures(step).at(-1);
    if (!names.includes(moment)) return [];
    const from = Math.max(prev, tick - 180);
    prev = tick;
    return [{ from, to: tick, step: i + 1, moment }];
  });
}
export const frozen = ({ moves, still }) => !moves && still >= 30;
// A cut ends at a checkpoint, and the screen may have come to rest long before. Such a shot
// shows nothing. Leave it out as long as another one moves.
export function lively({ cuts, frames, shots }) {
  const keep = shots.map((shot) => !frozen(shot));
  if (!frames.length || !keep.includes(true)) return { cuts, frames, shots };
  let end = 0;
  return {
    cuts: cuts.filter((_, i) => keep[i]),
    shots: shots.filter((_, i) => keep[i]),
    frames: shots.flatMap(({ frames: count }, i) => {
      end += count;
      return keep[i] ? frames.slice(end - count, end) : [];
    }),
  };
}
// Takes a picture every few ticks of each cut and rests on the last one. Without cuts of
// its own it makes the trailer of the promo plan, which needs FFmpeg.
export function recorder(
  plan,
  {
    cuts = /** @type {{from:number,to:number,step:number}[]|undefined} */ (
      undefined
    ),
    every = 3,
    hold = 9,
    budget = 48 * 1024 * 1024,
  } = {},
) {
  if (!plan.fixedClock) return;
  if (!cuts) {
    if (plan.promo?.trailer === false) return;
    cuts = plan.promo?.moments
      ? captureCuts(plan.steps, plan.promo.moments)
      : edits(plan.steps);
    if (!cuts.length || !hasFfmpeg()) return;
  }
  const samples = new Map();
  for (const cut of cuts) {
    for (let i = cut.to; i > cut.from; i -= every)
      samples.set(i, i === cut.to ? hold : 1);
  }
  const frames = [];
  // Under the controlled clock a still screen gives the same bytes twice. So a shot with no
  // moves is frozen, and a still stretch in a shot that moves later is a pause.
  const shots = cuts.map(() => ({ moves: 0, still: 0, frames: 0 }));
  let last, run, shot;
  function compare(img, tick) {
    const now = shots[cuts.findIndex((c) => tick > c.from && tick <= c.to)];
    if (now !== shot) run = 0;
    else if (last && img.equals(last))
      now.still = Math.max(now.still, (run += every));
    else {
      run = 0;
      if (last) now.moves++;
    }
    shot = now;
    last = img;
  }
  // A grainy landscape compresses very differently from a flat sprite.
  // Adapt JPEG quality while retaining the original capture dimensions.
  let quality = 90;
  const perFrame = budget / (samples.size + (hold - 1) * cuts.length);
  let tick = 0,
    bytes = 0;
  return {
    cuts,
    frames,
    shots,
    async advance(n, run, page) {
      const end = tick + n;
      while (tick < end) {
        let next = tick + 1;
        while (next < end && !samples.has(next)) next++;
        await run(next - tick);
        tick = next;
        if (!samples.has(tick)) continue;
        let img = await page.screenshot({ type: "jpeg", quality });
        while (img.length > perFrame && quality > 65) {
          quality = Math.max(65, quality - 8);
          last = undefined;
          img = await page.screenshot({ type: "jpeg", quality });
        }
        compare(img, tick);
        const count = samples.get(tick);
        bytes += img.length * count;
        if (bytes > budget) {
          samples.clear();
          frames.length = 0;
          continue;
        }
        for (let i = 0; i < count; i++) frames.push(img);
        shot.frames += count;
      }
    },
  };
}
