// Player inputs only. Observe a design assumption even when the test is expected
// to refute it. Do not interpret a counterexample as broken sandbox rules.
import fs from "node:fs";
import path from "node:path";
import { quality } from "../dist/quality.js";
import {
  readRelease,
  summary,
} from "../skills/playx-anything/scripts/evidence.mjs";
import { pathToFileURL } from "node:url";
const hold = (n) => [
  { down: "Space" },
  { tick: n },
  { up: "Space" },
  { tick: 130 },
];
const nap = (n) => [
  { touchDown: [90, 650] },
  { tick: n },
  { touchUp: true },
  { tick: 11 },
  ...(n < 400 ? [{ touch: [290, 650] }] : []),
];
const walk = (ids) => ids.flatMap((n) => [{ tap: "#pad" + n }, { tick: 30 }]);
const reference = (steps, contains) => ({
  id: "reference",
  kind: "reference",
  steps,
  contains,
});
const alternative = (steps, contains) => ({
  id: "alternative",
  kind: "alternative",
  steps,
  contains,
});
const idle = (contains) => ({ id: "idle", kind: "idle", wait: 90, contains });
export const suites = {
  "cloud-post": {
    category: "action",
    claim: "改变蓄力时长影响着陆，等待不发射",
    cases: [
      reference(hold(43), "1 next"),
      alternative(hold(8), "1 miss"),
      idle("1 ready"),
      {
        id: "tapping",
        kind: "repeat",
        steps: [{ key: "Space" }, { tick: 140 }],
        repeat: 3,
        forbid: "next",
      },
    ],
  },
  "pond-lights": {
    category: "puzzle",
    claim: "绕错能遇到死路，回退可以挽救",
    cases: [
      reference(walk([4, 8, 9]), "1 play 9 1"),
      alternative(walk([1, 2, 6, 7, 11, 10, 9, 8, 4]), "1 stuck 4"),
      {
        id: "recover",
        kind: "limited",
        steps: [
          ...walk([1, 2, 6, 7, 11, 10, 9, 8, 4]),
          { tap: "#fork" },
          { tick: 3 },
        ],
        contains: "1 play 0 0 0",
      },
      idle("1 play 0"),
    ],
  },
  nap: {
    category: "life",
    claim: "改变睡觉的时机产生不同下车结果",
    cases: [
      reference(nap(334), "rested"),
      alternative(nap(15), "early"),
      { id: "oversleep", kind: "limited", steps: nap(457), contains: "missed" },
      idle("ready"),
    ],
  },
  "canopy-lock": {
    category: "sandbox",
    claim: "集齐六色必须行走（待证伪的设计假设）",
    cases: [
      reference(
        [
          {
            expect: {
              selector: "body[data-loaded=yes] #state",
              text: "0 0 roam land idle",
            },
          },
          { down: "KeyW" },
          { tick: 46 },
          { up: "KeyW" },
          { tick: 24 },
          { tap: "#dye" },
          { tick: 5 },
        ],
        "0 1 roam land idle 1",
      ),
      {
        id: "teleport",
        kind: "shortcut",
        steps: [5, 3, 2, 0, 1, 4].flatMap((i) => [
          { tap: "#map" },
          { tap: "#place" + i },
          { tick: 2 },
          { tap: "#dye" },
          { tick: 90 },
        ]),
        forbid: "6 roam land idle 0",
      },
      idle("0 0 roam land idle 0"),
    ],
  },
};
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href
) {
  const [root, ...ids] = process.argv.slice(2);
  if (!root)
    throw Error(
      "node evals/probes.mjs <folder-with-release-subfolders> [game-ids...]",
    );
  for (const id of ids.length ? ids : Object.keys(suites)) {
    const dir = path.join(root, id),
      e = readRelease(dir);
    if (
      id !== e.id ||
      !suites[id] ||
      e.variant !== (id === "canopy-lock" ? "valley" : "main")
    )
      throw Error("Mismatched probe target " + id);
    const spec = { ...suites[id], key: e.key };
    const file = path.join(root, id + "-probe.json"),
      dest = path.join(root, id + "-proof");
    fs.writeFileSync(file, JSON.stringify(spec, null, 2), { flag: "wx" });
    await quality(["probe", dir, file, dest], "zh");
    const result = summary(dir, [dest]);
    console.log(id, result.checks.gameplay);
    if (
      result.checks.gameplay.results.some(
        (row) => row.status !== "supported" && row.kind !== "shortcut",
      )
    )
      throw Error("Unexpected player result: " + id);
  }
}
