import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { transition as step } from "../skills/playx-anything/scripts/session.mjs";
import { schedule } from "../examples/harbor/planner.js";
const ideas = JSON.parse(fs.readFileSync("examples/harbor/ideas.json"));
const start = () => step(null, ["init", "project", "Use my timetable"]);
const offer = (s, p) => step(s, ["offer"], p);
const pick = (s, id = "ferry") =>
  step(s, ["choose", String(s.revision), id, "test reply"]);
test("Project mapping, distinct verbs and hard stop until a valid choice", () => {
  for (const k of ["source", "boundary", "simulate", "omit", "keep", "rule"]) {
    let p = structuredClone(ideas);
    delete p.mapping[k];
    assert.throws(() => offer(start(), p), new RegExp(k));
  }
  for (const k of ["verb", "choice"]) {
    let p = structuredClone(ideas);
    p.options[1][k] = p.options[0][k].toUpperCase() + "!";
    assert.throws(() => offer(start(), p), /Different/);
  }
  let s = offer(start(), ideas);
  assert.throws(() => offer(s, ideas), /Rewind/);
  assert.throws(() => pick(s, "made-up"));
  assert.throws(() => step(s, ["choose", "1", "ferry", ""]));
  assert.throws(() => step(s, ["choose", "0", "ferry", "OK"]));
  assert.equal(pick(s).stage, "rules");
});
test("Approval path and rewind discard only dependent decisions", () => {
  const drafts = [
    {
      stage: "rules",
      options: [
        {
          id: "a",
          loop: "route",
          input: "tap",
          feedback: "clock",
          end: "pier",
          retry: "restart",
          counterexample: "late",
          test: "threshold",
        },
      ],
    },
    {
      stage: "prototype",
      options: [
        {
          id: "a",
          build: "examples/harbor/index.html",
          observation: "works",
          uncertainty: "interest",
        },
      ],
    },
    {
      stage: "art",
      options: [
        {
          id: "a",
          title: "a",
          direction: "lit",
          readability: "check",
          preview: "examples/harbor/index.html",
        },
        {
          id: "b",
          title: "b",
          direction: "cool",
          readability: "check",
          preview: "examples/harbor/game.html",
        },
      ],
    },
    {
      stage: "final",
      options: [
        {
          id: "a",
          build: "examples/harbor/index.html",
          observation: "seen",
          limits: "offline",
        },
      ],
    },
  ];
  let s = pick(offer(start(), ideas));
  for (const p of drafts) s = pick(offer(s, p), "a");
  assert.equal(s.stage, "done");
  s = step(s, ["rewind", "rules", "Prefer negotiation"]);
  assert.equal(s.decisions.length, 1);
  assert.equal(s.history[0].invalidated.length, 4);
  assert.equal(s.feedback, "Prefer negotiation");
  assert.throws(() => offer(s, drafts[2]), /rules/);
});
test("Changed file invalidates its review", () => {
  const temp = fs.mkdtempSync("test-artifact-");
  try {
    const build = temp + "/index.html";
    fs.writeFileSync(build, "first");
    const s = offer(
      { ...start(), stage: "prototype" },
      {
        stage: "prototype",
        options: [{ id: "a", build, observation: "ok", uncertainty: "tbd" }],
      },
    );
    fs.writeFileSync(build, "second");
    assert.throws(() => pick(s, "a"), /changed/);
  } finally {
    fs.rmSync(temp, { recursive: true });
  }
});
test("All sixteen routes, cutoff and greedy policy", () => {
  const outcomes = Array.from({ length: 16 }, (_, n) =>
    schedule([1, 2, 4, 8].map((mask) => !!(n & mask))),
  );
  assert.deepEqual(outcomes[6], { elapsed: 30, sights: 9, onTime: true });
  assert.equal(outcomes[7].onTime, false);
  assert.deepEqual(
    outcomes.filter((o) => o.onTime && o.sights >= 9),
    [outcomes[6]],
  );
  assert.equal(outcomes[0].sights, 0);
  assert.equal(outcomes[15].onTime, false);
  assert.deepEqual(schedule([false, true, true, true]), {
    elapsed: 33,
    sights: 10,
    onTime: false,
  });
  assert.deepEqual(schedule([true, true, false, true]), {
    elapsed: 31,
    sights: 8,
    onTime: false,
  });
});
test("A decided brief is respected without requiring fictitious alternatives", () => {
  const s = step(null, ["init", "idea", "I want to make the ferry route"]);
  const p = { stage: "idea", options: [ideas.options[0]] };
  assert.throws(() => offer(s, p), /alternatives/);
  assert.equal(pick(offer(s, { ...p, fixed: s.brief })).stage, "rules");
});
test("Source mode preserves a meme as a mechanic and requires distinct bindings", () => {
  const s = step(null, [
    "init",
    "source",
    "The printer jams whenever I am in a hurry",
  ]);
  const example = structuredClone(ideas);
  delete example.mapping;
  assert.throws(() => offer(s, example), /anchor/);
  example.mapping = {
    anchor: "paper",
    tension: "speed builds heat",
    payoff: "hurry costs more",
  };
  example.options[1].binding = example.options[0].binding;
  assert.throws(() => offer(s, example), /binding/);
});
