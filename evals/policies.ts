import { Explore, sites } from "../examples/canopy-lock/valley/land";
import { Walk, levels } from "../examples/canopy-lock/loop/rules";
import { createGame } from "playx-test:nap";

// These are work-specific observations, not a generic scoring function.
export function travelRoute(route: number[]) {
  const g = new Explore();
  for (const i of route) {
    g.jump(i);
    g.dye();
    for (let t = 0; t < 90; t++) g.tick(0, 0, false, []);
  }
  return { colours: g.found.size, metres: g.travel };
}

export function sandbox() {
  const all = sites.map((_, i) => i);
  const idle = new Explore();
  for (let i = 0; i < 600; i++) idle.tick(0, 0, false, []);
  const walk = new Explore();
  walk.yaw = 0;
  for (const [x, y] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ])
    for (let i = 0; i < 80; i++) walk.tick(x, y, false, []);
  const shortcut = travelRoute(all);
  return {
    total: sites.length,
    empty: idle.found.size,
    repeat: travelRoute(all.map(() => 0)),
    walk: { colours: walk.found.size, metres: walk.travel },
    shortcut,
    requiresWalking:
      shortcut.colours === sites.length && shortcut.metres === 0
        ? "counterexample"
        : "unresolved",
  };
}
export function napRun(hold: number) {
  const game = createGame({ input: {}, look: "morning", cue: () => {} });
  game.action("key", "Space");
  for (let i = 0; i < hold; i++) game.tick(1 / 60);
  game.action("release", "Space");
  for (let i = 0; i < 11; i++) game.tick(1 / 60);
  if (game.status().startsWith("ride")) game.action("key", "Enter");
  const outcome = game.status().trim().split(" ")[3] || "ride";
  game.reset();
  return { hold, outcome, reset: game.status().startsWith("ready") };
}
export function life() {
  const sweep = Array.from({ length: 599 }, (_, i) => napRun(i + 1));
  return {
    winTicks: sweep.filter((r) => r.outcome === "rested").map((r) => r.hold),
    examples: [15, 330, 485].map(napRun),
    reset: sweep.every((r) => r.reset),
  };
}
export function loops() {
  return levels.map((level, i) => {
    const play = new Walk();
    play.level = i;
    play.at = level.hint[0];
    play.clear();
    for (const p of [...level.hint.slice(1), level.hint[0]]) play.aim(p, true);
    for (let j = 0; j < 800 && play.route.length; j++) play.step();
    return { buds: level.buds.length, collected: play.petals };
  });
}
