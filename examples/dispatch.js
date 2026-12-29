// Repository entry for the standalone sample that also ships with the Skill.
import fs from "node:fs";
import { dispatchBuild } from "../skills/playx-anything/scripts/dispatch.mjs";
export function buildDispatch() {
  fs.mkdirSync("out", { recursive: true });
  fs.writeFileSync("out/dispatch.html", dispatchBuild());
}
