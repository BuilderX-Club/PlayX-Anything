import { withLicense } from "./attribution.mjs";
import fs from "node:fs";
const load = (file) =>
  fs.readFileSync(new URL("../assets/" + file, import.meta.url), "utf8");
const html = withLicense(load("flight.html"))
  .replace("/*RENDERER*/", () => load("miniature.js"))
  .replace("/*FLIGHT*/", () => load("flight.js"));
if (!process.argv[2]) throw Error("flight.mjs <new HTML file>");
fs.writeFileSync(process.argv[2], html, { flag: "wx" });
