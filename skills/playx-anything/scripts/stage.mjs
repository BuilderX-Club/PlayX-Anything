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
) {
  if (
    code.includes("</script") ||
    /<\/script/i.test(code) ||
    !code.includes("function createGame(")
  )
    throw Error("Supply a local createGame(api) function with no HTML scripts");
  const extras = [
    ...(/\bmascotKit\s*\(/.test(code) ? ["mascot.js"] : []),
    ...(/\bfeedbackKit\s*\(/.test(code) ? ["feedback.js"] : []),
    ...(studio ? ["performance.js"] : []),
    ...(/\bdirectionKit\s*\(/.test(code) ? ["direction.js"] : []),
    ...(/\binkStudio\s*\(/.test(code) ? ["print.js"] : []),
    ...(/\btoonStage\s*\(/.test(code) ? ["miniature.js", "toon.js"] : []),
  ]
    .map(asset)
    .join("\n");
  const setup = studio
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
  stage(canvas,createGame,look.id,true)
 }`
      : `stage(document.querySelector('canvas'),createGame,${JSON.stringify(id).replaceAll("<", "\\u003c")})`;
  return withLicense(asset("stage.html")).replace(
    "/*MODULES*/",
    () =>
      asset("stage.js").replace("export function stage", "function stage") +
      "\n" +
      extras +
      "\n" +
      code +
      "\n" +
      setup,
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  const [file, out, variant] = process.argv.slice(2);
  if (!file || !out)
    throw Error("stage.mjs <authored.js> <new.html> [variant|--proofs]");
  const code = fs.readFileSync(file, "utf8");
  fs.writeFileSync(out, canvasGame(code, variant, variant === "--proofs"), {
    flag: "wx",
  });
}
