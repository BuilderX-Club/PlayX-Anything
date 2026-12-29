import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
import { transition } from "../skills/playx-anything/scripts/session.mjs";
const read = (f) => fs.readFileSync(f, "utf8");
const kit = (k) =>
  vm.runInNewContext(
    read("skills/playx-anything/assets/" + k + ".js") + ";" + k + "Kit",
  );
const rules = vm.runInNewContext(
  read("examples/token-feast.js") + ";feastRules",
);
test("Meme adaptation records a reversal, an observable cue and a counterplay outside the demo", () => {
  const journal = transition(null, ["init", "meme", "One small revision"]);
  const item = {
    stage: "idea",
    fixed: "Creator chose a resizing puzzle",
    mapping: {
      anchor: "brief",
      tension: "limited paper",
      payoff: "no space left",
      context: "poster revision",
      expectation: "a tiny edit",
      reversal: "one change enlarges the logo",
    },
    options: [
      {
        id: "layout",
        title: "Poster",
        verb: "resize",
        signal: "corners move",
        choice: "move a label or shrink type",
        consequence: "next logo grows",
        risk: "hidden warning",
        binding: "each resize displaces its neighbor",
        withoutCaption: "magnifier grows into the word",
      },
    ],
  };
  for (const key of ["context", "expectation", "reversal"]) {
    const p = structuredClone(item);
    delete p.mapping[key];
    assert.throws(() => transition(journal, ["offer"], p));
  }
  const next = transition(journal, ["offer"], item);
  const state = transition(next, [
    "choose",
    String(next.revision),
    "layout",
    "keep the logos",
  ]);
  const option = {
    id: "l",
    loop: "move",
    input: "drag",
    feedback: "snap",
    end: "fit",
    retry: "undo",
    counterexample: "drag forever",
    test: "corner",
    temptation: "always shrink",
    counterplay: "reserve empty space",
  };
  assert.doesNotThrow(() =>
    transition(state, ["offer"], { stage: "rules", options: [option] }),
  );
  delete option.counterplay;
  assert.throws(() =>
    transition(state, ["offer"], { stage: "rules", options: [option] }),
  );
});
test("Optional actor helpers isolate transforms and load independently", () => {
  const stack = [];
  const c = {
    save: () => stack.push(1),
    restore: () => stack.pop(),
    translate() {},
    rotate() {},
    scale() {},
  };
  const { part } = kit("mascot")(c);
  assert.throws(() =>
    part(1, 2, 3, 1, 1, () => {
      throw Error("stop");
    }),
  );
  assert.equal(stack.length, 0);
  const extra = canvasGame(
    "function createGame(api){return mascotKit(api.ctx)}",
  );
  assert(
    extra.includes("function mascotKit(") &&
      !extra.includes("function feedbackKit("),
  );
  assert(
    !canvasGame("function createGame(){}").includes("function mascotKit("),
  );
});
test("Independent impact channels, bounded feedback and reduced motion", () => {
  const feedback = kit("feedback"),
    f = feedback({ capacity: 4, random: () => 0.5 });
  f.pulse("jump", 1);
  assert.equal(f.sample("jump", "spring"), 1);
  f.tick(0.5);
  assert.equal(f.sample("jump", "swell"), 1);
  f.pulse("splash", 0.2);
  f.pulse("jump", 0.35, 2);
  assert.equal(f.sample("jump"), 2);
  f.emit(5, 5, { count: 1000 });
  assert.equal(f.particles.length, 4);
  f.tick(0.23);
  assert.equal(f.sample("splash"), 0);
  assert(f.sample("jump") > 0);
  f.clear();
  assert.equal(f.particles.length, 0);
  assert.equal(f.sample("jump"), 0);
  const still = feedback({ reduced: true });
  still.pulse("hit");
  still.emit(1, 2);
  assert.equal(still.particles.length, 0);
  assert.equal(still.sample("hit"), 0);
});
test("The first press works immediately and a single greedy input loses time", () => {
  const g = rules(),
    s = g.s;
  g.tick(42);
  assert.equal(s.phase, "ready");
  for (let j = 0; j < 5; j++) {
    assert(g.tap());
    assert(!g.tap());
    g.tick(0.1);
  }
  assert(s.burp > 0);
  const before = s.left;
  assert(!g.tap());
  assert(s.left < before);
  assert.equal(s.streak, 0);
  g.tick(0.69);
  assert(s.bonus > 0);
  assert(g.tap());
  assert.equal(s.total, 6);
  assert.equal(s.perfect, 1);
  g.reset();
  assert.equal(s.phase, "ready");
  assert.equal(s.points, 0);
  assert.equal(s.burp, 0);
});
test("A reset brings a larger quota and counterplay beats constant tapping at the same rate", () => {
  function run(wait) {
    const g = rules(),
      s = g.s;
    let second = false;
    for (let step = 0; step < 5400 && s.phase !== "over"; step++) {
      if (step % 15 === 0 && !(wait && s.burp)) g.tap();
      g.tick(1 / 60);
      if (s.wave === 2 && !second) {
        assert.equal(s.total, 15);
        second = true;
      }
    }
    return s;
  }
  const careful = run(true),
    spam = run(false);
  assert(careful.wave > spam.wave && careful.points > spam.points);
  assert.equal(careful.misses, 0);
  assert(spam.misses > 0);
});
