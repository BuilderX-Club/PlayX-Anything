// The page of the film and the scripts it runs: the pinned engine once, and the part again
// for every value of the number.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, context, type BuildOptions, type Plugin } from "esbuild";
import { kits, loaders, runtime } from "../../src/phaser.js";
import { isThree, three, threeFile } from "../../src/three.js";

const here = fileURLToPath(new URL("../../src/breakdown/", import.meta.url));
export const shape = {
  tall: {
    size: [1080, 1920],
    stage: [1080, 960],
    strip: 130,
    type: [30, 44],
    css: `#caption{left:60px;right:60px;top:84px;height:176px;font-size:64px;text-align:center;align-items:center}
#look{left:0;top:280px}#panel{left:0;right:0;top:1400px;height:420px;padding:0 56px}#play{left:0;top:280px;width:1080px;height:1560px}`,
    words: 64,
  },
  wide: {
    size: [1920, 1080],
    stage: [1040, 880],
    strip: 130,
    type: [26, 38],
    css: `#caption{left:1120px;width:720px;top:90px;height:250px;font-size:60px;align-items:end;justify-content:start}
#look{left:30px;top:30px}#panel{left:1120px;width:740px;top:390px;height:600px}#play{left:30px;top:40px;width:1060px;height:1000px}`,
    words: 60,
  },
} as const;
export function html(
  size: keyof typeof shape,
  theme: { ink: string; accent: string },
) {
  const { css, stage, strip, words: type } = shape[size],
    [width, height] = stage;
  return `<!doctype html><html data-ink="${theme.ink}" data-accent="${theme.accent}"><meta charset="utf-8"><title>breakdown</title>
<style>
*{box-sizing:border-box;margin:0}html,body{height:100%;overflow:hidden;background:${theme.ink};color:#f9f8f1;font-family:system-ui,sans-serif}
body{background:radial-gradient(circle at 50% 38%,#ffffff17,#ffffff00 62%) ${theme.ink}}
body>*{position:absolute}#caption{display:flex;justify-content:center;font-weight:800;line-height:1.24;overflow:hidden;text-wrap:balance}
#look{width:${width}px;height:${height + strip}px}#look>*{position:absolute;left:0;top:0}#part canvas{display:block}
#file{font:600 28px ui-monospace,"SF Mono",Menlo,Consolas,monospace;color:#ffffff99;height:54px}
#rows{height:calc(100% - 54px);overflow:hidden;font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;line-height:1.45}
#rows p{display:flex}#rows p::before{content:attr(data-line);color:#ffffff4d;min-width:3.4ch;padding-right:1.2ch;text-align:right;flex:none}
code{font:inherit;white-space:pre-wrap;overflow-wrap:anywhere;color:#e9ecf5}.note{color:#ffffff66}
#lit{white-space:nowrap;font-weight:800;color:${theme.accent};border-radius:.25em;padding:.06em 0;box-shadow:inset 0 0 0 .08em ${theme.accent}}
#lit.own{background:${theme.accent};color:${theme.ink}}
#play{object-fit:contain;display:none}#veil{inset:0;background:${theme.ink}}
[data-kind=play] #play{display:block}[data-kind=play] :is(#look,#panel){display:none}.bare :is(#over,#veil){display:none}
${css}</style>
<div id="caption" data-size="${type}"></div><div id="look"><div id="part"></div><canvas id="over" width="${width}" height="${height + strip}"></canvas></div>
<div id="panel"><div id="file"></div><div id="rows"></div></div><img id="play" alt=""><div id="veil"></div>
<script src="engine.js"></script><script src="page.js"></script></html>`;
}

// The engine loads once. A part is its own small script, and asks the page for it.
function engine(dir: string, used: Set<string>): Plugin {
  return {
    name: "playx-breakdown-engine",
    setup(b) {
      b.onResolve({ filter: /^(phaser|three)(\/|$)/ }, ({ path: name }) => {
        if (!isThree(name) && name !== "phaser") return;
        used.add(name);
        return { namespace: "engine", path: name };
      });
      b.onLoad({ namespace: "engine", filter: /./ }, ({ path: name }) => ({
        loader: "js",
        contents: `module.exports={__esModule:true,...globalThis.playxEngine[${JSON.stringify(name)}]}`,
      }));
      b.onResolve(
        { filter: /^playx\/breakdown(\/three)?$/ },
        ({ path: name }) => ({
          path: path.join(
            here,
            name.endsWith("three") ? "three.ts" : "parts.ts",
          ),
        }),
      );
    },
  };
}
const common = (dir: string): BuildOptions => ({
  absWorkingDir: dir,
  bundle: true,
  write: false,
  metafile: true,
  format: "iife",
  target: "es2022",
  legalComments: "none",
  logLevel: "silent",
  tsconfigRaw: {
    compilerOptions: { useDefineForClassFields: true, alwaysStrict: true },
  },
  loader: loaders as BuildOptions["loader"],
});
export async function engineScript(dir: string, used: Set<string>) {
  const names = [...used];
  const result = await build({
    ...common(dir),
    stdin: {
      resolveDir: dir,
      contents:
        names
          .map((n, i) => `import * as m${i} from ${JSON.stringify(n)};`)
          .join("") +
        `globalThis.playxEngine={${names.map((n, i) => `${JSON.stringify(n)}:m${i}`).join()}};`,
    },
    plugins: [
      {
        name: "playx-pinned-engine",
        setup(b) {
          b.onResolve(
            { filter: /^(phaser|three)(\/|$)/ },
            ({ path: name }) => ({
              path: isThree(name)
                ? path.join(three, threeFile(name))
                : path.join(runtime, "engine.js"),
            }),
          );
        },
      },
    ],
  });
  return result.outputFiles![0].text;
}

// One script per value. Only the chosen number in the chosen file differs.
export async function partBuilder(
  dir: string,
  used: Set<string>,
  file: string,
  put: (v: string) => string,
) {
  let value = "";
  const target = fs.realpathSync(path.join(dir, file));
  const job = await context({
    ...common(dir),
    stdin: {
      resolveDir: dir,
      loader: "ts",
      contents:
        'import {parts} from "./breakdown";(window as any).playxFilm.load(parts);',
    },
    alias: kits(dir),
    plugins: [
      engine(dir, used),
      {
        name: "playx-number",
        setup(b) {
          b.onLoad({ filter: /\.ts$/ }, (a) =>
            fs.realpathSync(a.path) === target
              ? {
                  contents: put(value),
                  loader: "ts",
                  resolveDir: path.dirname(a.path),
                }
              : undefined,
          );
        },
      },
    ],
  });
  return {
    async script(next: string) {
      value = next;
      const result = await job.rebuild();
      const inputs = Object.keys(result.metafile!.inputs).map((f) =>
        path.resolve(dir, f),
      );
      if (
        !inputs.some((f) => fs.existsSync(f) && fs.realpathSync(f) === target)
      )
        throw Error(
          `breakdown.ts never uses ${file}, so its number cannot move the picture`,
        );
      return result.outputFiles![0].text;
    },
    done: () => job.dispose(),
  };
}

export async function pageScript() {
  const result = await build({
    ...common(here),
    entryPoints: [path.join(here, "page.ts")],
    minify: true,
  });
  return result.outputFiles![0].text;
}
