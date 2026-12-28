import { field } from "./field.js";
import { compile } from "../skills/playx-anything/scripts/playx.mjs";
import { makeForm } from "../skills/playx-anything/assets/forms.js";
import { glb } from "../skills/playx-anything/assets/glb.js";
import fs from "node:fs";
fs.mkdirSync("out", { recursive: true });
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
for (const name of [
  "revision",
  "nap",
  "chongqing",
  "stamps",
  "rush",
  "grind",
  "diner",
  "cable",
]) {
  const source = fs.readFileSync("examples/" + name + ".js", "utf8");
  fs.writeFileSync("out/" + name + ".html", canvasGame(source));
  fs.writeFileSync(
    "out/" + name + "-proofs.html",
    canvasGame(source, "", true),
  );
}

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
