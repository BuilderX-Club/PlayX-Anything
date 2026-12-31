export function gaitFrame(
  distance: number,
  stride: number,
  frames: number,
): { phase: number; frame: number };
export interface Clip {
  duration_ms: number[];
  loop: boolean;
  events_ms: { name: string; at_ms: number }[];
}
export function eventsCrossed(
  clip: Clip,
  from: number,
  to: number,
): { name: string; timeMs: number }[];
export class HitStopClock {
  hitStop(ticks: number): number;
  tick(): boolean;
  reset(): void;
}

export function frameAt(
  durations: number[],
  ms: number,
  mode: "oneshot",
): { frame: number };
