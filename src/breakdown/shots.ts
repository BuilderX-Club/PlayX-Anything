// The shot list and what it quotes. Nothing here needs a browser.
import { z } from "zod";
import { frameName, inputOps } from "../../src/plan.js";
import {
  pictures,
  played,
} from "../../skills/playx-anything/scripts/evidence.mjs";

export const fps = 30;
type Step = Record<string, any>;
const kinds = ["arrow", "plane", "curve", "slider", "count"] as const;
const words = z.strictObject({
  en: z.string().trim().min(1).max(90).optional(),
  zh: z.string().trim().min(1).max(40).optional(),
});
const codeShot = z.strictObject({
  part: z.string().min(1),
  file: z
    .string()
    .regex(/^(?!.*\.\.)[\w./-]+\.ts$/, "file is a .ts path beside the game"),
  code: z.array(z.string().trim().min(1)).min(1).max(8),
  number: z
    .strictObject({
      text: z
        .string()
        .regex(
          /^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i,
          "number.text is a plain number",
        ),
      after: z.string().min(1).optional(),
      from: z.number(),
      to: z.number(),
    })
    .refine((n) => n.from !== n.to, "number.from and number.to are the same"),
  mark: z.strictObject({ kind: z.enum(kinds), at: z.string().min(1) }),
  caption: words,
  seconds: z.number().min(3).max(12).optional(),
});
const revealShot = z.strictObject({
  reveal: z.strictObject({ from: frameName, to: frameName }),
  caption: words,
  // Takes over at the first picture after the change.
  then: words.optional(),
});
const list = z.strictObject({
  size: z.enum(["tall", "wide"]).optional(),
  shots: z
    .array(z.union([codeShot, revealShot]))
    .min(1)
    .max(12),
});
export type CodeShot = z.infer<typeof codeShot>;
export type RevealShot = z.infer<typeof revealShot>;
export type Lang = "en" | "zh";

export function readShots(data: unknown) {
  const shape = z
    .strictObject({
      size: z.enum(["tall", "wide"]).optional(),
      shots: z.array(z.looseObject({})).min(1).max(12),
    })
    .safeParse(data);
  const say = (where: string, { path: at, message }: z.core.$ZodIssue) =>
    Error(
      `breakdown.json ${[where, ...at].filter((s) => s !== "").join(".")}: ${message}`,
    );
  if (!shape.success) throw say("", shape.error.issues[0]);
  // Name the fault of the kind of shot that was meant.
  shape.data.shots.forEach((shot, i) => {
    const read = ("reveal" in shot ? revealShot : codeShot).safeParse(shot);
    if (!read.success) throw say("shots." + i, read.error.issues[0]);
  });
  const shots = list.parse(data);
  const all = shots.shots.flatMap((s) => [
    s.caption,
    ...("then" in s && s.then ? [s.then] : []),
  ]);
  const langs = (["zh", "en"] as const).filter((l) => all.every((c) => c[l]));
  if (!langs.length)
    throw Error(
      "breakdown.json: write every caption in en or in zh. A film needs one whole language",
    );
  return { ...shots, langs };
}

const NUMBER = /(?<![\w.$])(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(?![\w.])/gi;
// Finds the quoted lines and the number in them. Indentation is free, the rest is exact.
export function quote(
  file: string,
  source: string,
  { code, number }: Pick<CodeShot, "code" | "number">,
) {
  const lines = source.split(/\r?\n/),
    wanted = code.map((c) => c.trim());
  const at = lines.flatMap((_, i) =>
    wanted.every((w, k) => lines[i + k]?.trim() === w) ? [i] : [],
  );
  const shown = wanted.join("\n  ");
  if (!at.length) {
    const first = lines.findIndex((l) => l.trim() === wanted[0]);
    const pieces = new Set(wanted[0].match(/\w+/g));
    const near =
      first >= 0
        ? first + wanted.findIndex((w, k) => lines[first + k]?.trim() !== w)
        : lines
            .map((l, i) => [
              [...new Set(l.match(/\w+/g))].filter((w) => pieces.has(w)).length,
              i,
            ])
            .sort((a, b) => b[0] - a[0] || a[1] - b[1])[0][1];
    throw Error(
      `${file} does not have these lines:\n  ${shown}\nClosest is line ${near + 1}:\n  ${lines[near]?.trim()}`,
    );
  }
  if (at.length > 1)
    throw Error(
      `${file} has these lines ${at.length} times, at ${at.map((i) => i + 1).join(", ")}. Quote a neighbouring line too:\n  ${shown}`,
    );
  const start = at[0],
    rows = lines.slice(start, start + wanted.length);
  const found = rows.flatMap((row, r) =>
    [...row.matchAll(NUMBER)].flatMap((m) => {
      const signed = number.text.startsWith("-") && row[m.index - 1] === "-",
        from = m.index - (signed ? 1 : 0),
        text = (signed ? "-" : "") + m[0];
      if (text !== number.text) return [];
      if (number.after && !row.slice(0, from).endsWith(number.after)) return [];
      return [{ row: r, from, to: from + text.length }];
    }),
  );
  const name =
    number.text +
    (number.after ? ` after ${JSON.stringify(number.after)}` : "");
  if (!found.length)
    throw Error(`${file}:${start + 1} has no number ${name} in:\n  ${shown}`);
  if (found.length > 1)
    throw Error(
      `${file}:${start + 1} has the number ${name} ${found.length} times. Say what stands before it in number.after:\n  ${shown}`,
    );
  const [lit] = found;
  const before = lines
    .slice(0, start + lit.row)
    .reduce((n, l) => n + l.length + 1, 0);
  // Offsets count one character for every line end.
  const text = source.replaceAll("\r\n", "\n");
  const head = text.slice(0, before + lit.from),
    tail = text.slice(before + lit.to);
  const indent = Math.min(
    ...rows.filter((r) => r.trim()).map((r) => r.length - r.trimStart().length),
  );
  return {
    line: start + 1,
    rows: rows.map((r, i) => ({
      line: start + 1 + i,
      text: r.slice(indent).trimEnd(),
    })),
    lit: { row: lit.row, from: lit.from - indent, to: lit.to - indent },
    put(value: string) {
      // a-.5 must not turn into a--.5
      const safe =
        value.startsWith("-") && !number.text.startsWith("-")
          ? `(${value})`
          : value;
      return head + safe + tail;
    },
  };
}

// A long line of shader code is cut down to what stands around the number.
export function trim(
  rows: { line: number; text: string }[],
  lit: { row: number; from: number; to: number },
  most = 120,
) {
  const cut = rows.map((r) => ({ ...r })),
    row = cut[lit.row];
  let shift = 0;
  if (row.text.length > most) {
    const room = most - (lit.to - lit.from),
      from = Math.max(
        0,
        Math.min(row.text.length - most, lit.from - Math.floor(room / 2)),
      ),
      to = Math.min(row.text.length, from + most);
    row.text =
      (from ? "…" : "") +
      row.text.slice(from, to) +
      (to < row.text.length ? "…" : "");
    shift = from - (from ? 1 : 0);
  }
  cut.forEach((r, i) => {
    if (i !== lit.row && r.text.length > most)
      r.text = r.text.slice(0, most) + "…";
  });
  return {
    rows: cut,
    lit: { row: lit.row, from: lit.from - shift, to: lit.to - shift },
  };
}

// The number as it is written at every frame. It starts at from, moves to to, and always
// ends at the number in the file, so the last picture is the game.
export function timeline({
  number,
  seconds = 6,
}: Pick<CodeShot, "number" | "seconds">) {
  const own = Number(number.text),
    { from, to } = number;
  const digits = (n: number) => (String(n).split(".")[1] ?? "").length;
  const whole = !number.text.includes(".") && digits(from) + digits(to) === 0;
  const places = whole ? 0 : Math.max(2, digits(from), digits(to), digits(own));
  const write = (v: number) => {
    const s = v.toFixed(places);
    if (Number(s) === own) return number.text;
    return /^-?\./.test(number.text) ? s.replace(/^(-?)0\./, "$1.") : s;
  };
  const count = Math.round(seconds * fps),
    back = to !== own;
  const first = Math.round(count * 0.15),
    sweep = Math.round(count * (back ? 0.35 : 0.45)),
    rest = back ? Math.round(count * 0.12) : 0,
    home = back ? Math.round(count * 0.13) : 0;
  const ease = (t: number) => (whole ? t : t * t * (3 - 2 * t));
  const go = (a: number, b: number, t: number) =>
    write(a + (b - a) * ease(Math.min(1, Math.max(0, t))));
  return Array.from({ length: count }, (_, i) => {
    if (i < first + sweep + rest) return go(from, to, (i - first) / sweep);
    return back
      ? go(to, own, (i - first - sweep - rest + 1) / home)
      : number.text;
  });
}

// The tick at which a named picture of the replay is taken, and that of the next input.
export function moment(steps: Step[], name: string) {
  let tick = 0;
  for (const [i, s] of steps.entries()) {
    const names = pictures(s),
      at = names.indexOf(name),
      long = played(s);
    if (at < 0) {
      tick += long;
      continue;
    }
    const taken = tick + (long * (at + 1)) / names.length;
    let input = tick + long;
    for (const next of steps.slice(i + 1)) {
      if (inputOps.some((op) => op in next)) return { tick: taken, input };
      input += played(next);
    }
    return { tick: taken, input: Infinity };
  }
  throw Error(
    `offline.json takes no picture called ${name}. It has ${steps.flatMap((s) => pictures(s)).join(", ") || "none"}`,
  );
}
