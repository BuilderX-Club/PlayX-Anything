// Local, opt-in contrast tests. The browser never receives a debug API or
// author metadata. Each policy starts in a fresh context with the same prefix.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { z } from "zod";
import { compileGame, sourceArchive } from "./author.js";
import { readInput, inspect } from "../src/core.js";
import { auditFile, seal, reviewPlan } from "../src/offline.js";
import {
  readRelease,
  summary,
  writeProof,
  json,
  hash,
} from "../skills/playx-anything/scripts/evidence.mjs";
import { digest, locate } from "../skills/playx-anything/scripts/project.mjs";

const step = z.record(z.string(), z.unknown());
const id = z.string().regex(/^[a-z][a-z0-9_-]{0,32}$/i);
const suite = z.strictObject({
  key: z.string().length(64),
  category: z.enum([
    "action",
    "puzzle",
    "sandbox",
    "life",
    "narrative",
    "other",
  ]),
  claim: z.string().trim().min(1).max(280),
  selector: z.string().trim().min(1).max(160).default("#state"),
  prefix: z.array(step).max(120).default([]),
  cases: z
    .array(
      z.strictObject({
        id,
        kind: z.enum([
          "reference",
          "alternative",
          "repeat",
          "idle",
          "shortcut",
          "limited",
        ]),
        steps: z.array(step).max(155).default([]),
        repeat: z.number().int().min(1).max(30).default(1),
        wait: z.number().int().min(0).max(900).default(0),
        contains: z.string().trim().min(1).max(240).optional(),
        forbid: z.string().trim().min(1).max(240).optional(),
      }),
    )
    .min(2)
    .max(12),
});
export function expand(spec: unknown) {
  const config = suite.parse(spec);
  if (
    config.cases[0].kind !== "reference" ||
    config.cases.slice(1).some((c) => c.kind === "reference")
  )
    throw Error("Start with one reference case");
  if (new Set(config.cases.map((c) => c.id)).size !== config.cases.length)
    throw Error("Duplicate case");
  const sequences = new Set<string>();
  const cases = config.cases.map((c) => {
    if (c.kind === "reference" && !c.contains)
      throw Error("Reference needs a positive outcome");
    if (
      c.kind !== "idle" &&
      !c.steps.some((s) =>
        Object.keys(s).some((k) => k !== "tick" && k !== "expect"),
      )
    )
      throw Error("Policy must exercise input");
    if (c.kind === "idle" && (c.steps.length || !c.wait))
      throw Error("Idle case needs only wait ticks");
    if (c.kind === "repeat" && c.repeat < 2)
      throw Error("Repeated policy needs repeat >= 2");
    if (c.kind !== "idle" && !c.steps.length)
      throw Error("Missing policy actions");
    const steps = [
      ...config.prefix,
      ...Array.from({ length: c.repeat }, () => c.steps).flat(),
      ...(c.wait ? [{ tick: c.wait }] : []),
    ];
    if (
      steps.some((s) => ["capture", "wait", "view", "film"].some((k) => k in s))
    )
      throw Error(
        "Use controlled ticks only. Final frames are captured automatically.",
      );
    if (!c.contains && !c.forbid)
      throw Error("Each policy needs a claim to test");
    const signature = hash(steps.filter((s) => !("expect" in s)));
    if (sequences.has(signature)) throw Error("Use distinct policies");
    sequences.add(signature);
    return { ...c, steps };
  });
  return { ...config, cases };
}
const viewport = z.tuple([
  z.number().int().min(240).max(2560),
  z.number().int().min(240).max(2560),
]);
const journeySchema = z.strictObject({
  key: z.string().length(64),
  claim: z.string().trim().min(1).max(280),
  selector: z.string().min(1).default("#state"),
  cases: z
    .array(
      z.strictObject({
        id,
        size: viewport,
        mobile: z.boolean(),
        reducedMotion: z.boolean().optional(),
        steps: z.array(step).min(1).max(640),
        contains: z.string().trim().min(1).max(240),
        forbid: z.string().trim().min(1).max(240).optional(),
        action: z
          .strictObject({
            subject: z.string().trim().min(1),
            trigger: z.string().trim().min(1),
            cue: z.string().trim().min(1),
            frames: z.tuple([id, id, id]),
          })
          .optional(),
      }),
    )
    .min(1)
    .max(12),
});
export function journeyPlan(spec: unknown) {
  const parsed = journeySchema.parse(spec);
  if (new Set(parsed.cases.map((c) => c.id)).size !== parsed.cases.length)
    throw Error("Duplicate journey");
  return {
    ...parsed,
    category: "journey",
    cases: parsed.cases.map((c) => {
      if (!c.steps.some((s) => "layout" in s))
        throw Error("Journey requires a layout check");
      for (const step of c.steps)
        if ("expect" in step)
          z.strictObject({
            id: id.optional(),
            selector: z.string().min(1),
            text: z.string().min(1),
          }).parse(step.expect);
      const shots = new Map<string, { tick: number; inputs: number }>();
      let tick = 0,
        inputs = 0,
        needsLayout = false;
      for (const s of c.steps) {
        if ("wait" in s) throw Error("Use controlled ticks");
        if ("view" in s || "film" in s)
          throw Error("Use tick and capture here");
        if ("resize" in s) needsLayout = true;
        if ("layout" in s) needsLayout = false;
        if ("tick" in s) tick += Number(s.tick);
        if ("capture" in s) {
          const key = id.parse(s.capture);
          if (shots.has(key) || shots.size >= 12 || /^layout-/.test(key))
            throw Error("Invalid or duplicate journey frame");
          shots.set(key, { tick, inputs });
        }
        if (
          Object.keys(s).some(
            (k) =>
              !["tick", "expect", "resize", "layout", "capture"].includes(k),
          )
        )
          inputs++;
      }
      if (!inputs) throw Error("Journey requires player input");
      if (needsLayout) throw Error("Recheck layout after resizing");
      if (c.action) {
        const [before, response, recovery] = c.action.frames.map((k) =>
          shots.get(k),
        );
        if (
          !before ||
          !response ||
          !recovery ||
          response.inputs <= before.inputs ||
          before.tick >= response.tick ||
          response.tick >= recovery.tick
        )
          throw Error(
            "Capture before input, response and recovery on distinct ticks",
          );
      }
      return { ...c, kind: "journey", frameTicks: Object.fromEntries(shots) };
    }),
  };
}
async function probe(
  dir: string,
  specFile: string,
  dest: string,
  lang: string,
  journey = false,
) {
  if (!dest || fs.existsSync(dest)) throw Error("Choose a new probe directory");
  const release = readRelease(dir),
    spec = json(specFile),
    s = journey ? journeyPlan(spec) : expand(spec);
  if (s.key !== release.key) throw Error("Probe must target this release key");
  const settings = release.settings;
  const plans = s.cases.map((c) => {
    const plan = {
      fixedClock: true,
      mobile: "mobile" in c ? c.mobile : settings.mobile,
      reducedMotion:
        "mobile" in c
          ? (c.reducedMotion ?? settings.reducedMotion)
          : settings.reducedMotion,
      size: "size" in c ? c.size : settings.size,
      steps: c.steps,
    };
    if (!journey && c.steps.some((s) => "resize" in s || "layout" in s))
      throw Error("Use journey for layout checks");
    reviewPlan(plan, lang, true);
    return plan;
  });
  const bytes = fs.readFileSync(path.join(dir, "game.zip"));
  if (digest(bytes) !== release.archive) throw Error("Archive changed");
  const entries = readInput("game.zip", bytes, lang);
  const stage = fs.mkdtempSync(
    path.join(path.dirname(path.resolve(dest)), ".playx-check-"),
  );
  let browser, timeout;
  try {
    const files = entries.map(([name, data]) => {
      const f = path.join(stage, name);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, data, { flag: "wx" });
      return f;
    });
    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      chromiumSandbox: true,
      timeout: 18000,
    });
    const owned = browser;
    timeout = setTimeout(() => owned.close().catch(() => {}), 180000);
    const images: Record<string, Uint8Array> = {};
    const results = [];
    for (const [i, c] of s.cases.entries()) {
      const opts = {
        selector: s.selector,
        locale: settings.lang || undefined,
        hash: settings.lang?.split("-")[0],
      };
      const res = await auditFile(
        browser,
        path.join(stage, "index.html"),
        files,
        plans[i],
        lang,
        false,
        opts,
      );
      if (!("observed" in res) || !res.observed || !res.image)
        throw Error("Missing player observation");
      const faults = res.layouts.flatMap((l: { faults: string[] }) => l.faults);
      const pass =
        !faults.length &&
        (!c.contains || res.observed.includes(c.contains)) &&
        (!c.forbid || !res.observed.includes(c.forbid));
      const name = journey ? "case-" + i : c.id;
      images[name + ".png"] = res.image;
      if (journey)
        for (const [k, bytes] of Object.entries(res.screenshots))
          images[name + "-" + k] = bytes as Uint8Array;
      results.push({
        id: c.id,
        kind: c.kind,
        steps: res.steps,
        observed: res.observed,
        ...("mobile" in c
          ? {
              size: c.size,
              mobile: c.mobile,
              reducedMotion: plans[i].reducedMotion,
              checkpoints: c.steps.flatMap((s, i) =>
                s.expect
                  ? [
                      {
                        step: i + 1,
                        ...(s.expect as { selector: string; text: string }),
                      },
                    ]
                  : [],
              ),
              inputs: [
                ...new Set(
                  c.steps.flatMap((s) =>
                    Object.keys(s).filter(
                      (k) =>
                        ![
                          "tick",
                          "expect",
                          "layout",
                          "capture",
                          "resize",
                        ].includes(k),
                    ),
                  ),
                ),
              ],
              layouts: res.layouts,
              frameTicks: c.frameTicks,
              action: c.action
                ? {
                    ...c.action,
                    status: "review-required",
                    frames: c.action.frames.map((f) => name + "-" + f + ".png"),
                  }
                : undefined,
            }
          : {}),
        status: pass ? "supported" : "counterexample",
      });
    }
    const status = results.some((x) => x.status === "counterexample")
      ? "counterexample"
      : "supported";
    if (journey) {
      const esc = (s: string) =>
        s
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;");
      const strips = results
        .map((row) =>
          row.action
            ? "<section><h2>" +
              esc(row.id + " · " + row.action.subject) +
              "</h2><p>" +
              esc(row.action.trigger + " → " + row.action.cue) +
              "</p><div>" +
              row.action.frames
                .map(
                  (name: string) =>
                    '<figure><img alt="frame" src="data:image/png;base64,' +
                    Buffer.from(images[name]).toString("base64") +
                    '"><figcaption>' +
                    esc(name) +
                    "</figcaption></figure>",
                )
                .join("") +
              "</div></section>"
            : "",
        )
        .join("");
      if (strips)
        images["actions.html"] = Buffer.from(
          `<!doctype html><meta charset=utf-8><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PlayX · Action review</title><style>body{font:16px system-ui;color:#eee;background:#121728;padding:2%}div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px}figure{margin:0}img{width:100%}figcaption{font-size:13px;color:#9cdfd0}</style><h1>PlayX · ${lang === "zh" ? "动作分解 · 待人工评审" : "Action sequence · review required"}</h1>${strips}`,
        );
    }
    return writeProof(
      dest,
      release,
      journey ? "journey" : "gameplay",
      spec,
      {
        status,
        source: "browser",
        browser: browser.version(),
        category: s.category,
        claim: s.claim,
        results,
      },
      images,
    );
  } finally {
    clearTimeout(timeout);
    try {
      await browser?.close();
    } finally {
      fs.rmSync(stage, { recursive: true, force: true });
    }
  }
}
export async function quality([op, dir, ...args]: string[], lang: string) {
  if (op === "journey" && args.length === 2)
    return probe(dir, args[0], args[1], lang, true);
  if (op === "probe" && args.length === 2)
    return probe(dir, args[0], args[1], lang);
  if (op !== "check" || !args.includes("--entry"))
    throw Error(
      "quality probe <release> <spec.json> <new-dir> | quality check <release> [proofs...] --entry file [--plan file]",
    );
  function option(flag: string) {
    const i = args.indexOf(flag);
    if (i < 0) return;
    if (!args[i + 1] || args[i + 1].startsWith("--"))
      throw Error("Missing " + flag);
    return args.splice(i, 2)[1];
  }
  const input = option("--entry")!,
    plan = option("--plan");
  const p = locate(input, { plan });
  if (!p.plan) throw Error("Missing or ambiguous plan");
  const report = summary(dir, args, p.plan),
    release = readRelease(dir);
  if ("id" in p && p.id && (p.id !== report.id || p.variant !== report.variant))
    throw Error("Wrong game or variant");
  const compiled = input.endsWith(".ts") ? await compileGame(input) : null;
  if (
    compiled &&
    digest(sourceArchive(compiled, json(p.plan))) !== release.source
  )
    throw Error("Source bundle changed");
  const files = compiled
    ? [["index.html", Buffer.from(compiled.html)]]
    : readInput(path.basename(input), fs.readFileSync(input), lang);
  const checked = inspect(files, lang);
  if (!checked.archive) throw Error("Cannot validate current entry");
  const game = seal(checked, lang);
  if (!game.archive || digest(game.archive) !== release.archive)
    throw Error("Player build changed");
  if (compiled) {
    const standalone = path.join(dir, "index.html");
    const sealed = readInput("game.zip", game.archive, lang).find(
      ([name]) => name === "index.html",
    );
    if (
      !sealed ||
      !fs.existsSync(standalone) ||
      digest(fs.readFileSync(standalone)) !== digest(sealed[1])
    )
      throw Error("Standalone HTML differs from player archive");
  }
  return { ...report, currentEntry: "matched" };
}
