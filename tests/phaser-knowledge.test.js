import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  query,
  suggest,
  topics,
  version,
} from "../skills/playx-anything/scripts/phaser.mjs";
import { decide } from "../skills/playx-anything/scripts/engine.mjs";
import { route } from "../skills/playx-anything/scripts/routing.mjs";
import { auditPhaser } from "../dist/author.js";
const ids = (q) => suggest(q).topics.map((t) => t.id);
test("Every installed Phaser guide is discoverable, pinned and read as data under a single host entry", () => {
  const guides = topics();
  assert.equal(guides.length, 33);
  const root = "skills/playx-anything";
  assert.equal(
    JSON.parse(fs.readFileSync("package.json")).devDependencies.phaser,
    version,
  );
  assert.deepEqual(
    fs
      .readdirSync(root, { recursive: true })
      .filter((f) => path.basename(f) === "SKILL.md"),
    ["SKILL.md"],
  );
  for (const g of guides) {
    assert.equal(ids(g.id)[0], "phaser4-core");
    assert(ids(g.id).includes(g.id), g.id);
    const contents = query(["read", g.id]);
    assert(contents.includes(g.advice) && contents.includes(g.verify));
    assert(!contents.includes("../" + g.id + "/SKILL.md)"));
    assert(!/\]\((?!https:\/\/)[^)]*SKILL\.md\)/.test(contents));
  }
  assert.deepEqual(
    guides.filter((t) => t.profile === "excluded").map((t) => t.id),
    ["physics-matter", "world3d"],
  );
  const section = query(["read", "tweens", "Gotchas"]);
  assert(section.includes("## Gotchas") && !section.includes("## Quick start"));
  assert.throws(() => query(["read", "../secrets"]));
  assert.throws(() => query(["read", "tweens", "nonexistent"]));
});
test("Reference advice stays bounded, bilingual and separate from edit authority", () => {
  const cases = [
    [
      "我之前有一款 Phaser 的 2D 横版游戏，想让角色长按蓄力后跳起来，镜头要跟随，落地时发光。手机没 WebGL 也能玩。另一个人建议直接换 Pixi，你会怎么做？这次只做评审。",
      [
        "physics-arcade",
        "input-keyboard-mouse-touch",
        "cameras",
        "filters-and-postfx",
      ],
    ],
    [
      "横版跳跃，长按蓄力，镜头跟随，落地发光",
      [
        "physics-arcade",
        "input-keyboard-mouse-touch",
        "cameras",
        "filters-and-postfx",
      ],
    ],
    [
      "Touch, atlas, animations, camera zoom",
      [
        "input-keyboard-mouse-touch",
        "sprites-and-images",
        "animations",
        "cameras",
      ],
    ],
    [
      "发光、遮罩、灯光、着色器",
      [
        "filters-and-postfx",
        "masks-and-stencils",
        "lighting",
        "custom-rendering",
      ],
    ],
    ["Phaser 3 preFX setPipeline 迁移", ["v3-to-v4-migration"]],
    [
      "Matter.js world3D 粒子音效物理动作地图碰撞场景角色",
      ["physics-matter", "world3d"],
    ],
    ["animated tilemaps and collisions", ["tilemaps", "physics-arcade"]],
    ["旋转刚体和物理关节", ["physics-matter"]],
    ["场景切换重开监听重复触发", ["scenes", "events-system"]],
  ];
  for (const [text, required] of cases) {
    const hit = ids(text);
    assert(hit.length <= 6);
    for (const k of required) assert(hit.includes(k), text + " -> " + k);
  }
  const a = route("只评审 Phaser 4 的 World3D 和 Matter，不改代码");
  assert(a.reviewOnly && !a.allowed.includes("build"));
  assert(
    a.phaser.excluded.includes("world3d") &&
      a.phaser.excluded.includes("physics-matter"),
  );
  assert(!route("做一个 Three.js 三维城市游戏").phaser);
  assert(!route("只要三个游戏创意").phaser);
  assert.equal(route("做一款2D横版游戏").engine.choice, "phaser");
});
test("Renderer decision respects work in place, unsupported capabilities, delegation and unknown constraints", () => {
  assert.equal(decide({ scene: "2d" }).choice, "phaser");
  assert.equal(decide({ scene: "spatial" }).choice, "three");
  assert.equal(decide({ scene: "toy" }).choice, "canvas");
  assert.equal(decide({ scene: "2d", existing: "pixi" }).status, "preserve");
  assert.equal(decide({ scene: "2d", needsPixi: true }).status, "experiment");
  const change = decide({ existing: "phaser", requested: "pixi" });
  assert.equal(change.choice, "phaser");
  assert.equal(change.status, "tradeoff");
  assert.equal(change.publicationAuthorized, false);
  assert.equal(decide({}).status, "inspect");
  assert.equal(decide({ scene: "2d", rotatedBodies: true }).status, "tradeoff");
  assert.equal(
    decide({ requiresGPU: true, canvasFallback: true, delegated: true }).next,
    "check-baseline-first",
  );
  assert.equal(
    decide({ hybrid: true }).next,
    "explain-player-impact-and-confirm",
  );
  assert.throws(() => decide({ existing: "not-a-profile" }));
  assert.throws(() => decide({ hybrid: "false" }));
});
test("Typed audit follows a nested Scene, rejects missing components and ignores unrelated names", (t) => {
  const dir = fs.mkdtempSync(path.resolve("out", "engine check "));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "game.ts");
  fs.writeFileSync(
    file,
    'import {Level} from "./level"; import P from "phaser"; new P.Game({scene:Level,physics:{default:"matter"}})',
  );
  fs.writeFileSync(
    path.join(dir, "level.ts"),
    'import P from "phaser"; export class Level extends P.Scene {create(){this.matter.add.circle(2,3,4); this.add.world3D(); this.load.image("a","bird.png");this.tweens.add({targets:this,alpha:0});this.add.image(0,0,"a").preFX.addGlow()}}',
  );
  const bad = spawnSync(process.execPath, ["cli.js", "phaser", "audit", file], {
    encoding: "utf8",
  });
  assert.equal(bad.status, 1);
  const result = JSON.parse(bad.stdout);
  assert.equal(result.findings.filter((f) => f.level === "excluded").length, 3);
  assert(
    result.findings.some(
      (f) => f.topic === "world3d" && f.file.endsWith("level.ts"),
    ),
  );
  assert(
    result.topics.includes("tweens") &&
      result.topics.includes("loading-assets") &&
      result.topics.includes("v3-to-v4-migration"),
  );
  fs.writeFileSync(
    file,
    'import P from "phaser"; const obj={world3D(){},matter:2, setTintFill(){}}; obj.world3D(); obj.setTintFill(); new P.Game({physics:{default:"arcade"}})',
  );
  assert.deepEqual(auditPhaser(file).findings, []);
});
test("Two unrelated current author entries pass the offline scope checks", () => {
  for (const file of [
    "examples/cloud-post/game.ts",
    "examples/pond-lights/game.ts",
  ]) {
    const result = auditPhaser(file);
    assert.deepEqual(result.errors, []);
    assert(!result.findings.some((f) => f.level === "excluded"));
  }
});

test("Creation hints stay narrow and never reopen a repair or a review", () => {
  for (const [brief, choice, status = "production"] of [
    ["做一个地铁上打盹的小游戏", "phaser"],
    ["做一款双客经营游戏，500个精灵", "phaser"],
    ["做一款2D地图探索游戏，镜头跟随", "phaser"],
    ["做一款3D城市漫游游戏", "three"],
    ["做一个可以走进去的雪夜灯塔游戏", "three"],
    ["build a first-person game in a drowned library", "three"],
    ["做一个能走进去的手绘2D小店游戏", null, "inspect"],
    ["做一款走迷宫的游戏", "phaser"],
    ["build a game where the first person to ring the bell wins", "phaser"],
    ["做一款单手势玩具游戏", "canvas"],
    ["做一款单手势玩具游戏，需要物理碰撞", "phaser"],
    ["用 Eva.js 做一个2D游戏", "eva", "experiment"],
    ["用 melonJS 做一款地图游戏", "melonjs", "experiment"],
    ["build a community game", "phaser"],
    ["做一款游戏，必须复用 PixiJS 插件", "pixi", "experiment"],
    ["做一款游戏，不用 Phaser", null, "inspect"],
    ["做一款游戏，用 Phaser 或 Eva.js", null, "inspect"],
    ["做一款游戏，3D城市场景，没有 WebGL 也要玩", "three", "tradeoff"],
    ["做一款游戏，需要旋转刚体", "phaser", "tradeoff"],
    ["做一款游戏，需要 WebGPU", null, "inspect"],
  ]) {
    const r = route(brief);
    assert.equal(r.engine?.choice, choice, brief);
    assert.equal(r.engine?.status, status, brief);
    assert.equal(r.publicationAuthorized, false);
    if (status !== "production")
      assert.deepEqual(r.references, ["references/engines.md"]);
    if (r.phaser) assert(r.phaser.topics.length <= 1);
  }
  for (const brief of [
    "只评审这个游戏",
    "只要创意",
    "继续做一个游戏",
    "用现有游戏做一个新关卡游戏",
    "只改角色",
    "只做离线交付",
  ])
    assert(!route(brief).engine, brief);
  const plain = route("做一个地铁游戏");
  assert.equal(plain.engine.start, "TypeScript starter");
  assert.deepEqual(plain.references, ["references/start.md"]);
  assert.deepEqual(route("做一款3D城市漫游游戏").references, ["references/three.md"]);
  assert.deepEqual(route("做一款单手势玩具游戏").references, ["references/build.md"]);
  assert.equal(decide({ existing: "eva", scene: "2d" }).status, "preserve");
  assert.equal(
    decide({ existing: "three", canvasFallback: true }).status,
    "tradeoff",
  );
});

test("Cold-start reading has a small dependency-free byte guard", () => {
  const root = "skills/playx-anything/";
  const entry = fs.readFileSync(root + "SKILL.md", "utf8");
  // The whole file counts. A section of a longer guide gets read with the guide.
  const recipe = fs.readFileSync(root + "references/start.md", "utf8");
  assert.match(entry, /read only \[start\.md\]\(references\/start\.md\)/);
  assert.match(recipe, /playx create story/);
  assert(Buffer.byteLength(entry) <= 5800);
  assert(Buffer.byteLength(entry + recipe) <= 7100);
  // The same for 3D. One short file of its own, and nothing sends a 2D game there.
  const space = fs.readFileSync(root + "references/three.md", "utf8");
  assert.match(entry, /Three\.js: read only \[three\.md\]\(references\/three\.md\)/);
  assert(!recipe.includes("three.md"));
  assert(Buffer.byteLength(space) <= 5200);
  // The shelf behind them stays the same size. A new chapter takes the place of an old one.
  const shelf = fs
    .readdirSync(root + "references")
    .filter((f) => f.endsWith(".md"))
    .reduce((n, f) => n + fs.statSync(root + "references/" + f).size, 0);
  assert(shelf <= 180_000, "The guides weigh " + shelf + " bytes. Merge or cut before adding");
});
