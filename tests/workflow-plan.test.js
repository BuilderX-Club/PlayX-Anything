import test from "node:test";
import assert from "node:assert/strict";
import { firstResult, gaps, promoFaults, sizePlans, sizes } from "../dist/verify.js";
import { compose } from "../dist/draft.js";
import { reviewPlan } from "../src/offline.js";

const say = (text, extra) => ({ expect: { selector: "#state", text, ...extra } });
const base = { size: [390, 844], mobile: true, fixedClock: true };
test("A quick check ends at the first result and never leaves a finger down", () => {
  const steps = [
    say("0"),
    { touchDown: [9, 9] },
    { tick: 4 },
    say("held"),
    { touchUp: true },
    say("1"),
    { key: "r" },
    say("0"),
  ];
  assert.equal(firstResult(steps), 6);
  assert.equal(firstResult(steps, 6), 8);
  assert.throws(() => firstResult([say("0"), { tick: 3 }]), /input followed/);
  const { start, sized, rotation } = sizePlans({ ...base, steps });
  assert.deepEqual(
    sized.map((p) => p.size),
    sizes,
  );
  assert.deepEqual(
    rotation.steps.flatMap((s) => (s.resize ? [s.resize] : [])),
    [...sizes, [390, 844]],
  );
  for (const plan of [start, ...sized, rotation]) reviewPlan(plan);
});
test("A full check names what the replay has not proved, and accepts a stated reason", () => {
  const steps = [{ touch: [9, 9] }, say("1", { proves: "success" })];
  assert.deepEqual(gaps({ steps }), ["contrast", "reset"]);
  assert.deepEqual(
    gaps({ steps, without: { reset: "An endless toy", contrast: "One path" } }),
    [],
  );
  assert.throws(() => gaps({ steps, without: { reset: " " } }), /without/);
  assert.throws(() => gaps({ steps, without: { score: "none" } }), /without/);
  assert.throws(
    () => reviewPlan({ ...base, steps: [steps[0], say("1", { proves: "fun" })] }),
    /proves/,
  );
});
test("Layout and rotation are ordinary replay steps", () => {
  const plan = (step) => ({ ...base, steps: [{ touch: [9, 9] }, say("1"), step] });
  reviewPlan(plan({ layout: true }));
  reviewPlan(plan({ layout: ["#undo"] }));
  reviewPlan(plan({ resize: [844, 390] }));
  assert.throws(() => reviewPlan(plan({ layout: [] })), /layout/);
  assert.throws(() => reviewPlan(plan({ resize: [10, 390] })), /resize/);
});
test("Promo faults cover the archive, card sizes, main picture and clip", () => {
  const png = (w, h) => {
    const b = Buffer.alloc(24);
    b.writeUInt32BE(w, 16);
    b.writeUInt32BE(h, 20);
    return b;
  };
  const kit = (picture, sha256 = "a") => ({
    "share.png": png(1200, 630),
    "story.png": png(1080, 1920),
    "manifest.json": JSON.stringify({ sha256, hero: "hit", picture }),
  });
  const good = {
    hero: 0.2,
    clip: { turn: 0.1, blankStart: false, blankEnd: false },
  };
  assert.deepEqual(promoFaults(kit(good), "a"), []);
  assert.match(promoFaults(kit(good), "b").join(), /another ZIP/);
  assert.match(promoFaults(kit({ hero: 0 }), "a").join(), /opening screen/);
  const clip = { turn: 0, blankStart: true, blankEnd: true };
  assert.equal(promoFaults(kit({ hero: 1, clip }), "a").length, 3);
  // A pause before a move is a choice. A shot without any move is a fault.
  const shots = [
    { still: 1.75, frozen: false },
    { still: 0.65, frozen: true },
  ];
  const still = { ...good.clip, blankWithin: true, shots };
  const found = promoFaults(kit({ ...good, clip: still }), "a");
  assert.equal(found.length, 2);
  assert.match(found[0], /goes blank/);
  assert.match(found[1], /Shot 2 .* frozen for 0\.65 s/);
  assert.match(
    promoFaults({ ...kit(good), "share.png": png(1, 1) }, "a").join(),
    /share\.png/,
  );
  assert.deepEqual(promoFaults(undefined, "a"), ["No promo kit was made"]);
});
test("A draft keeps only observed changes, and its careful form repeats the whole visit", () => {
  const seen = {
    selector: "#state",
    first: "0",
    title: "灯",
    lang: "zh-CN",
    description: "",
    found: [
      { step: { touch: [1, 2] }, text: "1", skipped: [{ key: "Enter" }] },
      { step: { key: "Space" }, text: "2", skipped: [] },
    ],
    reset: { key: "r" },
  };
  const plan = compose(seen, base);
  reviewPlan(plan);
  assert(!JSON.stringify(plan).includes("Enter"));
  assert.equal(plan.steps.at(-1).expect.proves, "reset");
  assert(!JSON.stringify(plan).includes("success"));
  assert.equal(plan.promo.lang, "zh");
  assert.equal(plan.promo.hook, undefined);
  const careful = compose(seen, base, true);
  reviewPlan(careful);
  assert(JSON.stringify(careful).includes("Enter"));
});
