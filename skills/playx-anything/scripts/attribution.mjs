import { readFileSync } from "node:fs";

const read = (file) =>
  readFileSync(new URL("../" + file, import.meta.url), "utf8");
const attribution = read("NOTICE");
const license = read("LICENSE");
if ([attribution, license].some((s) => s.includes("-->"))) {
  throw Error("Invalid HTML notice");
}

// Preserve the doctype and early charset declaration. The comment travels with
// the embedded runtime, including when a game is saved out of the arcade.
export function withLicense(html) {
  return (
    html +
    "\n<!--\nPlayX runtime and template only · SPDX-License-Identifier: Apache-2.0\n" +
    attribution +
    license +
    "-->\n"
  );
}
