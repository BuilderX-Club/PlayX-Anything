import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { unzipSync } from "fflate";
import { checkParts, compileGame, sourceArchive } from "../dist/author.js";
import { breakdown } from "../dist/breakdown.js";
import { partBuilder } from "../dist/breakdown/build.js";
import {
  moment,
  quote,
  readShots,
  timeline,
  trim,
} from "../dist/breakdown/shots.js";
import { help } from "../dist/help.js";
import { inspect, readInput } from "../src/core.js";
import { seal } from "../src/offline.js";
import { encoder } from "../src/promo.js";
import { recorder } from "../src/trailer.js";

const pond = "examples/pond-lights/";
const read = (f) => fs.readFileSync(f, "utf8");
const source = `const a = 1;
  ring(6, 2.45, 6);
const low = x-.5;
  ring(6, 2.45, 6);
const fog = -0.5 + 1e-3;
`;
const shot = (code, text, after) => ({
  code: [code].flat(),
  number: { text, ...(after && { after }), from: 0, to: 2 },
});
function folder(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "playx-breakdown-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("Code on screen is the file's own, or the command names the file and what it wanted", () => {
  const q = (...a) => quote("tree.ts", source, shot(...a));
  const found = q(["const low = x-.5;", "ring(6, 2.45, 6);"], "6", "ring(");
  assert.equal(found.line, 3);
  assert.deepEqual(found.rows, [
    { line: 3, text: "const low = x-.5;" },
    { line: 4, text: "  ring(6, 2.45, 6);" },
  ]);
  assert.deepEqual(found.lit, { row: 1, from: 7, to: 8 });
  // Only the fourth line changes.
  assert.equal(found.put("9"), source.replace(/(x-\.5;\n {2}ring\()6/, "$19"));
  assert.throws(
    () => q("ring(7, 2.45, 6);", "7"),
    /tree\.ts does not have these lines:\n {2}ring\(7, 2\.45, 6\);\nClosest is line 2:\n {2}ring\(6/,
  );
  // The first line is right and the next one is not.
  assert.throws(
    () => q(["const a = 1;", "ring(5, 2.45, 6);"], "5"),
    /Closest is line 2:/,
  );
  assert.throws(
    () => q("ring(6, 2.45, 6);", "2.45"),
    /tree\.ts has these lines 2 times, at 2, 4\. Quote a neighbouring line too/,
  );
  assert.throws(
    () => q(["const a = 1;", "ring(6, 2.45, 6);"], "6"),
    /has the number 6 2 times\. Say what stands before it in number\.after/,
  );
  assert.throws(() => q("const a = 1;", "2"), /tree\.ts:1 has no number 2 in/);
  // Part of another number is not the number.
  assert.throws(() => q("const low = x-.5;", "5"), /has no number 5/);
});

test("A new number leaves valid code, and Windows line ends are not a difference", () => {
  const low = quote("a.ts", source, shot("const low = x-.5;", ".5"));
  assert.match(low.put("-.25"), /x-\(-\.25\);/);
  const fog = quote("a.ts", source, shot("const fog = -0.5 + 1e-3;", "-0.5"));
  assert.match(fog.put("-0.75"), /fog = -0\.75 \+/);
  assert.match(fog.put("0.75"), /fog = 0\.75 \+/);
  const win = quote(
    "a.ts",
    source.replaceAll("\n", "\r\n"),
    shot("const low = x-.5;", ".5"),
  );
  assert.equal(win.put(".5"), source);
});

test("Every shot ends on the number in the code", () => {
  const run = (text, from, to, seconds) =>
    timeline({ number: { text, from, to }, seconds });
  const up = run("0.64", 0.06, 0.64);
  assert.equal(up.length, 180);
  assert.equal(up[0], "0.06");
  assert.equal(up.at(-1), "0.64");
  // Going somewhere else, it stays there for a while and comes home.
  const away = run("0.39", 1, 0.05, 4);
  assert.equal(away.length, 120);
  assert(away.filter((v) => v === "0.05").length > 8);
  assert.equal(away.at(-1), "0.39");
  // A count has no halves. A shader number keeps its bare point.
  assert.deepEqual([...new Set(run("6", 0, 6))], [..."0123456"]);
  assert.deepEqual([...new Set(run(".95", 0, 0.95))].at(0), ".00");
  assert.equal(run("1", 1.5, 1).at(-1), "1");
});

test("A very long line is cut around its number", () => {
  const text = "a".repeat(200) + " 42 " + "b".repeat(200);
  const { rows, lit } = trim([{ line: 1, text }], {
    row: 0,
    from: 201,
    to: 203,
  });
  assert(rows[0].text.length <= 122);
  assert.equal(rows[0].text.slice(lit.from, lit.to), "42");
  const short = [{ line: 1, text: "x = 42" }];
  assert.deepEqual(trim(short, { row: 0, from: 4, to: 6 }).rows, short);
});

test("The shot list says which shot is wrong and which languages are whole", () => {
  const good = JSON.parse(read(pond + "breakdown.json")).shots;
  assert.deepEqual(readShots({ shots: good }).langs, ["zh", "en"]);
  const only = structuredClone(good);
  delete only[1].caption.zh;
  assert.deepEqual(readShots({ shots: only }).langs, ["en"]);
  delete only[0].caption.en;
  assert.throws(() => readShots({ shots: only }), /one whole language/);
  const bad = (change) => () => {
    const shots = structuredClone(good);
    change(shots);
    readShots({ shots });
  };
  assert.throws(
    bad((s) => (s[1].mark.kind = "circle")),
    /shots\.1\.mark\.kind/,
  );
  assert.throws(
    bad((s) => (s[0].file = "../secret.ts")),
    /shots\.0\.file/,
  );
  assert.throws(
    bad((s) => (s[0].number.to = s[0].number.from)),
    /are the same/,
  );
  assert.throws(
    bad((s) => delete s[2].reveal.to),
    /shots\.2\.reveal\.to/,
  );
});

test("A reveal finds its pictures by the clock of the replay", () => {
  const steps = [
    { tick: 30 },
    { capture: "hall" },
    { tick: 10 },
    { key: "Space" },
    { film: { name: "world", ticks: 300, shots: 3 } },
  ];
  assert.deepEqual(moment(steps, "hall"), { tick: 30, input: 40 });
  assert.deepEqual(moment(steps, "world-2"), { tick: 240, input: Infinity });
  assert.throws(() => moment(steps, "end"), /hall, world-1, world-2, world-3/);
});

test("The film shares the trailer's recorder and encoder without changing the trailer", () => {
  const plan = { fixedClock: true, steps: [{ tick: 30 }] };
  // Its own cuts need no FFmpeg, so stills work without it.
  const old = process.env.PATH;
  process.env.PATH = "";
  try {
    assert.equal(
      recorder({ ...plan, steps: [{ key: "a" }, ...plan.steps] }),
      undefined,
    );
    assert(
      recorder(plan, {
        cuts: [{ from: 0, to: 20, step: 0 }],
        every: 2,
        hold: 1,
      }),
    );
  } finally {
    process.env.PATH = old;
  }
  const args = encoder({ rate: 20, codec: "mjpeg" });
  assert.equal(args.at(-1), "pipe:1");
  assert(args.includes("frag_keyframe+empty_moov"));
  assert(
    encoder({ rate: 30, codec: "mjpeg", out: "a.mp4" }).includes("+faststart"),
  );
});

test("The example in the help is a real shot list for a real file", () => {
  for (const lang of ["en", "zh"]) {
    const screen = help("breakdown", lang);
    const list = readShots(
      JSON.parse(screen.match(/^ {2}(\{"shots"[\s\S]*?\]\})$/m)[1]),
    );
    for (const s of list.shots)
      if ("file" in s) assert(quote(s.file, read(pond + s.file), s));
    for (const word of [
      "arrow",
      "plane",
      "curve",
      "slider",
      "count",
      "--quick",
    ])
      assert(screen.includes(word), word);
  }
  assert.match(help("breakdown", "zh"), /拆解片/);
});

test("The number reaches the part through the game's own file", async () => {
  const [reach] = readShots(JSON.parse(read(pond + "breakdown.json"))).shots;
  const { put } = quote(reach.file, read(pond + reach.file), reach);
  const used = new Set();
  const job = await partBuilder(path.resolve(pond), used, reach.file, put);
  try {
    // Asks the built rule itself which pads one tap reaches from the third row.
    const ask = async (value) => {
      let parts;
      const pen = new Proxy(
        {},
        { get: () => () => ({ addColorStop() {} }), set: () => true },
      );
      new Function("window", await job.script(value))({
        playxFilm: { load: (p) => (parts = p) },
      });
      const canvas = { getContext: () => pen };
      const part = parts.reach({
        canvas,
        width: 600,
        height: 600,
        number: Number(value),
      });
      return part.marks.reach().map((p) => p.map(Math.round).join());
    };
    assert.deepEqual(await ask("1"), [
      "367,233",
      "233,367",
      "501,367",
      "367,501",
    ]);
    assert.deepEqual(await ask("2"), ["367,99", "501,233", "99,367"]);
  } finally {
    await job.done();
  }
  assert.equal(used.size, 0);
  // A file that no part uses cannot move a picture.
  const idle = await partBuilder(
    path.resolve(pond),
    used,
    "messages.ts",
    () => "",
  );
  try {
    await assert.rejects(
      idle.script("1"),
      /breakdown\.ts never uses messages\.ts/,
    );
  } finally {
    await idle.done();
  }
});

test("Nothing of the film is in the player, the ZIP, the source or the starter", async () => {
  const marks =
    /playx\/breakdown|playxFilm|breakdown\.(ts|json)|class Asked|One tap reaches the pads/;
  // The words are in the files that make the film, so their absence means something.
  assert.match(read(pond + "breakdown.ts"), marks);
  assert.match(read(pond + "breakdown.json"), marks);
  const plan = JSON.parse(read(pond + "offline.json"));
  const game = await compileGame(pond + "game.ts");
  const { html } = game;
  const sealed = seal(inspect(readInput("index.html", Buffer.from(html))));
  const files = {
    "index.html": Buffer.from(html),
    ...Object.fromEntries(readInput("game.zip", sealed.archive)),
    ...Object.fromEntries(
      Object.entries(unzipSync(sourceArchive(game, plan))).map(([k, v]) => [
        "source/" + k,
        v,
      ]),
    ),
  };
  for (const f of fs.readdirSync("dist/phaser/starters", { recursive: true }))
    if (/\.(ts|json|html)$/.test(f))
      files["starter/" + f.replaceAll(path.sep, "/")] = fs.readFileSync(
        path.join("dist/phaser/starters", f),
      );
  assert(files["source/rules.ts"] && files["starter/pond-lights/rules.ts"]);
  for (const [name, data] of Object.entries(files)) {
    assert(!/breakdown/.test(name), name);
    assert.doesNotMatch(Buffer.from(data).toString(), marks, name);
  }
});

test("A game that imports its own breakdown does not build", async (t) => {
  const dir = folder(t);
  fs.cpSync("dist/phaser/starters/pond-lights", dir, { recursive: true });
  for (const f of ["breakdown.ts", "breakdown.json"])
    fs.copyFileSync(pond + f, path.join(dir, f));
  const entry = path.join(dir, "game.ts");
  assert(await compileGame(entry));
  checkParts(path.join(dir, "breakdown.ts"));
  // So does the example in the guide.
  const [, guide] = read(
    "skills/playx-anything/references/production.md",
  ).match(/```ts\n(import type \{ Parts \}[\s\S]*?)```/);
  fs.writeFileSync(path.join(dir, "guide.ts"), guide);
  checkParts(path.join(dir, "guide.ts"));
  fs.appendFileSync(
    entry,
    '\nimport { parts } from "./breakdown";\nconsole.log(parts);\n',
  );
  await assert.rejects(compileGame(entry), /playx\/breakdown/);
});

test("What is missing is said before anything slow starts", async (t) => {
  const dir = folder(t),
    out = path.join(dir, "film"),
    entry = path.join(dir, "game.ts"),
    parts = path.join(dir, "breakdown.ts");
  fs.cpSync("dist/phaser/starters/pond-lights", dir, { recursive: true });
  const film = (options) => breakdown(entry, out, { quick: true, ...options });
  await assert.rejects(
    film(),
    /Missing the shot list: .*playx breakdown --help/,
  );
  const list = JSON.parse(read(pond + "breakdown.json"));
  const write = () =>
    fs.writeFileSync(path.join(dir, "breakdown.json"), JSON.stringify(list));
  write();
  await assert.rejects(film(), /Missing the parts to show/);
  fs.copyFileSync(pond + "breakdown.ts", parts);
  await assert.rejects(film(), /A reveal plays offline\.json with fixedClock/);
  const plan = JSON.parse(read(pond + "offline.json"));
  list.shots[2].reveal = { from: "leap", to: "win" };
  write();
  await assert.rejects(film({ plan }), /win comes 927 ticks after leap/);
  list.shots.pop();
  // The game moved on and the list did not.
  const rules = path.join(dir, "paint.ts");
  fs.writeFileSync(
    rules,
    read(rules).replace("complete ? 1 : 0.39", "complete ? 1 : 0.42"),
  );
  write();
  await assert.rejects(
    film(),
    /paint\.ts does not have these lines:[\s\S]*0\.39[\s\S]*Closest is line 265:[\s\S]*0\.42/,
  );
  fs.writeFileSync(parts, "export const parts = { reach: 3 };");
  list.shots.pop();
  write();
  await assert.rejects(film(), /number.*not assignable/);
  assert(!fs.existsSync(out));
});
