#!/usr/bin/env node
import { withLicense } from "./attribution.mjs";
import { realpathSync } from "node:fs";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { makeForm, rgb, validateForm, material } from "../assets/forms.js";
import { glb } from "../assets/glb.js";
import { validateWorld } from "../assets/world.js";
const fileCache = new Map(),
  sourceCache = new Map();
function load(file) {
  let text = fileCache.get(file);
  if (text === undefined) {
    text = fs.readFileSync(new URL("../assets/" + file, import.meta.url), "utf8");
    fileCache.set(file, text);
  }
  return text;
}
function source(name) {
  if (sourceCache.has(name)) return sourceCache.get(name);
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
  const result =
    "const {" +
    fields +
    "}=(()=>{\n" +
    body.replace(/^export /gm, "") +
    "\nreturn {" +
    fields +
    "};})();\n";
  sourceCache.set(name, result);
  return result;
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
  const spec = { ...input };
  spec.models =
    input.models && typeof input.models === "object" && !Array.isArray(input.models)
      ? { ...input.models }
      : (input.models ?? {});
  if (Array.isArray(input.looks))
    spec.looks = input.looks.map((v) => ({ ...v }));
  else if (input.looks == null)
    spec.looks = [
      {
        id: "study",
        name: "灰盒",
        nameEn: "Blockout",
        descriptionEn: "Test space, interaction and occlusion.",
        description: "测试空间、交互和遮挡。",
      },
    ];
  else spec.looks = input.looks;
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
  const rawScene = input.scene;
  const s =
    rawScene && typeof rawScene === "object"
      ? (spec.scene = {
          ...(Array.isArray(rawScene) ? {} : rawScene),
          ...(Array.isArray(rawScene)
            ? { ...rawScene }
            : {}),
          ...(Array.isArray(rawScene.objects)
            ? { objects: rawScene.objects.map((o) => ({ ...o })) }
            : {}),
          ...(Array.isArray(rawScene.objectives)
            ? { objectives: rawScene.objectives.map((o) => ({ ...o })) }
            : {}),
          ...(rawScene.actors &&
          typeof rawScene.actors === "object" &&
          !Array.isArray(rawScene.actors)
            ? {
                actors: Object.fromEntries(
                  Object.entries(rawScene.actors).map(([k, a]) => [
                    k,
                    { ...a },
                  ]),
                ),
              }
            : {}),
        })
      : rawScene;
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
  const ids = new Set(),
    geomCache = new Map(),
    objectCache = new Map();
  if (spec.scene) validateWorld(spec.scene);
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
    const sigs = new Map(),
      validatedMats = new Set();
    for (const name of Object.keys(spec.models)) {
      const sig = modelSig(spec.models, name, look, sigs);
      let form = geomCache.get(sig);
      if (form) {
        for (const id of form.mats) material(look.materials, id);
      } else {
        const mats = [];
        form = validateForm(spec.models, name, look, {}, mats);
        form.mats = mats;
        geomCache.set(sig, form);
      }
      validatedMats.add(sig);
      let byRot = objectCache.get(sig);
      if (!byRot) {
        byRot = new Map();
        objectCache.set(sig, byRot);
      }
      if (!byRot.has("0|1")) byRot.set("0|1", { ...form, at: [0, 0, 0] });
    }
    if (spec.scene)
      validateScene(spec, look, { sigs, geomCache, objectCache, validatedMats });
  }
}
// Geometry depends only on resolved model content, variants and facets, not on
// palette colors, so identical geometry can be reused across art directions.
function geometrySig(models, name, variants, memo, visiting) {
  const key = Object.hasOwn(variants, name) ? variants[name] : name;
  const cached = memo.get(key);
  if (cached !== undefined) return cached;
  if (visiting.has(key)) return "cycle:" + JSON.stringify(key);
  const parts = Object.hasOwn(models, key) ? models[key] : undefined;
  if (!Array.isArray(parts)) {
    const bad = "bad:" + JSON.stringify(key) + ":" + typeof parts;
    memo.set(key, bad);
    return bad;
  }
  visiting.add(key);
  let out = "{" + JSON.stringify(key) + ":[";
  for (const p of parts) {
    if (!p || typeof p !== "object") {
      out += JSON.stringify(p) + ",";
      continue;
    }
    out += "{";
    let first = true;
    for (const k of Object.keys(p)) {
      out += (first ? "" : ",") + JSON.stringify(k) + ":";
      first = false;
      out +=
        k === "ref"
          ? JSON.stringify(
              "@" + geometrySig(models, p.ref, variants, memo, visiting),
            )
          : JSON.stringify(p[k]);
    }
    out += "},";
  }
  out += "]}";
  visiting.delete(key);
  memo.set(key, out);
  return out;
}
function modelSig(models, name, look, sigs) {
  let sig = sigs.get(name);
  if (sig === undefined) {
    sig =
      geometrySig(
        models,
        name,
        look.variants || {},
        sigs.memo || (sigs.memo = new Map()),
        sigs.visiting || (sigs.visiting = new Set()),
      ) +
      "|" +
      JSON.stringify(look.facets || 12);
    sigs.set(name, sig);
  }
  return sig;
}
const triple = (v) =>
  Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
function rotScaleKey(rot, scale) {
  let r = "0";
  if (rot && (rot[0] !== 0 || rot[1] !== 0 || rot[2] !== 0))
    r = JSON.stringify(rot);
  let s = "1";
  if (typeof scale === "number") {
    if (scale !== 1) s = JSON.stringify([scale, scale, scale]);
  } else if (scale && (scale[0] !== 1 || scale[1] !== 1 || scale[2] !== 1))
    s = JSON.stringify(scale);
  return r + "|" + s;
}
function validateTransform(at, rot, scale, model) {
  if (at != null && !triple(at))
    throw Error("Expected XYZ at at " + model);
  if (rot != null && !triple(rot))
    throw Error("Expected XYZ rot at " + model);
  if (
    scale != null &&
    !(
      typeof scale === "number"
        ? scale > 0
        : triple(scale) && scale[0] > 0 && scale[1] > 0 && scale[2] > 0
    )
  )
    throw Error("Invalid scale " + model);
}
// A cached identity/rotation form can be reused for a translated object when its
// bounds stay far from overflow and no triangle is near the degeneracy threshold.
function safeShift(entry, at) {
  for (let i = 0; i < 3; i++) {
    if (Math.abs(at[i]) > 1000) return false;
    if (Math.abs(entry.min[i]) > 1000 || Math.abs(entry.max[i]) > 1000)
      return false;
    const d = at[i] - entry.at[i];
    if (Math.abs(entry.min[i] + d) > 1000 || Math.abs(entry.max[i] + d) > 1000)
      return false;
  }
  return true;
}
// Validate the scene build without allocating any vertex buffers.
function validateScene(spec, look, ctx) {
  const { scene, models } = spec;
  const { sigs, geomCache, objectCache, validatedMats } = ctx;
  const checkMats = (sig, form) => {
    if (validatedMats.has(sig)) return;
    for (const id of form.mats) material(look.materials, id);
    validatedMats.add(sig);
  };
  let fixed = validateForm(
    {
      base: [
        {
          size: [scene.size[0] + 6, 0.2, scene.size[1] + 6],
          at: [0, -0.1, 0],
          mat: scene.floor,
        },
      ],
    },
    "base",
    { materials: look.materials },
  ).count;
  for (const o of scene.objects || []) {
    const { at, rot, scale } = o,
      model = o.model,
      sig = modelSig(models, model, look, sigs),
      rk = rotScaleKey(rot, scale);
    let byRot = objectCache.get(sig);
    const entry = byRot?.get(rk);
    if (entry) {
      validateTransform(at, rot, scale, model);
      if (!entry.nearDegenerate && safeShift(entry, at || [0, 0, 0])) {
        checkMats(sig, entry);
        fixed += entry.count;
        continue;
      }
      const mats = [];
      const form = validateForm(models, model, look, { at, rot, scale }, mats);
      form.mats = mats;
      validatedMats.add(sig);
      fixed += form.count;
      continue;
    }
    const mats = [];
    const form = validateForm(models, model, look, { at, rot, scale }, mats);
    form.mats = mats;
    validatedMats.add(sig);
    if (!byRot) {
      byRot = new Map();
      objectCache.set(sig, byRot);
    }
    byRot.set(rk, { ...form, at: at || [0, 0, 0] });
    fixed += form.count;
  }
  if (fixed * 13 > 13000000) throw Error("Reduce static mesh detail");
  const actors = new Set(
    [
      scene.tool?.model,
      ...scene.objectives.map((o) => o.model),
      ...Object.values(scene.actors || {}).map((a) => a.model),
    ].filter(Boolean),
  );
  for (const name of actors) {
    const sig = modelSig(models, name, look, sigs);
    let form = geomCache.get(sig);
    if (form) checkMats(sig, form);
    else {
      const mats = [];
      form = validateForm(models, name, look, {}, mats);
      form.mats = mats;
      geomCache.set(sig, form);
      validatedMats.add(sig);
    }
  }
  for (const col of [look.accent, look.alarm || "#ff633b", "#ffffdb"])
    validateForm(
      { dot: [{ shape: "ball", sides: 6, mat: "c" }] },
      "dot",
      { materials: { c: { color: col, glow: 1.9 } } },
    );
}
export function compile(spec, { review = false, model, style } = {}) {
  spec = resolve(spec);
  verifyDesign(spec);
  if (model && !Object.hasOwn(spec.models, model))
    throw Error("Unknown model " + model);
  const names = ["forms", "light"];
  if (spec.scene) names.push("world", "display");
  const language =
    "const playxZh=location.hash==='#zh'||(location.hash!=='#en'&&navigator.language.toLowerCase().startsWith('zh'));document.documentElement.lang=playxZh?'zh-CN':'en';\n";
  const page = spec.scene
    ? withLicense(load("spatial.html")).replace(
        "/*MODULES*/",
        () =>
          language + [...names, "control"].map(source).join("") + "/*START*/",
      )
    : null;
  if (review) {
    names.push("glb", "review");
    const app =
      language +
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
      data({
        scene,
        title,
        intro,
        titleEn: spec.titleEn,
        introEn: spec.introEn,
        models,
      }) +
      "," +
      data(look) +
      ")",
  );
}
// Leave the normal flat game geometry unchanged. Linked exports separate meshes from placement.
export function linkedForm(models, name, look) {
  const parts = [];
  const form = makeForm(models, name, look, {}, (part, matrix) =>
    parts.push({ part, matrix }),
  );
  const shared = new Map();
  for (const [i, group] of form.groups.entries()) {
    const { part, matrix: m } = parts[i];
    // A non-uniform ancestor may produce shear. These nodes keep baked world vertices.
    const axes = [0, 4, 8].map((i) => m.slice(i, i + 3));
    if (
      axes.some((a, j) =>
        axes
          .slice(j + 1)
          .some(
            (b) =>
              Math.abs(a.reduce((sum, x, k) => sum + x * b[k], 0)) >
              1e-7 * Math.hypot(...a) * Math.hypot(...b),
          ),
      )
    )
      continue;
    const local = { ...part };
    for (const key of ["at", "rot", "scale", "repeat", "orbit", "step", "name"])
      delete local[key];
    const id = JSON.stringify(local);
    if (!shared.has(id)) shared.set(id, { local, instances: [] });
    shared.get(id).instances.push([group, m]);
  }
  for (const { local, instances } of shared.values()) {
    if (instances.length < 2) continue;
    const primitive = makeForm({ unit: [local] }, "unit", {
      ...look,
      variants: {},
    });
    if (instances.some(([g]) => primitive.vertices.length !== g.count * 13))
      continue;
    for (const [group, m] of instances) {
      group.local = primitive.vertices;
      group.matrix = m;
    }
  }
  return form;
}
function main(args) {
  const instances = args.includes("--instances");
  const [op, file, out, choice, style] = args.filter(
    (a) => a !== "--instances",
  );
  if (instances && op !== "model")
    throw Error("--instances is only available for model");
  if (!file || !out || !["review", "model", "play"].includes(op))
    throw Error(
      "playx.mjs review <recipe.json> <new.html> [model] | play <recipe.json> <new.html> [style] | model <recipe.json> <new.glb> <model> [style] [--instances]",
    );
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  let result;
  if (op === "model") {
    const spec = resolve(raw);
    verifyDesign(spec);
    const look =
      spec.looks.find((v) => v.id === (style || spec.selected)) ||
      (!style && !spec.selected && spec.looks.length === 1
        ? spec.looks[0]
        : null);
    if (!look || !choice) throw Error("Specify model and art direction");
    result = glb(
      (instances ? linkedForm : makeForm)(spec.models, choice, look),
      choice,
    );
  } else
    result = compile(raw, {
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
