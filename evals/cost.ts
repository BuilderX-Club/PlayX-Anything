// Aggregate one creation run by phase. Reads a local host log and keeps numbers only:
// no prompts, replies, tool text, paths or session ids leave this file.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const phases = ["playable", "production", "rework", "delivery"] as const;
type Phase = (typeof phases)[number];
type Mark = { phase: Phase | "stop"; at: string };
// null always means unmeasured. Zero is a measurement.
export type Row = {
  seconds: number | null;
  calls: number | null;
  input: number | null;
  cachedInput: number | null;
  output: number | null;
  toolReturnBytes: number | null;
  toolReturnImages: number | null;
  mediaCostUSD: number | null;
};
export type Ledger = {
  schema: "playx/cost/1";
  label: string;
  host: string;
  models: string[];
  environment: "cold" | "installed" | null;
  interventions: number | null;
  passed: boolean | null;
  phases: Record<Phase, Row>;
};
const fields = [
  "seconds",
  "calls",
  "input",
  "cachedInput",
  "output",
  "toolReturnBytes",
  "toolReturnImages",
  "mediaCostUSD",
] as const;
function need(ok: unknown, why: string): asserts ok {
  if (!ok) throw Error(why);
}
const each = <T>(make: () => T) =>
  Object.fromEntries(phases.map((p) => [p, make()])) as Record<Phase, T>;
const blank = (): Row => ({
  seconds: null,
  calls: null,
  input: null,
  cachedInput: null,
  output: null,
  toolReturnBytes: null,
  toolReturnImages: null,
  mediaCostUSD: null,
});
export function template(label = ""): Ledger {
  return {
    schema: "playx/cost/1",
    label,
    host: "",
    models: [],
    environment: null,
    interventions: null,
    passed: null,
    phases: each(blank),
  };
}

export function addMark(marks: Mark[], phase: string, at = new Date()) {
  need(
    phase === "stop" || (phases as readonly string[]).includes(phase),
    "Phase: " + phases.join(", ") + " or stop",
  );
  need(marks.length || phase === "playable", "Start with playable");
  need(marks.at(-1)?.phase !== "stop", "This run already stopped");
  return [...marks, { phase: phase as Mark["phase"], at: at.toISOString() }];
}
function phaseAt(marks: Mark[], time: number) {
  const mark = marks.filter((m) => Date.parse(m.at) <= time).at(-1);
  return mark && mark.phase !== "stop" ? mark.phase : undefined;
}

type Usage = {
  input_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  output_tokens?: number;
};
type Line = {
  type?: string;
  timestamp?: string;
  message?: {
    id?: string;
    model?: string;
    usage?: Usage;
    content?: unknown;
  };
};
// Text is measured in bytes. A screenshot is billed by its pixels, so its Base64
// length would only distort the total. Count images instead.
function returnedBy(content: unknown) {
  const parts: unknown[] = Array.isArray(content) ? content : [content];
  let bytes = 0,
    images = 0;
  for (const part of parts) {
    if (typeof part === "string") bytes += Buffer.byteLength(part);
    else if (part && typeof part === "object") {
      if ("type" in part && part.type === "image") images++;
      else if ("text" in part && typeof part.text === "string")
        bytes += Buffer.byteLength(part.text);
      else bytes += Buffer.byteLength(JSON.stringify(part));
    }
  }
  return { bytes, images };
}

// Claude Code JSONL. Its input_tokens excludes both cache fields, so add them back:
// a ledger's input is everything the model read and cachedInput is part of it.
export function collect(marks: Mark[], logs: string[], label = ""): Ledger {
  need(marks.at(-1)?.phase === "stop", "Mark stop before collecting");
  const ledger = template(label);
  ledger.host = "Claude Code";
  const calls = new Map<string, { phase: Phase; usage: Usage }>();
  const models = new Set<string>();
  const returned = each(() => ({ bytes: 0, images: 0 }));
  for (const log of logs)
    for (const text of log.split("\n")) {
      if (!text.trim()) continue;
      const { type, timestamp, message } = JSON.parse(text) as Line;
      const phase = timestamp && phaseAt(marks, Date.parse(timestamp));
      if (!phase || !message) continue;
      // One response spans several lines that repeat its usage. The last one is final.
      if (
        type === "assistant" &&
        message.id &&
        message.usage &&
        message.model !== "<synthetic>"
      ) {
        calls.set(message.id, {
          phase: calls.get(message.id)?.phase ?? phase,
          usage: message.usage,
        });
        if (message.model) models.add(message.model);
      }
      if (type === "user" && Array.isArray(message.content))
        for (const part of message.content)
          if (part?.type === "tool_result") {
            const { bytes, images } = returnedBy(part.content);
            returned[phase].bytes += bytes;
            returned[phase].images += images;
          }
    }
  need(calls.size, "No model calls between these marks");
  ledger.models = [...models].sort();
  // The marks cover the whole run, so a phase it never entered really cost zero.
  for (const phase of phases)
    Object.assign(ledger.phases[phase], {
      seconds: 0,
      calls: 0,
      input: 0,
      cachedInput: 0,
      output: 0,
      toolReturnBytes: returned[phase].bytes,
      toolReturnImages: returned[phase].images,
    });
  for (const [i, { phase, at }] of marks.entries())
    if (phase !== "stop")
      ledger.phases[phase].seconds! +=
        (Date.parse(marks[i + 1].at) - Date.parse(at)) / 1000;
  for (const { phase, usage: u } of calls.values()) {
    const row = ledger.phases[phase];
    const cached = u.cache_read_input_tokens ?? 0;
    row.calls! += 1;
    row.cachedInput! += cached;
    row.input! +=
      cached + (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
    row.output! += u.output_tokens ?? 0;
  }
  return ledger;
}

export function check(ledger: Ledger) {
  need(ledger.schema === "playx/cost/1", "Unexpected schema");
  for (const phase of phases) {
    const row = ledger.phases[phase];
    for (const key of fields)
      need(
        row[key] === null || (Number.isFinite(row[key]) && row[key]! >= 0),
        `${phase}.${key} needs a number, or null when unmeasured`,
      );
    need(
      (row.input === null) === (row.cachedInput === null) &&
        (row.cachedInput ?? 0) <= (row.input ?? 0),
      phase + ": cachedInput is part of input",
    );
  }
  return ledger;
}
type Total = { value: number | null; partial: boolean };
export function totals(ledger: Ledger) {
  const rows = phases.map((p) => check(ledger).phases[p]);
  const sum = (pick: (r: Row) => number | null): Total => {
    const known = rows.map(pick).filter((v) => v !== null);
    return {
      value: known.length ? known.reduce((a, b) => a + b, 0) : null,
      partial: known.length > 0 && known.length < rows.length,
    };
  };
  const fresh = (r: Row) =>
    r.input === null || r.cachedInput === null ? null : r.input - r.cachedInput;
  return {
    ...(Object.fromEntries(fields.map((k) => [k, sum((r) => r[k])])) as Record<
      (typeof fields)[number],
      Total
    >),
    uncachedInput: sum(fresh),
    // Tool returns are already inside the next input. Never add them here.
    uncachedPlusOutput: sum((r) => {
      const input = fresh(r);
      return input === null || r.output === null ? null : input + r.output;
    }),
  };
}
export function report(ledgers: Ledger[]) {
  const show = (v: number | null, partial = false) =>
    v === null
      ? "未测"
      : (Math.round(v * 100) / 100).toLocaleString("en-US") +
        (partial ? "（部分）" : "");
  const out: string[] = [];
  for (const l of ledgers) {
    const all = totals(l);
    const row = (name: string, cells: string[]) =>
      `|${[name, ...cells].join("|")}|`;
    const line = (name: string, pick: (r: Row) => number | null, t: Total) =>
      row(name, [
        ...phases.map((p) => show(pick(l.phases[p]))),
        show(t.value, t.partial),
      ]);
    const minus = (r: Row) =>
      r.input === null ? null : r.input - r.cachedInput!;
    out.push(
      `### ${l.label || "未命名"}`,
      "",
      `宿主 ${l.host || "未测"} · 模型 ${l.models.join(", ") || "未测"} · 环境 ${{ cold: "冷安装", installed: "已装环境" }[l.environment!] ?? "未测"} · 技术干预 ${show(l.interventions)} · 验收 ${l.passed === null ? "未测" : l.passed ? "通过" : "未通过"}`,
      "",
      "|指标|首次可玩|制作|验收返工|交付|合计|",
      "|---|---:|---:|---:|---:|---:|",
      line("耗时（秒）", (r) => r.seconds, all.seconds),
      line("模型调用", (r) => r.calls, all.calls),
      line("总输入", (r) => r.input, all.input),
      line("其中缓存输入", (r) => r.cachedInput, all.cachedInput),
      line("非缓存输入", minus, all.uncachedInput),
      line("输出", (r) => r.output, all.output),
      line(
        "非缓存输入 + 输出",
        (r) =>
          r.output === null || r.input === null ? null : minus(r)! + r.output,
        all.uncachedPlusOutput,
      ),
      line(
        "工具回传文字（字节，已含于输入）",
        (r) => r.toolReturnBytes,
        all.toolReturnBytes,
      ),
      line(
        "工具回传图片（张，已含于输入）",
        (r) => r.toolReturnImages,
        all.toolReturnImages,
      ),
      line("媒体成本（美元）", (r) => r.mediaCostUSD, all.mediaCostUSD),
      "",
    );
  }
  return out.join("\n");
}

function main([op, file, ...rest]: string[]) {
  const json = (f: string) => JSON.parse(fs.readFileSync(f, "utf8"));
  if (op === "template")
    return console.log(JSON.stringify(template(file), null, 2));
  if (op === "mark" && file && rest.length === 1) {
    const marks = addMark(fs.existsSync(file) ? json(file) : [], rest[0]);
    return fs.writeFileSync(file, JSON.stringify(marks, null, 2) + "\n");
  }
  if (op === "collect" && file && rest.length)
    return console.log(
      JSON.stringify(
        collect(
          json(file),
          rest.map((f) => fs.readFileSync(f, "utf8")),
        ),
        null,
        2,
      ),
    );
  if (op === "report" && file)
    return console.log(report([file, ...rest].map((f) => check(json(f)))));
  throw Error(
    "npm run eval:cost -- template [label] | mark <marks.json> <phase|stop> | collect <marks.json> <host-log.jsonl ...> | report <ledger.json ...>",
  );
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 2;
  }
