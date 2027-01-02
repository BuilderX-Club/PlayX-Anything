import { actingKit } from "../assets/acting.js";
import { figureKit } from "../assets/figure.js";
import { motionKit } from "../assets/motion.js";
import { puppetKit } from "../assets/puppet.js";
import { dispatchKit } from "./dispatch.mjs";
import { withLicense } from "./attribution.mjs";
import { realpathSync } from "node:fs";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const asset = (n) =>
  fs.readFileSync(new URL("../assets/" + n, import.meta.url), "utf8");
// A game is a trusted local JS source file the agent authored. The builder only reads its text.
export function canvasGame(
  code,
  id = "default",
  proofs = false,
  studio = false,
  sourceFile,
) {
  if (
    code.includes("</script") ||
    /<\/script/i.test(code) ||
    !code.includes("function createGame(")
  )
    throw Error("Supply a local createGame(api) function with no HTML scripts");
  const plates = [
    ...new Set(
      [...code.matchAll(/\bbackdropKit\s*\(\s*(["'])([a-z0-9-]+)\1\s*\)/g)].map(
        (m) => m[2],
      ),
    ),
  ];
  const scenery = plates.length
    ? "const backdropAssets=" +
      JSON.stringify(
        Object.fromEntries(
          plates.map((name) => [
            name,
            "data:image/webp;base64," + landscape(name, sourceFile),
          ]),
        ),
      ) +
      ";\n" +
      asset("backdrop.js") +
      "\n"
    : "";
  const scenes = [
    ...code.matchAll(/\bsceneKit\s*\(\s*(["'])([a-z0-9-]+)\1\s*\)/g),
  ].map((m) => m[2]);
  const art = /\bsceneKit\s*\(/.test(code)
    ? "const sceneAssets=" +
      JSON.stringify(dispatchKit(new Set(scenes))).replaceAll("<", "\\u003c") +
      ";\n" +
      asset("scene.js") +
      "\n"
    : "";
  const styled = /\bfigureKit\s*\(/.test(code);
  const cast = styled || /\bpuppetKit\s*\(/.test(code);
  const motion =
    (cast || /\bmotionKit\s*\(/.test(code) ? motionKit.toString() + "\n" : "") +
    (cast ? puppetKit.toString() + "\n" : "") +
    (styled ? actingKit.toString() + "\n" + figureKit.toString() + "\n" : "");
  const extras = [
    ...(/\bclipKit\s*\(/.test(code) ? ["clip.js"] : []),
    ...(/\btrackKit\s*\(/.test(code) ? ["tracks.js"] : []),
    ...(/\bskeletonKit\s*\(/.test(code) ? ["skeleton.js"] : []),
    ...(/\b(?:tweenKit|trackKit)\s*\(/.test(code) ? ["tween.js"] : []),
    ...(/\b(?:poseKit|clipKit)\s*\(/.test(code) ? ["pose.js"] : []),
    ...(/\bribbonKit\s*\(/.test(code) ? ["ribbon.js"] : []),
    ...(/\bmascotKit\s*\(/.test(code) ? ["mascot.js"] : []),
    ...(/\bfeedbackKit\s*\(/.test(code) ? ["feedback.js"] : []),
    ...(studio ? ["performance.js"] : []),
    ...(/\bdirectionKit\s*\(/.test(code) ? ["direction.js"] : []),
    ...(/\binkStudio\s*\(/.test(code) ? ["print.js"] : []),
    ...(/\btoonStage\s*\(/.test(code) ? ["no-webgl.js", "miniature.js", "toon.js"] : []),
  ]
    .map(asset)
    .join("\n");
  return stageShell(
    asset("stage.js").replace("export function stage", "function stage") +
      "\n" +
      motion +
      scenery +
      art +
      extras +
      "\n" +
      code +
      "\n" +
      stageSetup(id, proofs, studio),
  );
}
function landscape(name, file) {
  const local =
    file &&
    path.resolve(path.dirname(file), "assets", "landscapes", name + ".webp");
  const selected =
    local && fs.existsSync(local)
      ? local
      : new URL("../assets/landscapes/" + name + ".webp", import.meta.url);
  return fs.readFileSync(selected, "base64");
}
export function stageShell(js) {
  if (/<\/script/i.test(js)) throw Error("Unexpected inline script boundary");
  return withLicense(asset("stage.html")).replace("/*MODULES*/", () => js);
}
export function stageSetup(id, proofs, studio) {
  return studio
    ? "const edition=/*PLAYX_DRAFT_V1*/{};stage(document.querySelector('canvas'),createGame,edition.look,false,edition)"
    : proofs
      ? `
 document.querySelector('canvas').remove()
 const header=document.createElement('h1')
 header.textContent='PLAYX / 选择画面方向'
 const holder=document.createElement('section')
 holder.id='proofs'
 document.body.append(header,holder)
 for(const look of directions){
  const panel=document.createElement('article'),canvas=document.createElement('canvas')
  const title=document.createElement('h2'),caption=document.createElement('p')
  title.textContent=look.title;caption.textContent=look.note
  panel.append(canvas,title,caption)
  holder.append(panel)
  const view=stage(canvas,createGame,look.id,true);view.game.ready?.then(view.draw)
 }`
      : `stage(document.querySelector('canvas'),createGame,${JSON.stringify(id).replaceAll("<", "\\u003c")})`;
}
if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  const [file, out, variant] = process.argv.slice(2);
  if (!file || !out)
    throw Error("stage.mjs <authored.js> <new.html> [variant|--proofs]");
  const code = fs.readFileSync(file, "utf8");
  fs.writeFileSync(
    out,
    canvasGame(code, variant, variant === "--proofs", false, file),
    {
      flag: "wx",
    },
  );
}
