#!/usr/bin/env node
import { withLicense } from "./attribution.mjs";
import { realpathSync } from "node:fs";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { makeForm, rgb } from "../assets/forms.js";
import { glb } from "../assets/glb.js";
import { createWorld } from "../assets/world.js";
import { buildScene } from "../assets/display.js";
function load(file) {
  return fs.readFileSync(new URL("../assets/" + file, import.meta.url), "utf8");
}
function source(name) {
  // Bundle our own flat, named modules only. Recipe data never becomes JS source.
  const body = load(name + ".js").replace(
    /^import\s+\{[^}]+\}\s+from\s+['"][^'"]+['"];?\s*/gm,
    "",
  );
  const names = [...body.matchAll(/^export (?:const|function) (\w+)/gm)].map(
    (m) => m[1],
  );
  if (!names.length) throw Error("Empty built-in module " + name);
  const fields = names.join(",");
  return (
    "const {" +
    fields +
    "}=(()=>{\n" +
    body.replace(/^export /gm, "") +
    "\nreturn {" +
    fields +
    "};})();\n"
  );
}
function data(value) {
  return (
    "JSON.parse(" +
    JSON.stringify(JSON.stringify(value)).replaceAll("<", "\\u003c") +
    ")"
  );
}
// Neutral blocks for early testing. Finished art stays in the caller's recipe.
export function resolve(input) {
  const spec = structuredClone(input);
  spec.models ??= {};
  spec.looks ??= [
    { id: "study", name: "灰盒", description: "测试空间、交互和遮挡。" },
  ];
  for (const v of spec.looks) {
    v.accent ??= "#ffbc49";
    v.materials = {
      ground: { color: "#56707d", pattern: 1 },
      marker: { color: v.accent, glow: 0.7 },
      base: "#345263",
      neutral: "#b9c6c9",
      ...v.materials,
    };
  }
  const s = spec.scene;
  if (!s) return spec;
  spec.intro ??= s.objectives?.map((o) => o.title).join(" · ");
  s.floor ??= "ground";
  s.tool ??= { mode: "observe" };
  const fallback = (o, key, parts) => {
    if (o.model) return;
    o.model = key;
    spec.models[key] ??= parts;
  };
  for (const [i, o] of (s.objects || []).entries()) {
    if (!o.model && o.block)
      fallback(o, "wall" + i, [
        { mat: "neutral", at: [0, o.block[1] / 2, 0], size: o.block },
      ]);
  }
  for (const o of s.objectives || [])
    if (o.at)
      fallback(o, "beacon", [
        {
          mat: "base",
          shape: "cylinder",
          size: [0.56, 0.84, 0.56],
          at: [0, 0.42, 0],
        },
        {
          mat: "marker",
          shape: "ball",
          size: [0.56, 0.56, 0.56],
          at: [0, 1.18, 0],
        },
      ]);
  for (const a of Object.values(s.actors || {}))
    fallback(a, "bot", [
      {
        mat: "base",
        shape: "ball",
        size: [0.94, 0.94, 0.94],
        at: [0, 0.72, 0],
      },
      { mat: "marker", size: [0.53, 0.06, 0.99], at: [0, 0.79, 0] },
    ]);
  return spec;
}
export function verifyDesign(spec) {
  if (
    !spec.title ||
    !Array.isArray(spec.looks) ||
    !spec.looks.length ||
    spec.looks.length > 4
  )
    throw Error("Name the project and provide 1 to 4 art directions");
  if (!spec.scene && !Object.keys(spec.models || {}).length)
    throw Error("Define models");
  const ids = new Set();
  if (spec.scene) createWorld(spec.scene);
  for (const look of spec.looks) {
    if (!/^[a-z][a-z0-9_-]*$/i.test(look.id) || ids.has(look.id) || !look.name)
      throw Error("Need unique direction ids and names");
    ids.add(look.id);
    rgb(look.accent);
    if (
      look.sun &&
      (!Array.isArray(look.sun) ||
        look.sun.length !== 3 ||
        !look.sun.every(Number.isFinite) ||
        Math.hypot(look.sun[0], look.sun[2]) < 0.0001)
    )
      throw Error("Use a nonvertical sun vector");
    for (const name of Object.keys(spec.models))
      makeForm(spec.models, name, look);
    if (spec.scene) buildScene(spec, look);
  }
}
export function compile(spec, { review = false, model, style } = {}) {
  spec = resolve(spec);
  verifyDesign(spec);
  if (model && !Object.hasOwn(spec.models, model))
    throw Error("Unknown model " + model);
  const names = ["forms", "light"];
  if (spec.scene) names.push("world", "display");
  const page = spec.scene
    ? withLicense(load("spatial.html")).replace(
        "/*MODULES*/",
        () => [...names, "control"].map(source).join("") + "/*START*/",
      )
    : null;
  if (review) {
    names.push("glb", "review");
    const app =
      names.map(source).join("") +
      "\n" +
      data.toString() +
      "\n" +
      finish.toString() +
      "\nreview(" +
      data(spec) +
      "," +
      data(model || "") +
      "," +
      data(page) +
      ",finish)";
    return withLicense(load("review.html")).replace("/*MODULES*/", () => app);
  }
  if (!spec.scene)
    throw Error("This file contains models only. Use review or model.");
  const look =
    spec.looks.find((v) => v.id === (style || spec.selected)) ||
    (!style && !spec.selected && spec.looks.length === 1
      ? spec.looks[0]
      : null);
  if (!look)
    throw Error(
      "Choose a direction: " + spec.looks.map((x) => x.id).join(", "),
    );
  return finish(spec, look, page);
}
function finish(spec, look, page) {
  const { scene, title, intro } = spec,
    models = Object.create(null);
  function collect(name) {
    if (!name) return;
    const key = Object.hasOwn(look.variants || {}, name)
      ? look.variants[name]
      : name;
    if (Object.hasOwn(models, key)) return;
    if (!Object.hasOwn(spec.models, key)) throw Error("Missing " + key);
    models[key] = spec.models[key];
    for (const part of models[key]) collect(part.ref);
  }
  for (const item of [
    ...(scene.objects || []),
    ...Object.values(scene.actors || {}),
    ...scene.objectives,
    scene.tool || {},
  ])
    collect(item.model);
  return page.replace(
    "/*START*/",
    () =>
      "launch(" +
      data({ scene, title, intro, models }) +
      "," +
      data(look) +
      ")",
  );
}
function main([op, file, out, choice, style]) {
  if (!file || !out || !["review", "model", "play"].includes(op))
    throw Error(
      "playx.mjs review <recipe.json> <new.html> [model] | play <recipe.json> <new.html> [style] | model <recipe.json> <new.glb> <model> [style]",
    );
  const spec = resolve(JSON.parse(fs.readFileSync(file, "utf8")));
  let result;
  if (op === "model") {
    verifyDesign(spec);
    const look =
      spec.looks.find((v) => v.id === (style || spec.selected)) ||
      (!style && !spec.selected && spec.looks.length === 1
        ? spec.looks[0]
        : null);
    if (!look || !choice) throw Error("Specify model and art direction");
    result = glb(makeForm(spec.models, choice, look), choice);
  } else
    result = compile(spec, {
      review: op === "review",
      model: op === "review" ? choice : null,
      style: choice,
    });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, result, { flag: "wx" });
  console.log(op, out, Buffer.byteLength(result), "bytes");
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
