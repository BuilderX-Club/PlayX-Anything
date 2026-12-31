import { buildDispatch } from "./dispatch.js";
import { withLicense } from "../skills/playx-anything/scripts/attribution.mjs";
import { field } from "./field.js";
import { author } from "../studio/author.js";
import {
  compile,
  linkedForm,
  resolve,
} from "../skills/playx-anything/scripts/playx.mjs";
import { makeForm } from "../skills/playx-anything/assets/forms.js";
import { glb } from "../skills/playx-anything/assets/glb.js";
import fs from "node:fs";
fs.mkdirSync("out", { recursive: true });
buildDispatch();
fs.writeFileSync(
  "out/post.html",
  withLicense(
    fs
      .readFileSync("examples/post.html", "utf8")
      .replace(
        '<script src="../skills/playx-anything/assets/water.js"></script>',
        () =>
          "<script>" +
          fs.readFileSync("skills/playx-anything/assets/water.js", "utf8") +
          "</script>",
      ),
  ),
);
for (const [name, data] of [
  ["drift", field()],
  ["album", field(true)],
]) {
  fs.writeFileSync("out/" + name + ".json", JSON.stringify(data, null, 2));
  for (const look of data.looks) {
    const html = compile(data, { style: look.id });
    fs.writeFileSync("out/" + name + "-" + look.id + ".html", html);
  }
}
// Keep the sound bank editable, and use the same event validator as other custom games.
const study = fs.mkdtempSync("out/feast-build-");
try {
  author("perform", [
    "examples/token-feast-media.json",
    "examples/token-feast.js",
    study + "/feast.html",
  ]);
  fs.copyFileSync(study + "/feast.html", "out/token-feast.html");
} finally {
  fs.rmSync(study, { recursive: true, force: true });
}
const data = field();
fs.writeFileSync("out/board.html", compile(data, { review: true }));
fs.writeFileSync(
  "out/workshop.html",
  compile(data, { model: "pulse", review: true }),
);
for (const name of ["pulse", "skiff", "spire", "lens"])
  fs.writeFileSync(
    "out/" + name + ".glb",
    glb(makeForm(data.models, name, data.looks[0]), name),
  );
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
import { catalog } from "./catalog.js";
for (const { id: name, source: file, entry } of catalog.filter(
  (game) => game.canvas,
)) {
  const source = fs.readFileSync(file, "utf8");
  fs.writeFileSync(entry, canvasGame(source, "default", false, false, file));
  fs.writeFileSync(
    "out/" + name + "-proofs.html",
    canvasGame(source, "", true, false, file),
  );
}

// Keep the editable viewer and the linked mesh download on the same source recipe.
const tide = resolve(
  JSON.parse(fs.readFileSync("examples/tide-lantern.json", "utf8")),
);
const copper = tide.looks.find((look) => look.id === "copper");
fs.writeFileSync(
  "examples/tide-lantern.html",
  compile(tide, { review: true, model: "lantern" }),
);
fs.writeFileSync(
  "examples/tide-lantern.glb",
  glb(linkedForm(tide.models, "lantern", copper), "lantern"),
);

const firefly = JSON.parse(fs.readFileSync("examples/firefly.json", "utf8"));
fs.writeFileSync(
  "out/firefly.html",
  compile(firefly, { review: true, model: "邮差" }),
);
for (const look of firefly.looks)
  fs.writeFileSync(
    "out/" + look.id + ".glb",
    glb(makeForm(firefly.models, "邮差", look), "邮差"),
  );
