// Node 22-compatible in-memory TS loader. No installs, browsers or model providers.
import { restrictedTravel } from "./search.mjs";
import { build } from "esbuild";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { kits } from "../src/phaser.js";
const root = fileURLToPath(new URL("../", import.meta.url));
const compiled = await build({
  absWorkingDir: root,
  entryPoints: ["evals/quality.ts"],
  plugins: [
    {
      name: "nap-rules",
      setup(b) {
        b.onResolve({ filter: /^playx-test:nap$/ }, () => ({
          path: path.join(root, "examples/nap.js"),
        }));
        b.onLoad(
          { filter: /[/\\]examples[/\\]nap\.js$/ },
          ({ path: file }) => ({
            contents: fs.readFileSync(file, "utf8") + "\nexport {createGame}",
          }),
        );
      },
    },
  ],
  metafile: true,
  write: false,
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node22",
  alias: kits(path.join(root, "examples/cloud-post")),
});
const js = compiled.outputFiles[0].contents;
export const fingerprint = createHash("sha256")
  .update(js)
  .update(fs.readFileSync(new URL("./search.mjs", import.meta.url)))
  .digest("hex");
export const {
  measure: rules,
  flight,
  Pond,
  pondTest,
  report,
  compare,
  reviewTemplate,
  travelRoute,
} = await import(
  "data:text/javascript;base64," + Buffer.from(js).toString("base64")
);

export function measure() {
  const result = rules();
  const catalog = JSON.parse(
    fs.readFileSync(path.join(root, "examples/catalog.json")),
  );
  for (const t of result.targets) {
    const row = catalog.find((g) => g.id === t.id);
    const item = t.active
      ? row
      : row?.alternates?.find((a) => a.variant === t.variant);
    if (
      !item ||
      (item.variant ?? "main") !== t.variant ||
      item.ruleSource !== t.rule ||
      !Object.keys(compiled.metafile.inputs).some(
        (file) => file.split(path.sep).join("/") === item.ruleSource,
      )
    )
      throw Error("Unbound rule target: " + t.id + "/" + t.variant);
  }
  return result;
}
if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [baseline, ...extra] = process.argv.slice(2);
  if (extra.length)
    throw Error("node evals/quality.mjs [previous-metrics.json]");
  const dir = path.join(root, "out/p1-quality");
  const data = { ...measure(), fingerprint };
  data.restrictedTravel = await restrictedTravel(
    travelRoute,
    data.valley.total,
  );
  const comparison = baseline
    ? compare(JSON.parse(fs.readFileSync(baseline, "utf8")), data)
    : null;
  fs.mkdirSync(dir, { recursive: true });
  const save = (name, body, options) =>
    fs.writeFileSync(path.join(dir, name), body, options);
  const json = (o) => JSON.stringify(o, null, 2) + "\n";
  save("metrics.json", json(data));
  const snapshot = "metrics-" + fingerprint.slice(0, 12) + ".json";
  if (!fs.existsSync(path.join(dir, snapshot)))
    save(snapshot, json(data), { flag: "wx" });
  const witness = data.restrictedTravel;
  save(
    "report.md",
    report(data, comparison) +
      "\n\n## 限制策略实验 · 不行走能否集齐六色\n\n" +
      (witness.sequence
        ? "反例（地点从 0 编号） " +
          witness.sequence.join(" → ") +
          "。行走 " +
          witness.outcome.metres +
          " 米，采集 " +
          witness.outcome.colours +
          " 色。"
        : "本次预算内未发现反例。") +
      "种子 " +
      witness.seed +
      "，试验 " +
      witness.runs +
      " 次。\n",
  );
  const review = "review-" + fingerprint.slice(0, 12) + ".json";
  if (!fs.existsSync(path.join(dir, review)))
    save(review, json(reviewTemplate()), { flag: "wx", mode: 0o600 });
  console.log(
    "out/p1-quality/report.md · out/p1-quality/metrics.json · out/p1-quality/" +
      review,
  );
  if (data.failures.length) {
    console.error(data.failures);
    process.exitCode = 1;
  }
}
