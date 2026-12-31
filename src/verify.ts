// One entry for checking a game. --quick answers "does it start and react" in one
// browser visit. --full plays the sealed ZIP, four screen sizes and the promo kit.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { chromium, type Browser } from "playwright-core";
import { compileGame } from "./author.js";
import { inspect, readInput } from "../src/core.js";
import { auditFile, proofs, seal, verify } from "../src/offline.js";
import {
  gestureOps,
  inputOps,
  sceneOps,
  selectPromoLanguage,
} from "../src/plan.js";
import { profile } from "../src/profile.js";
import { pictures } from "../skills/playx-anything/scripts/evidence.mjs";
import { pace, sheet, views } from "./scene.js";

export type Step = Record<string, any>;
export type Plan = {
  size?: [number, number];
  mobile?: boolean;
  fixedClock?: boolean;
  reducedMotion?: boolean;
  steps: Step[];
  without?: Record<string, string>;
  promo?: Record<string, any>;
};
type Size = [number, number];
export const sizes: Size[] = [
  [320, 568],
  [390, 844],
  [844, 390],
  [1200, 800],
];
const opOf = (s: Step) => Object.keys(s)[0];
const closed = (steps: Step[]) => {
  const last = steps
    .map(opOf)
    .filter((op) => gestureOps.includes(op))
    .at(-1);
  return last === undefined || last === "touchUp" || last === "touchCancel";
};
// From the start, or from a given step, through the first result after an input.
export function firstResult(steps: Step[], from = 0) {
  let input = false;
  for (let i = from; i < steps.length; i++) {
    if (inputOps.includes(opOf(steps[i]))) input = true;
    else if (input && steps[i].expect && closed(steps.slice(0, i + 1)))
      return i + 1;
  }
  throw Error("The plan needs an input followed by an expect");
}
// What a full check still cannot vouch for. The creator either proves it in the
// replay or says why the game has none, such as a toy without a restart.
export function gaps(plan: Plan, place = false) {
  const shown = new Set<string>(
    plan.steps.flatMap((s) => (s.expect?.proves ? [s.expect.proves] : [])),
  );
  if (
    plan.steps.some((s) =>
      ["touch", "tap", "swipe", "trail", "touchDown"].includes(opOf(s)),
    ) ||
    (plan.mobile && plan.steps.some((s) => s.walk))
  )
    shown.add("touch");
  if (!place || plan.steps.some((s) => s.view)) shown.add("view");
  const all = [...proofs, "touch", "view"];
  for (const [key, why] of Object.entries(plan.without ?? {}))
    if (!all.includes(key) || typeof why !== "string" || !why.trim())
      throw Error("without explains one of " + all.join(", "));
  return all.filter((k) => !shown.has(k) && !plan.without?.[k]);
}
// The whole visit again on another screen. Only the sizes the creator tried stay out.
export const turned = (plan: Plan, size: Size): Plan => ({
  ...plan,
  size,
  promo: plan.promo?.lang ? { lang: plan.promo.lang } : undefined,
  steps: plan.steps.map((s) =>
    s.resize ? (plan.fixedClock ? { tick: 2 } : { wait: 80 }) : s,
  ),
});
export function sizePlans(plan: Plan) {
  const end = firstResult(plan.steps),
    head = plan.steps.slice(0, end),
    settle = plan.fixedClock ? { tick: 2 } : { wait: 80 },
    kept = { expect: { ...head.at(-1)!.expect, proves: undefined } };
  const base = {
    size: plan.size,
    mobile: plan.mobile,
    fixedClock: plan.fixedClock,
    reducedMotion: plan.reducedMotion,
    ...(plan.promo?.lang ? { promo: { lang: plan.promo.lang } } : {}),
  };
  let tail: Step[] = [];
  try {
    tail = plan.steps.slice(end, firstResult(plan.steps, end));
  } catch {
    // A single action is a valid plan. Rotation then only checks that it survives.
  }
  const visit = [{ layout: true }, ...head, { layout: true }];
  return {
    start: { ...base, steps: visit },
    sized: sizes.map((size) => ({
      ...base,
      size,
      steps: [...visit, { capture: size.join("x") }],
    })),
    // Turn the phone mid-game. Progress stays and the next action still works.
    rotation: {
      ...base,
      steps: [
        ...head,
        ...sizes.flatMap((size) => [
          { resize: size },
          settle,
          { layout: true },
          kept,
        ]),
        { resize: plan.size ?? [896, 540] },
        settle,
        kept,
        ...tail.filter((s) => !s.view),
      ],
    },
  };
}

type Scene = {
  views: Record<string, Record<string, string>>;
  walks: Record<string, { to: string; seconds: number; detours?: number }>;
  films: Record<string, number[]>;
};
type Outcome = {
  scene?: Scene;
  steps: number;
  screenshots: Record<string, Uint8Array>;
  first?: { input: Step; before: string; after: string };
  layouts: { scene?: number }[];
};
// Names the failed part without hiding the step that failed.
async function part<T>(name: string, run: () => Promise<T>) {
  try {
    return await run();
  } catch (e) {
    const error = e as Error & { failure?: Record<string, unknown> };
    error.message = name + ": " + error.message;
    if (error.failure) error.failure = { check: name, ...error.failure };
    throw error;
  }
}
const digest = (data: Uint8Array) =>
  createHash("sha256").update(data).digest("hex");

export function promoFaults(
  promo: Record<string, Uint8Array | string> | undefined,
  sha256: string,
) {
  if (!promo) return ["No promo kit was made"];
  const m = JSON.parse(String(promo["manifest.json"]));
  const faults: string[] = [];
  if (m.sha256 !== sha256) faults.push("The promo kit belongs to another ZIP");
  for (const [name, w, h] of [
    ["share.png", 1200, 630],
    ["story.png", 1080, 1920],
  ] as const) {
    const png = promo[name];
    // PNG stores its size at fixed offsets in the first chunk.
    const view = Buffer.isBuffer(png) ? png : undefined;
    if (view?.readUInt32BE(16) !== w || view.readUInt32BE(20) !== h)
      faults.push(`${name} is not ${w}×${h}`);
  }
  const { hero, clip } = m.picture ?? {};
  if (!(hero >= 0.002))
    faults.push(
      `Main picture ${m.hero} still looks like the opening screen. Capture it after a visible change`,
    );
  if (clip) {
    if (clip.blankStart) faults.push("The clip starts on a blank frame");
    if (clip.blankEnd) faults.push("The clip ends on a blank frame");
    if (!(clip.turn >= 0.002))
      faults.push(
        "Nothing visibly changes in the clip. Record a longer action, or set reducedMotion:false if the game skips movement",
      );
  }
  return faults;
}

type Build = {
  game: ReturnType<typeof inspect>;
  sha256: string;
  work: string;
  browser: Browser;
  entry: string;
  visit(plan: object, probe?: object): Promise<unknown>;
};
// Seal the current source once and open that archive, never the working tree.
export async function withBuild<T>(
  input: string,
  lang: string,
  use: (build: Build) => Promise<T>,
) {
  const entries = input.endsWith(".ts")
    ? [["index.html", Buffer.from((await compileGame(input)).html)]]
    : readInput(path.basename(input), fs.readFileSync(input), lang);
  const checked = inspect(entries, lang);
  const game = checked.archive ? seal(checked, lang) : checked;
  if (!game.archive) return { blocked: game.report };
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "playx-verify-"));
  let browser: Browser | undefined;
  try {
    const files = readInput("game.zip", game.archive, lang).map(
      ([name, data]) => {
        const file = path.join(work, name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, data, { flag: "wx" });
        return file;
      },
    );
    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      chromiumSandbox: true,
      timeout: 18000,
    });
    const entry = path.join(work, "index.html");
    return await use({
      game,
      sha256: digest(game.archive),
      work,
      browser,
      entry,
      visit: (plan, probe = {}) =>
        auditFile(browser, entry, files, plan, lang, false, null, probe),
    });
  } finally {
    try {
      await browser?.close();
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
  }
}
export async function verifyGame(
  input: string,
  plan: Plan,
  { full = false, release = "", lang = "en" } = {},
) {
  plan = selectPromoLanguage(plan, process.env.PLAYX_PLAYER_LANG);
  if (full) gaps(plan);
  if (release && !fs.existsSync(path.join(release, "game.zip")))
    throw Error(
      `No release at ${release}. --release compares an existing one. Make it first: playx release ${input} ${release}`,
    );
  return withBuild(input, lang, async (build) => {
    const { game, sha256, work, browser, entry, visit } = build;
    const missing = full
      ? gaps(plan, game.report.profile === profile.scene.id)
      : [];
    if (release) {
      const other = digest(fs.readFileSync(path.join(release, "game.zip")));
      const kit = path.join(release, "promo/manifest.json");
      if (other !== sha256)
        throw Error(release + "/game.zip was built from different source");
      if (
        !fs.existsSync(kit) ||
        JSON.parse(fs.readFileSync(kit, "utf8")).sha256 !== sha256
      )
        throw Error(release + "/promo belongs to another ZIP or is missing");
    }
    const { start, sized, rotation } = sizePlans(plan);
    const look = (steps: object, probe: object) =>
      visit(steps, probe) as Promise<Outcome>;
    const aim = new Map<number, object>();
    const opened = await part("first input", () =>
      look(start, { watch: true, record: aim }),
    );
    const { input: act, before, after } = opened.first!;
    const report = {
      sha256,
      firstInput: {
        do: act,
        from: before.slice(0, 120),
        to: after.slice(0, 120),
      },
      pageErrors: 0,
      networkAttempts: 0,
      layout: "inside",
    };
    if (!full) return { report, screenshots: {}, missing };
    const screenshots: Record<string, Uint8Array> = {};
    // A view before the first result is checked on all four screens.
    const keep = (seen: Pick<Outcome, "screenshots">, size: Size) => {
      const shots = new Set(plan.steps.flatMap((s) => pictures(s)));
      for (const [name, png] of Object.entries(seen.screenshots))
        screenshots[
          shots.has(name.slice(0, -4))
            ? name.replace(".png", `-${size.join("x")}.png`)
            : name
        ] = png;
    };
    const small: string[] = [];
    for (const p of sized) {
      const name = p.size!.join("×");
      const seen = await part("size " + name, () => look(p, { aim }));
      keep(seen, p.size!);
      // Compared with the size the creator planned for. No fault, but small text
      // and buttons need a human look.
      const scale = seen.layouts.at(-1)!.scene! / opened.layouts.at(-1)!.scene!;
      if (scale < 0.6)
        small.push(`${name} shows the scene at ${Math.round(scale * 100)}%`);
    }
    const walked = plan.steps.some((s) => Object.hasOwn(sceneOps, opOf(s)));
    const rotate = () => part("rotation", () => look(rotation, {}));
    // A place first shows that it can be walked at all.
    if (!walked) await rotate();
    const places = new Map<number, object>();
    const proof = await part("sealed ZIP", () =>
      verify(game, plan, work, lang, { record: places }),
    );
    const faults = promoFaults(
      proof.promo as Record<string, Uint8Array> | undefined,
      sha256,
    );
    if (faults.length) throw Error("promo: " + faults.join("; "));
    const kit = JSON.parse(String(proof.promo!["manifest.json"]));
    let place;
    if (walked) {
      const own = plan.size ?? [896, 540];
      const seen: [Size, Pick<Outcome, "scene" | "screenshots">][] = [
        [own, { scene: proof.report.scene, screenshots: proof.screenshots }],
      ];
      for (const size of views)
        if (size.join() !== own.join())
          seen.push([
            size,
            await part("scene " + size.join("×"), () =>
              look(turned(plan, size), { aim: places }),
            ),
          ]);
      for (const [size, outcome] of seen) keep(outcome, size);
      const shots = plan.steps
        .filter((s) => s.view || s.film)
        .flatMap((s) => pictures(s));
      screenshots["scene.png"] = await sheet(
        browser,
        seen.map(([size, { screenshots }]) => ({
          size: size.join("×"),
          pictures: shots.map((k) => [k, screenshots[k + ".png"]]),
        })),
      );
      const by = <T>(use: (scene: Scene) => T) =>
        Object.fromEntries(
          seen.map(([size, { scene }]) => [size.join("×"), use(scene!)]),
        );
      place = {
        views: by((s) => s.views),
        walks: by((s) =>
          Object.values(s.walks).map(
            ({ to, seconds, detours }) =>
              `${to} in ${seconds} s` +
              (detours ? `, ${detours} ways around` : ""),
          ),
        ),
        films: by((s) => s.films),
        size: { html: game.report.size, zip: game.archive!.length },
        frame: await pace(browser, pathToFileURL(entry).href, !!plan.mobile),
      };
      await rotate();
    }
    return {
      report: {
        ...report,
        steps: proof.report.steps,
        sizes: sizes.map((s) => s.join("×")),
        ...(small.length
          ? { look: small.join("; ") + ". Check text and button size" }
          : {}),
        rotation: "progress kept",
        promo: { hero: kit.hero, preview: kit.preview },
        ...(place ? { scene: place } : {}),
        ...(release ? { release: "matches" } : {}),
        ...(plan.without ? { without: plan.without } : {}),
      },
      screenshots,
      missing,
    };
  });
}
