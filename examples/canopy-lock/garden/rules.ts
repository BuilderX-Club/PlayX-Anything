// A tour, not a race. One colour per stop, one replaceable destination while moving.
export const flavors = ["hibiscus", "blue", "ginger", "mint"] as const;
export const walkTicks = 168;
export const bloomTicks = 132;
export class Journey {
  current = 0;
  target = 0;
  visited = 1;
  phase: "rest" | "walk" | "bloom" = "rest";
  elapsed = 0;
  pending: number | null = null;
  get progress() {
    return this.phase === "rest" ? 1 : this.elapsed / (walkTicks + bloomTicks);
  }
  get count() {
    let n = 0;
    for (let i = 0; i < 4; i++) if (this.visited & (1 << i)) n++;
    return n;
  }
  get complete() {
    return this.count === 4;
  }
  select(i: number) {
    if (!Number.isInteger(i) || i < 0 || i >= flavors.length) return;
    if (this.phase !== "rest") {
      this.pending = i === this.target ? null : i;
      return;
    }
    if (i === this.current) return;
    this.elapsed = 0;
    this.target = i;
    this.phase = "walk";
  }
  step() {
    if (this.phase === "rest") return;
    this.elapsed++;
    if (this.elapsed >= walkTicks) this.phase = "bloom";
    if (this.elapsed < walkTicks + bloomTicks) return;
    this.visited |= 1 << this.target;
    this.current = this.target;
    this.phase = "rest";
    this.elapsed = 0;
    const destination = this.pending;
    this.pending = null;
    if (destination !== null) this.select(destination);
  }
  reset() {
    this.pending = null;
    this.current = this.target = this.elapsed = 0;
    this.visited = 1;
    this.phase = "rest";
  }
  get status() {
    return [
      this.phase,
      this.current,
      this.target,
      this.count,
      this.pending ?? "-",
      this.complete ? "complete" : "explore",
    ].join(" ");
  }
}
