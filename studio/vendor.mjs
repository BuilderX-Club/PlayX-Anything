// Rebuild from a local Rigby2D source tree. No download during installation.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
const cwd = resolve(process.argv[2]);
const license = readFileSync(resolve(cwd, "LICENSE-MIT"), "utf8");
const bundle = execFileSync(
  process.argv[3] || "esbuild",
  [
    "--bundle",
    "--format=iife",
    "--global-name=core",
    "--minify",
    "--target=es2022",
    "--legal-comments=inline",
  ],
  {
    cwd,
    encoding: "utf8",
    input: 'export { Pose, readSkeletonJson } from "./src/core/index.js";',
  },
);
writeFileSync(
  new URL("rigby.js", import.meta.url),
  `/* Rigby2D JS core, bundled and minified for PlayX. See NOTICE.md.
${license}*/
export function loadRigby(){
${bundle}
return core;
}
`,
);
