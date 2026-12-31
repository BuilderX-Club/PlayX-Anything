// Build only the pinned Phaser sources. Keep player code and the offline policy untouched.
import { version as profileVersion } from "../skills/playx-anything/scripts/phaser.mjs";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { inspect, bytes } from "../src/core.js";
const pkg = createRequire(import.meta.url).resolve("phaser/package.json");
const base = path.dirname(pkg),
  root = path.join(base, "src");
if (JSON.parse(fs.readFileSync(pkg)).version !== profileVersion)
  throw Error("Review Phaser source profile before upgrading");
const changed = new Set();
function replace(source, original, next) {
  if (source.split(original).length !== 2)
    throw Error("Phaser source changed: " + original);
  return source.replace(original, () => next);
}
const edits = {
  "phaser-arcade-physics.js"(s) {
    return replace(
      s,
      "Extend(true, Phaser.GameObjects, require('./gameobjects/world3d'));",
      "",
    );
  },
  "loader/XHRLoader.js"(s) {
    // Retain the upstream inline base64 handler. There is no HTTP fallback.
    const bound = "    var signal = config.signal;";
    if (
      s.split(bound).length !== 2 ||
      !s.includes("file.onBase64Load(fakeXHR);")
    )
      throw Error("Review inline asset loader");
    return (
      s.slice(0, s.indexOf(bound)) +
      '    throw new Error("Phaser offline: import assets as inline data URLs");\n};\nmodule.exports = XHRLoader;'
    );
  },
  "device/Features.js"(s) {
    return replace(
      s,
      "Features.worker = !!window['Worker'];",
      "Features.worker = false;",
    );
  },
  "input/keyboard/keys/Key.js"(s) {
    // Key.location is the hardware key position. Preserve the public accessor.
    s = replace(s, "this.location = 0;", "this.keyPosition = 0;");
    s = replace(
      s,
      "this.location = event.location;",
      "this.keyPosition = event.location;",
    );
    return replace(
      s,
      "module.exports = Key;",
      `Object.defineProperty(Key.prototype, 'location', {
      get: function(){return this.keyPosition;}, set: function(value){this.keyPosition=value;}
   });
   module.exports = Key;`,
    );
  },
  "input/touch/TouchManager.js"(s) {
    // A system-cancelled touch cannot be prevented. Chrome logs an error for trying,
    // which failed every replay that lifts a finger this way.
    const handler = "manager.onTouchCancel(event);\n\n                if (_this.capture)";
    return replace(s, handler, handler.slice(0, -1) + " && event.cancelable)");
  },
  "tweens/TweenManager.js"(s) {
    // Tweens follow the game loop like timers and animations already do. The wall
    // clock made the same controlled frames end at different positions.
    s = replace(
      s,
      "this.startTime = Date.now();",
      "this.startTime = this.scene.sys.game.loop.time;",
    );
    return replace(
      s,
      "var elapsed = Date.now() - this.prevTime;",
      "var elapsed = this.scene.sys.game.loop.time - this.prevTime;",
    );
  },
  "renderer/webgl/wrappers/WebGLVAOWrapper.js"(s) {
    s = replace(s, "layout.location = attributeInfo.location;", "");
    return replace(
      s,
      "var location = layout.location;",
      "var location = attributeInfo.location;",
    );
  },
};
const flags = {
  CANVAS_RENDERER: true,
  WEBGL_RENDERER: true,
  FEATURE_SOUND: true,
  WEBGL_DEBUG: false,
  PLUGIN_CAMERA3D: false,
  PLUGIN_FBINSTANT: false,
};
const result = await build({
  entryPoints: [path.join(root, "phaser-arcade-physics.js")],
  platform: "browser",
  bundle: true,
  target: "es2021",
  format: "esm",
  minify: true,
  write: false,
  legalComments: "eof",
  tsconfigRaw: {},
  define: { global: "globalThis" },
  metafile: true,
  plugins: [
    {
      name: "playx-phaser-2d",
      setup(b) {
        b.onLoad({ filter: /\.js$/ }, ({ path: file }) => {
          const id = path.relative(root, file).split(path.sep).join("/");
          if (id.startsWith("../")) return;
          let contents = fs.readFileSync(file, "utf8");
          if (Object.hasOwn(edits, id)) {
            contents = edits[id](contents);
            changed.add(id);
          }
          contents = contents.replace(
            /\btypeof (CANVAS_RENDERER|WEBGL_RENDERER|FEATURE_SOUND|WEBGL_DEBUG|PLUGIN_CAMERA3D|PLUGIN_FBINSTANT)\b/g,
            (_, name) => String(flags[name]),
          );
          return { contents, loader: "js" };
        });
      },
    },
  ],
});
for (const key of Object.keys(edits))
  if (!changed.has(key)) throw Error("Missing Phaser patch " + key);
if (
  Object.keys(result.metafile.inputs).some((k) =>
    /\/(world3d|matter-js)\//.test(k),
  )
)
  throw Error("Unexpected 3D or Matter subsystem");
const code = result.outputFiles[0].text;
const { report } = inspect([
  ["index.html", bytes("<canvas></canvas><script>" + code + "</script>")],
]);
if (report.issues.length) throw Error(JSON.stringify(report.issues));
fs.rmSync("dist/phaser/starter", { recursive: true, force: true });
fs.mkdirSync("dist/phaser", { recursive: true });
for (const name of ["phaser.d.ts", "matter.d.ts"])
  fs.copyFileSync(path.join(base, "types", name), "dist/phaser/" + name);
const events = createRequire(pkg).resolve("eventemitter3");
fs.writeFileSync(
  "dist/phaser/LICENSE.md",
  fs.readFileSync(path.join(base, "LICENSE.md"), "utf8") +
    "\n" +
    fs.readFileSync(path.join(path.dirname(events), "LICENSE"), "utf8"),
);
fs.writeFileSync("dist/phaser/engine.js", code);
console.error("Phaser offline ESM", Buffer.byteLength(code), "bytes");

fs.writeFileSync(
  "dist/phaser/tsconfig.json",
  JSON.stringify(
    {
      compilerOptions: {
        target: "ES2021",
        module: "ESNext",
        moduleResolution: "Bundler",
        strict: true,
        noEmit: true,
        isolatedModules: true,
        verbatimModuleSyntax: true,
        skipLibCheck: true,
        types: [],
        paths: {
          phaser: ["./types/phaser.d.ts"],
          "playx/feel": ["./vendor/playx/feel.ts"],
          "playx/stagecraft": ["./vendor/playx/stagecraft.ts"],
          "playx/soundscape": ["./vendor/playx/soundscape.ts"],
          "playx/coach": ["./vendor/playx/coach.ts"],
          "playx/forge": ["./vendor/playx/forge-runtime.d.mts"],
          "playx/effects": ["./vendor/playx/effects.ts"],
          "playx/language": ["./vendor/playx/language.ts"],
          "playx/walk": ["./vendor/playx/walk.ts"],
        },
      },
    },
    null,
    2,
  ),
);
