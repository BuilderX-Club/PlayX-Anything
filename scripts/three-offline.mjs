import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";

export const offlineMeta =
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'\">";
export const threeRoot = path.resolve(
  path.dirname(createRequire(import.meta.url).resolve("three")),
  "..",
);
export const threeLicense = fs.readFileSync(
  path.join(threeRoot, "LICENSE"),
  "utf8",
);

if (
  threeLicense.trim() !==
  fs
    .readFileSync(
      new URL("../examples/jialing/THREE-LICENSE.txt", import.meta.url),
      "utf8",
    )
    .trim()
)
  throw Error("Review Three.js license before rebuilding");
export function replaceOnce(src, find, replacement) {
  if (src.split(find).length !== 2)
    throw Error(
      "Review offline GLTFLoader patch for installed Three.js: " +
        find.slice(0, 35),
    );
  return src.replace(find, () => replacement);
}
export const offlineLoader = {
  name: "offline-three-gltf",
  setup(b) {
    b.onLoad({ filter: /GLTFLoader\.js$/ }, (args) => {
      let src = fs.readFileSync(args.path, "utf8");
      src = replaceOnce(
        src,
        "this.textureLoader = new ImageBitmapLoader( this.options.manager );",
        "this.textureLoader = new TextureLoader( this.options.manager );",
      );
      src = replaceOnce(
        src,
        "isObjectURL = true;\n\t\t\t\tconst blob = new Blob( [ bufferView ], { type: sourceDef.mimeType } );\n\t\t\t\tsourceURI = URL.createObjectURL( blob );\n\t\t\t\treturn sourceURI;",
        "return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(new Blob([bufferView], { type: sourceDef.mimeType || 'image/png' })); });",
      );
      return { contents: src, loader: "js" };
    });
  },
};

export async function threeOffline(here, input) {
  const bundled = await build({
    absWorkingDir: here,
    tsconfigRaw: {},
    ...input,
    bundle: true,
    format: "iife",
    target: "es2021",
    minify: true,
    legalComments: "inline",
    write: false,
    plugins: [offlineLoader],
    nodePaths: [path.resolve(here, "../../node_modules")],
    banner: {
      js: "const __offlineFetch=()=>Promise.reject(Error('offline'));",
    },
    define: {
      "process.env.NODE_ENV": '"production"',
      fetch: "__offlineFetch",
      "window.fetch": "__offlineFetch",
      "self.fetch": "__offlineFetch",
      "globalThis.fetch": "__offlineFetch",
    },
  });

  const engineCode = bundled.outputFiles[0].text.replace(/[ \t]+$/gm, "");
  if (/<\/script/i.test(engineCode)) throw Error("Unexpected script boundary");

  return engineCode;
}
