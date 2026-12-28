import {
  readFileSync,
  writeFileSync,
  copyFileSync,
  realpathSync,
  constants,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
import { withLicense } from "../skills/playx-anything/scripts/attribution.mjs";
import { stylebookBuild } from "./tools.js";
import { workspace } from "./project.js";
const read = (file, encoding = "utf8") =>
  readFileSync(new URL(file, import.meta.url), encoding);
export const catalog = JSON.parse(read("catalog.json"));
const api = workspace(catalog);
export function template(id) {
  const t = api.get(id);
  return canvasGame(
    read("../examples/" + t.id + ".js"),
    "default",
    false,
    true,
  );
}
export function studioBuild() {
  const resources = catalog.map((t) => ({
    ...t,
    cover: read("../docs/images/" + t.cover + ".png", "base64"),
    source: template(t.id),
  }));
  const code =
    read("rigby.js").replace(
      "export function loadRigby",
      "function loadRigby",
    ) +
    "\n" +
    read("media.js").replace(
      "export function mediaTools",
      "function mediaTools",
    ) +
    "\n" +
    read("../skills/playx-anything/assets/performance.js") +
    "\nconst kit=" +
    JSON.stringify({
      rig: JSON.parse(read("kite.json")),
      lantern: JSON.parse(read("lantern.json")),
      styles: JSON.parse(read("../skills/playx-anything/assets/styles.json")),
      wing: read("wing.wav", "base64"),
      pop: read("pop.wav", "base64"),
    }).replaceAll("<", "\\u003c") +
    ";\n" +
    workspace.toString() +
    "\nconst catalog=" +
    JSON.stringify(resources).replaceAll("<", "\\u003c") +
    ";\n" +
    read("client.js");
  return withLicense(read("shell.html").replace("/*CLIENT*/", () => code));
}
export function studioCommand(op, input, dest) {
  const write = (file, data) => {
    if (!file) throw Error("Choose a new output filename");
    writeFileSync(file, data, { flag: "wx" });
    console.log(file);
  };
  if (op === "studio") {
    if (!input) throw Error("playx studio <new.html>");
    copyFileSync(
      new URL("./index.html", import.meta.url),
      input,
      constants.COPYFILE_EXCL,
    );
    console.log("Open " + resolve(input));
  } else if (op === "starter") {
    write(
      dest,
      JSON.stringify(
        input === "media"
          ? { format: "playx/media/1", media: {} }
          : api.create(input),
        null,
        2,
      ),
    );
  } else {
    const p = api.validate(JSON.parse(readFileSync(input, "utf8")));
    write(dest, api.render(p, template(p.template)));
  }
}
if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === realpathSync(process.argv[1])
) {
  writeFileSync(new URL("./index.html", import.meta.url), studioBuild());
  writeFileSync(
    new URL("../examples/stylebook.html", import.meta.url),
    stylebookBuild(),
  );
}
