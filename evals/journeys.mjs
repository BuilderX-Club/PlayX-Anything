// Use only recorded public inputs, including real touch transitions across rotation.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { quality } from "../dist/quality.js";
import {
  readRelease,
  summary,
} from "../skills/playx-anything/scripts/evidence.mjs";
import { reportPage } from "../skills/playx-anything/scripts/quality-report.mjs";
const [root, dest] = process.argv.slice(2);
const capture = (capture) => ({ capture });
const tick = (tick) => ({ tick });
const layout = (...layout) => ({ layout });
const rotate = { resize: [844, 390] };
const frames = ["before", "response", "recovery"];
const journeys = {
  "pond-lights": {
    claim: "A tap moves onto the adjacent lily pad and survives rotation.",
    cases: [
      {
        id: "pond",
        size: [390, 844],
        mobile: true,
        reducedMotion: false,
        steps: [
          tick(10),
          layout("#hint", "#pad4"),
          capture("before"),
          { tap: "#pad4" },
          tick(7),
          capture("response"),
          tick(23),
          capture("recovery"),
          { expect: { selector: "#state", text: "1 play 4" } },
          rotate,
          tick(12),
          layout("#hint", "#undo"),
        ],
        action: {
          subject: "frog",
          trigger: "tap pad 4",
          cue: "launch, arc and landing over the pad",
          frames,
        },
        contains: "1 play 4",
      },
    ],
  },
  "cloud-post": {
    claim: "Cancelling touch leaves the courier ready for a keyboard launch.",
    cases: [
      {
        id: "post",
        size: [390, 844],
        mobile: true,
        reducedMotion: false,
        steps: [
          tick(10),
          layout("#hold", "#retry"),
          { touchDown: "#hold" },
          tick(7),
          { touchCancel: true },
          tick(5),
          { expect: { selector: "#state", text: "1 ready" } },
          rotate,
          tick(15),
          layout("canvas", "#lang", "#sound"),
          { down: "Space" },
          tick(43),
          capture("before"),
          { up: "Space" },
          tick(60),
          capture("response"),
          tick(70),
          capture("recovery"),
        ],
        action: {
          subject: "courier",
          trigger: "release after 43 ticks",
          cue: "charged pose, airborne path, rooftop arrival",
          frames,
        },
        contains: "1 next",
      },
    ],
  },
};
import { Pond, flight } from "./quality.mjs";
import { run } from "../skills/playx-anything/scripts/quality.mjs";
function levelGraph(game, i) {
  const start = "start",
    edges = [],
    goals = [],
    recovery = [];
  if (game === "pond-lights") {
    const pond = new Pond(i);
    function visit(s, p) {
      if (pond.status(p) === "won") goals.push(s);
      for (const k of pond.choices(p)) {
        const next = s + "-" + k;
        edges.push([s, "pad" + k, next]);
        recovery.push([next, s]);
        visit(next, pond.move(p, k).at(-1));
      }
    }
    visit(start, pond.start);
  } else {
    // One choice is a complete charge, release and landing.
    goals.push("won");
    for (let n = 0; n <= 60; n++)
      edges.push([start, "hold" + n, flight(i + 1, n).won ? "won" : "miss"]);
    recovery.push(["miss", start]);
  }
  return {
    id: "level" + (i + 1),
    start,
    edges,
    goals,
    recovery,
    shortcut: [game === "pond-lights" ? "pad1" : "hold0"],
  };
}
const items = [];
for (const [game, data] of Object.entries(journeys)) {
  const dir = path.join(root, game),
    spec = path.join(dest, game + ".json"),
    out = path.join(dest, game);
  fs.mkdirSync(dest, { recursive: true });
  fs.writeFileSync(
    spec,
    JSON.stringify({ ...data, key: readRelease(dir).key }),
  );
  const record = await quality(["journey", dir, spec, out], "zh");
  console.log(game, JSON.stringify(record.result.results));
  const graphFile = out + "-graph.json",
    graphOut = out + "-analysis";
  fs.writeFileSync(
    graphFile,
    JSON.stringify({
      key: readRelease(dir).key,
      claim:
        game === "pond-lights"
          ? "从初始荷叶到莲花，失误后需要撤销几次"
          : "0–60 拍离散蓄力中，可成功落地的时长数量",
      levels: Array.from({ length: game === "pond-lights" ? 3 : 2 }, (_, i) =>
        levelGraph(game, i),
      ),
    }),
  );
  const analysis = run(["design", dir, graphFile, graphOut]);
  assert.equal(analysis.result.status, "observed");
  assert(analysis.result.levels.every((l) => l.recovery.unresolved === 0));
  items.push(summary(dir, [out, graphOut]));
  assert.equal(record.result.status, "supported");
}
fs.writeFileSync(path.join(dest, "index.html"), reportPage(items, "zh"));
