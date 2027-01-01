// A film that shows how a game is made: one part alone, the real lines of code beside it,
// and one number that moves. For every value the part is built again from the source with
// that number in it, so the picture is what the game would do. The player never changes.
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import type { Browser, Page } from "playwright-core";
import { checkParts } from "./author.js";
import { withBuild, type Plan } from "./verify.js";
import { sheet } from "./scene.js";
import {
  engineScript,
  html,
  pageScript,
  partBuilder,
  shape,
} from "./breakdown/build.js";
import {
  fps,
  moment,
  quote,
  readShots,
  timeline,
  trim,
  type CodeShot,
  type Lang,
  type RevealShot,
} from "./breakdown/shots.js";
import type { Film } from "../src/breakdown/page.js";
import { auditFile } from "../src/offline.js";
import { selectPromoLanguage } from "../src/plan.js";
import { differences, encoder } from "../src/promo.js";
import { recorder } from "../src/trailer.js";

// Ticks of the 60 Hz replay clock in one frame.
const ticks = 60 / fps;
type Still = [name: string, jpeg: Buffer];
type Stage = {
  page: Page;
  frames(n: number): Promise<void>;
  assertion(): Promise<void>;
};

const tell = <K extends keyof Film>(
  page: Page,
  what: K,
  ...args: Parameters<Film[K]>
) =>
  page.evaluate(([what, args]) => (window as any).playxFilm[what](...args), [
    what,
    args,
  ] as const) as Promise<Awaited<ReturnType<Film[K]>>>;

// Takes pictures as they come and writes one film.
function encode(file: string) {
  const run = spawn(
    "ffmpeg",
    encoder({ rate: fps, codec: "mjpeg", out: file }),
    { stdio: ["pipe", "ignore", "pipe"] },
  );
  let log = "";
  run.stderr.on("data", (d) => (log += d));
  // A failed encoder closes its input. Its own words say why.
  run.stdin.on("error", () => {});
  const ended = once(run, "close");
  return {
    async add(img: Buffer) {
      if (run.exitCode !== null)
        throw Error("FFmpeg stopped: " + log.slice(0, 300));
      if (!run.stdin.write(img))
        await Promise.race([once(run.stdin, "drain"), ended]);
    },
    async end() {
      run.stdin.end();
      const [status] = await ended;
      if (status !== 0) throw Error("FFmpeg failed: " + log.slice(0, 300));
    },
    stop: () => run.kill(),
  };
}

// Plays the sealed game once in each language and keeps what happens between two pictures.
async function playReveal(
  shot: RevealShot,
  plan: Plan,
  langs: Lang[],
  {
    browser,
    player,
    files,
    wide,
  }: { browser: Browser; player: string; files: string[]; wide: number },
) {
  const by = {} as Record<Lang, Buffer[]>;
  for (const l of langs) {
    const promo = plan.promo;
    const own =
      promo?.lang === l || promo?.translations?.[l]
        ? selectPromoLanguage(plan, l)
        : plan;
    const reel = recorder(own, {
      cuts: [
        {
          from: moment(plan.steps, shot.reveal.from).tick - 1,
          to: moment(plan.steps, shot.reveal.to).tick,
          step: 0,
        },
      ],
      every: ticks,
      hold: 1,
      budget: 160 * 1024 * 1024,
    })!;
    await auditFile(browser, player, files, own, "en", false, null, {
      reel,
      scale: wide / (own.size?.[0] ?? 896) > 1.2 ? 2 : 1,
    });
    if (!reel.frames.length)
      throw Error(
        "The reveal is too heavy to keep. Choose pictures closer together",
      );
    by[l] = reel.frames;
  }
  return by;
}

export async function breakdown(
  input: string,
  dest: string,
  {
    shots: listFile = "",
    plan = undefined as Plan | undefined,
    quick = false,
    lang = "en",
  } = {},
) {
  if (!input.endsWith(".ts"))
    throw Error("A breakdown needs the source. Name game.ts");
  const dir = path.dirname(fs.realpathSync(input)),
    parts = path.join(dir, "breakdown.ts");
  listFile ||= path.join(dir, "breakdown.json");
  for (const [file, what] of [
    [listFile, "the shot list"],
    [parts, "the parts to show"],
  ])
    if (!fs.existsSync(file))
      throw Error(
        `Missing ${what}: ${path.relative(".", file)}. See playx breakdown --help`,
      );
  if (fs.existsSync(dest)) throw Error("Choose a new output folder: " + dest);
  if (
    !quick &&
    spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status !== 0
  )
    throw Error("A film needs FFmpeg. --quick makes stills without it");
  const list = readShots(JSON.parse(fs.readFileSync(listFile, "utf8")));
  const asked = process.env.PLAYX_PLAYER_LANG?.slice(0, 2).toLowerCase();
  const langs = list.langs.filter((l) => !asked || l === asked);
  if (!langs.length)
    throw Error(`breakdown.json has no complete captions in ${asked}`);
  // Every quote and every picture is looked up before anything slow starts.
  const quotes = new Map<CodeShot, ReturnType<typeof quote>>();
  for (const shot of list.shots)
    if ("reveal" in shot) {
      if (!plan?.fixedClock)
        throw Error("A reveal plays offline.json with fixedClock:true");
      const { from, to } = shot.reveal;
      const before = moment(plan.steps, from),
        long = moment(plan.steps, to).tick - before.tick;
      if (!(long >= 12 && long <= 600))
        throw Error(
          `${to} comes ${long} ticks after ${from}. A reveal takes 12 to 600`,
        );
    } else {
      const file = path.join(dir, shot.file);
      if (!fs.existsSync(file))
        throw Error("breakdown.json names a missing file: " + shot.file);
      quotes.set(shot, quote(shot.file, fs.readFileSync(file, "utf8"), shot));
    }
  checkParts(parts);
  const size = list.size ?? "tall",
    { size: page, stage, type } = shape[size];
  const theme = { ink: "#101222", accent: "#d3ff69", ...plan?.promo?.theme };
  const made = fs.mkdtempSync(
    path.join(path.dirname(path.resolve(dest)), ".playx-check-"),
  );

  const stills = Object.fromEntries(
    langs.map((l) => [l, [] as Still[]]),
  ) as Record<Lang, Still[]>;
  const report: object[] = [];
  const films = quick
    ? []
    : langs.map((l) => encode(path.join(made, `breakdown-${l}.mp4`)));
  // Dark at both ends of a shot, so two shots never touch.
  const veil = (i: number, all: number) =>
    quick ? 0 : Math.max(0, 1 - (i + 1) / 7, 1 - (all - i) / 6);
  const keep = async (k: number, page: Page, still?: string) => {
    const img = await page.screenshot({ type: "jpeg", quality: 92 });
    await films[k]?.add(img);
    if (still) stills[langs[k]].push([still, img]);
  };

  const showReveal = async (
    { page }: Stage,
    shot: RevealShot,
    n: number,
    by: Record<Lang, Buffer[]>,
  ) => {
    const { length } = by[langs[0]],
      // Long enough to read what stands there before anything happens.
      hold = quick ? 0 : 36,
      all = length + hold * 2,
      { tick, input } = moment(plan!.steps, shot.reveal.from),
      turn =
        hold + Math.min(length - 1, Math.round((input - tick) / ticks) + 1);
    const names = new Map([
      // Out of the dark, and still before anything happens.
      [quick ? 0 : 8, shot.reveal.from],
      [Math.round((turn + all) / 2), "middle"],
      [all - 1, shot.reveal.to],
    ]);
    for (let i = 0; i < all; i++) {
      const still = names.get(i);
      if (quick && !still) continue;
      const at = Math.min(length - 1, Math.max(0, i - hold));
      for (const [k, l] of langs.entries()) {
        const words = i >= turn && shot.then ? shot.then : shot.caption;
        await tell(
          page,
          "picture",
          "data:image/jpeg;base64," + by[l][at].toString("base64"),
        );
        await tell(page, "show", {
          number: "",
          caption: words[l]!,
          shown: 0,
          // The last picture of the film stays.
          veil: veil(i, n === list.shots.length ? all + 9 : all),
        });
        await keep(k, page, still && `${n} ${still}`);
      }
    }
    report.push({
      reveal: shot.reveal,
      seconds: Number((all / fps).toFixed(1)),
    });
  };

  const showCode = async (
    { page, frames, assertion }: Stage,
    shot: CodeShot,
    n: number,
    job: Awaited<ReturnType<typeof partBuilder>>,
  ) => {
    const { number, mark, part, file, caption } = shot,
      found = quotes.get(shot)!,
      values = timeline(shot),
      farthest = values.find((v) => Number(v) === number.to)!,
      { rows, lit } = trim(found.rows, found.lit);
    const scripts = new Map<string, string>();
    const mount = async (value: string) => {
      if (!scripts.has(value)) scripts.set(value, await job.script(value));
      // The same dice for every value, so only the number makes a difference.
      await page.evaluate(
        "{let s=1;Math.random=()=>((s=(s*16807)%2147483647)/2147483647)}" +
          scripts.get(value),
      );
      await tell(page, "mount", part, Number(value), stage[0], stage[1]);
    };
    const show = (i: number, caption: string) =>
      tell(page, "show", {
        number: values[i],
        caption,
        shown: Math.min(1, Math.max(0, (i - 6) / 16)),
        veil: veil(i, values.length),
      });
    const fault = await tell(
      page,
      "scene",
      {
        file,
        rows,
        lit: { ...lit, wide: Math.max(...values.map((v) => v.length)) },
        mark,
        ends: [values[0], farthest],
        own: number.text,
      },
      type[0],
      type[1],
    );
    if (fault) throw Error(fault);

    // The number has to move the picture by itself, with nothing drawn over it.
    const box = (await page.locator("#part").boundingBox())!;
    const clip = { x: box.x, y: box.y, width: stage[0], height: stage[1] };
    const bare: Buffer[] = [];
    await tell(page, "bare", true);
    for (const value of [values[0], farthest]) {
      await tell(page, "restart");
      await mount(value);
      await show(values.indexOf(value), "");
      await frames(ticks);
      await assertion();
      bare.push(await page.screenshot({ clip }));
    }
    await tell(page, "bare", false);
    const [, { change, blank }] = await differences(page, bare);
    if (blank) throw Error(`part ${part} draws nothing`);
    if (change < 0.002)
      throw Error(
        `moving ${number.text} from ${number.from} to ${number.to} changes nothing you can see in part ${part}`,
      );

    const last = values.length - 1;
    const names = new Map([
      [Math.round(last * 0.13), "start"],
      // On its way, or at the far end when it turns back there.
      [
        number.to === Number(number.text)
          ? Math.round(last * 0.36)
          : values.indexOf(farthest) + 3,
        "moving",
      ],
      [last - 8, "game"],
    ]);
    let now = "";
    await tell(page, "restart");
    for (let i = 0; i <= last; i++) {
      const still = names.get(i);
      if (quick && !still) {
        await frames(ticks);
        continue;
      }
      if (values[i] !== now) await mount((now = values[i]));
      await show(i, caption[langs[0]]!);
      await frames(ticks);
      await assertion();
      for (const [k, l] of langs.entries()) {
        if (k) await show(i, caption[l]!);
        await keep(k, page, still && `${n} ${still} ${values[i]}`);
      }
    }
    report.push({
      part,
      source: `${file}:${found.line + found.lit.row}`,
      number: { game: number.text, from: number.from, to: number.to },
      mark: mark.kind,
      builds: scripts.size,
      change: Number(change.toFixed(3)),
      seconds: Number((values.length / fps).toFixed(1)),
    });
  };

  try {
    const result = await withBuild(input, lang, async (built) => {
      const { sha256, work, browser, entry: player } = built;
      const files = fs.readdirSync(work).map((f) => path.join(work, f)),
        room = path.join(work, "breakdown");
      fs.mkdirSync(room);
      const used = new Set<string>();
      const jobs = new Map<CodeShot, Awaited<ReturnType<typeof partBuilder>>>();
      try {
        // A first build finds out which engine the parts ask for.
        for (const [shot, { put }] of quotes) {
          const job = await partBuilder(dir, used, shot.file, put);
          jobs.set(shot, job);
          await job.script(shot.number.text);
        }
        const own = Object.entries({
          "film.html": html(size, theme),
          "engine.js": await engineScript(dir, used),
          "page.js": await pageScript(),
        }).map(([name, text]) => {
          fs.writeFileSync(path.join(room, name), text);
          return path.join(room, name);
        });
        const reveals = new Map<RevealShot, Record<Lang, Buffer[]>>();
        for (const shot of list.shots)
          if ("reveal" in shot)
            reveals.set(
              shot,
              await playReveal(shot, plan!, langs, {
                browser,
                player,
                files,
                wide: page[0],
              }),
            );
        const explore = async (stage: Stage) => {
          for (const [i, shot] of list.shots.entries())
            try {
              if ("reveal" in shot)
                await showReveal(stage, shot, i + 1, reveals.get(shot)!);
              else await showCode(stage, shot, i + 1, jobs.get(shot)!);
            } catch (e) {
              // Without the harness's own stack of names: the shot is what to look at.
              const { message } = e as Error;
              throw Error(
                `shot ${i + 1}: ` +
                  message
                    .replace(/^page\.evaluate: (Error: )?/, "")
                    .split("\n    at ")[0],
              );
            }
          for (const film of films) await film.end();
        };
        await auditFile(
          browser,
          own[0],
          own,
          { size: page, fixedClock: true, reducedMotion: false, steps: [] },
          lang,
          false,
          null,
          { explore },
        ).catch((e: Error & { failure?: { log?: string; actual: string } }) => {
          throw Error(e.failure?.log ?? e.failure?.actual ?? e.message);
        });
      } finally {
        for (const job of jobs.values()) await job.done();
      }
      // Few enough in a row to stay large enough to judge.
      const row = size === "wide" ? 3 : 9;
      const pictures = langs.flatMap((l) =>
        Array.from({ length: Math.ceil(stills[l].length / row) }, (_, i) => ({
          size: l,
          pictures: stills[l].slice(i * row, (i + 1) * row),
        })),
      );
      fs.writeFileSync(
        path.join(made, "sheet.png"),
        await sheet(browser, pictures, { most: 480, type: "jpeg" }),
      );
      const manifest = {
        // The film belongs to this player. The promo kit of its release has the same one.
        sha256,
        size: page,
        ...(quick
          ? { films: "skipped" }
          : { fps, films: langs.map((l) => `breakdown-${l}.mp4`) }),
        shots: report,
      };
      fs.writeFileSync(
        path.join(made, "manifest.json"),
        JSON.stringify(manifest, null, 2),
      );
      return manifest;
    });
    if ("blocked" in result) return result;
    if (quick)
      for (const l of langs)
        for (const [name, img] of stills[l])
          fs.writeFileSync(
            path.join(made, `${l}-${name.replaceAll(" ", "-")}.jpg`),
            img,
          );
    fs.renameSync(made, dest);
    return result;
  } finally {
    for (const film of films) film.stop();
    fs.rmSync(made, { recursive: true, force: true });
  }
}
