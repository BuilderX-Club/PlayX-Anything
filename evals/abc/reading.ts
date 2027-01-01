// Where the text a session pulled in through tools came from, in bytes. Each tool
// call counts once and goes to one group. Running a PlayX command is not reading.
import fs from "node:fs";

type Block = {
  type: string;
  id?: string;
  tool_use_id?: string;
  name?: string;
  input?: Record<string, unknown>;
  content?: unknown;
};
export const groups = [
  "guides",
  "help",
  "source",
  "templates",
  "other",
] as const;
export type Reading = Record<(typeof groups)[number], number>;

const verbs = /^(cat|sed|head|tail|ls|find|grep|rg|awk|wc|diff|less)\b/;
// Shell variables do not survive between calls, so each command defines its own.
function expand(command: string) {
  const known = new Map<string, string>();
  for (const [, name, value] of command.matchAll(
    /\b([A-Z][A-Z0-9_]*)=("[^"]*"|'[^']*'|[^\s;&]+)/g,
  ))
    known.set(name!, value!.replace(/["']/g, ""));
  for (let i = 0; i < 3; i++)
    for (const [name, value] of known)
      command = command.replace(
        new RegExp("\\$\\{?" + name + "\\b\\}?", "g"),
        () => value,
      );
  return command.replace(/["']/g, "");
}
// The separate commands of one tool call, without leading variables and cd.
const split = (name: string, input: Record<string, unknown>) =>
  name === "Bash"
    ? expand(String(input.command ?? ""))
        .split(/\n|;|&&|\|\|/)
        .map((s) =>
          s.trim().replace(/^(?:(?:\w+=\S*|cd \S+|do|then|\{|\()\s+)*/, ""),
        )
    : ["cat " + String(input.file_path ?? input.path ?? "")];
export function classify(name: string, input: Record<string, unknown>) {
  const parts = split(name, input);
  // Files under the installed CLI contain a second copy of the Skill.
  const read = parts.filter((s) => verbs.test(s) && !/^sed -i/.test(s));
  const has = (test: RegExp) => read.some((s) => test.test(s));
  const playx = /playx|tools\.mjs|cli\.js/.test(parts.join("\n"));
  if (playx && parts.some((s) => /(--help|\s-h)\b/.test(s) && !verbs.test(s)))
    return "help";
  if (has(/references\/|SKILL\.md/) || parts.some((s) => /phaser read/.test(s)))
    return "guides";
  if (has(/\.playx\/tools/)) return "source";
  if (has(/skills\/playx-anything/)) return "templates";
  return "other";
}
const size = (content: unknown) =>
  Buffer.byteLength(
    Array.isArray(content)
      ? content.map((c: { text?: string }) => c.text ?? "").join("")
      : String(content ?? ""),
  );
export function reading(files: string[]): Reading {
  const calls = new Map<string, Block>(),
    sizes = new Map<string, number>();
  for (const file of files)
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (!line) continue;
      const content = JSON.parse(line).message?.content as unknown;
      if (!Array.isArray(content)) continue;
      for (const b of content as Block[])
        if (b.type === "tool_use") calls.set(b.id!, b);
        else if (b.type === "tool_result")
          sizes.set(b.tool_use_id!, size(b.content));
    }
  const out = Object.fromEntries(groups.map((g) => [g, 0])) as Reading;
  for (const [id, { name = "", input = {} }] of calls)
    out[classify(name, input)] += sizes.get(id) ?? 0;
  return out;
}

// Which files of the Skill and its modules were printed, and in how many tool calls.
// Listing or measuring a file does not count. SKILL.md loads through the Skill tool.
export function opened(files: string[]) {
  const seen = new Map<string, Set<string>>();
  for (const file of files)
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      if (!line) continue;
      const content = JSON.parse(line).message?.content as unknown;
      if (!Array.isArray(content)) continue;
      for (const b of content as Block[]) {
        if (b.type !== "tool_use" || !/^(Bash|Read)$/.test(b.name ?? ""))
          continue;
        for (const part of split(b.name!, b.input ?? {}))
          if (/^(cat|sed -n|head|tail|awk|less)\b/.test(part))
            for (const [name] of part.matchAll(
              /(?:references|runtime|vendor\/playx)\/[\w-]+\.\w+/g,
            ))
              seen.set(name, (seen.get(name) ?? new Set()).add(b.id!));
      }
    }
  return Object.fromEntries([...seen].map(([name, ids]) => [name, ids.size]));
}
