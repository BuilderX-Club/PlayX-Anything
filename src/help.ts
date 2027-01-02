// playx <command> --help. One screen that is enough to use a command without
// reading its source. Other commands show their lines from the full usage text.
import path from "node:path";
import { usage } from "../src/hosts.js";
import { shared } from "../src/phaser.js";
import { profile } from "../src/profile.js";
import { addons, version as threeVersion } from "../src/three.js";
import { version } from "../skills/playx-anything/scripts/phaser.mjs";

const shots = `  {"shots":[
    {"part":"lotus","file":"paint.ts",
     "code":["lotus(c, x, y + 9, 43, complete ? 1 : 0.39);"],
     "number":{"text":"0.39","from":1,"to":0.05},
     "mark":{"kind":"slider","at":"lotus"},
     "caption":{"en":"Half shut until every firefly is found","zh":"萤火没收齐，莲花半开"}},
    {"reveal":{"from":"bridge","to":"win"},"caption":{"en":"In the game","zh":"放进游戏里"}}]}`;
const screens: Record<string, (lang?: string) => string> = {
  create: () => `
Copies a small working game into a new folder. Its parent folder must exist.

  game.ts        scene and rules. The entry for build, verify and release
  shell.html     page around the game. Keep one <title> and the /*GAME*/ line
  offline.json   replay for verify and release. See playx plan --help
  assets.d.ts, tsconfig.json, types/   editor support, never shipped

  (default)                blank Phaser ${version} scene, one tap and a restart. The canvas
                           fills the page, sharp on phones. Place things in layout()
  --template blank-3d      blank Three.js scene for real depth. Same tap and restart
  --template moonbloom     a place to walk through: ground, stick and keys, one change
                           that spreads from a touch
  --template pond-lights   undo, conditional moves and hints computed from rules
  --template cloud-post    a held jump, a tracking camera, one input for touch and keys
  --canvas                 a one-gesture toy on Canvas Stage, without Phaser`,

  build: () => `
Type-checks the entry and writes one HTML file that plays offline.

  Bundled      every .ts the entry imports, shell.html, and imported
               .png .jpg .webp .svg .wav .mp3 .woff2 files, each as a data: URL
               string. A path written as text is not bundled. Phaser takes a font in
               preload: this.load.font("Title", font, "woff2")
               .glb models arrive as bytes, for GLTFLoader.parseAsync
  Engine       whichever the entry imports, never both:
               phaser   ${version} with Arcade Physics. No Matter or World3D
               three    ${threeVersion}, WebGL 2, with these addons:
${addons.map((a) => "                        three/addons/" + a).join("\n")}
  Credits      CREDITS.md beside the entry travels with the game
  look, --proofs   for --canvas projects only

check, verify, pack and release stop on:
  over ${profile.maxBytes / 1e6} MB, or ${profile.scene.maxBytes / 1e6} MB for a place to walk through that declares
    ${profile.scene.mark} in shell.html
  no canvas, any network API or remote URL
  <a> <link> <form> <iframe> <base> <object> <embed>, inline on… handlers
  open() and location changes. Rename a method of your own called open

Optional modules, imported by name and shipped with source.zip. feel and stagecraft
need Phaser, vista needs Three.js:
  playx/feel         one event drives sound, camera and picture. Safe touch contact
  playx/soundscape   short procedural sounds and a quiet background, with mute
  playx/effects      press, jump, stamp and miss sounds with a #sound button
  playx/stagecraft   image sheets, one-shot clips, an action queue, frame anchors
  playx/forge        gait by distance, frame events, hit stop
  playx/coach        undo cost, hints and stars computed from rules
  playx/language     Chinese and English players
  playx/walk         keys, stick and drag to look, solid things, one clock, a wave
                     that spreads from a spot. No engine, so rules run in a test
  playx/vista        light, haze, shadows, plants by the thousand and a canvas
                     that suits the device. showSights tells verify where the
                     landmarks are. Example: --template moonbloom
  Typed source: ${path.relative(process.cwd(), shared) || "."}
  A playx/feel example: "One event, one response" in references/production.md`,

  plan: () => `
Plays the game and drafts a replay from inputs that change #state. It never
overwrites a file or claims a win. Write the plan by hand if #state changes by itself.

  {"size":[390,844],"mobile":true,"fixedClock":true,"steps":[
    {"touch":[195,422]},
    {"expect":{"selector":"#state","text":"count 1"}},
    {"down":"ArrowRight"},{"tick":30},{"up":"ArrowRight"},
    {"expect":{"selector":"#state","text":"won","proves":"success"}},
    {"capture":"won"}]}

2–160 steps, one key each. Points are [x,y] in page pixels.
  touch [x,y]   swipe [x1,y1,x2,y2]   trail [[x,y],…]   tap "selector"
  touchDown "selector" or [x,y]   touchMove   touchUp true   touchCancel true
      touch steps need "mobile":true
  click "selector"   drag [x1,y1,x2,y2]      mouse
  key "Space"   down "ArrowLeft"   up "ArrowLeft"
  tick 30       frames at 60 per second, up to 900. Needs "fixedClock":true, and then
                animation frames run only on tick. Phaser reads a key on the next tick
  wait 500      real milliseconds, up to 4000
  expect        selector is visible and contains text. "proves" goes inside expect:
                success, contrast (any different outcome) or reset (undo or restart)
  capture "name"   screenshot, also usable in promo
  resize [844,390]   layout true or ["#undo"]   controls stay inside the screen

A place to walk through names its landmarks with showSights from playx/vista. Then:
  view {"name":"gate","shows":["arch","moon"]}   screenshot. Each landmark is inside the
                picture, at least 0.08 of its short side ("least"), and not behind the
                ground, text or a button
  walk {"to":"arch","within":1.5}   turns and walks there with the stick, or with the
                mouse and arrow keys. Gives up after 120 s or six ways around. Distance
                is along the ground, so expect the state you want on arrival
  film {"name":"bloom","ticks":300,"shots":5}   plays on and takes bloom-1 to bloom-5.
                Fails if nothing visible changes
  walk and film need "fixedClock":true

Beside steps:
  "without":{"reset":"An endless toy"}   why a game has no such outcome
  "promo":{"lang":"en","title":"…","hook":"…","controls":"…","shots":["won"],"hero":"won"}
  "reducedMotion":false   when the game skips movement under reduced motion`,

  verify: () => `
Builds the source, seals the ZIP and plays it. The plan is offline.json beside the
entry unless named. Needs Chrome or Edge. playx doctor --require-browser checks that.

  --quick   default. Opens once: page errors, network attempts, a first input
            that changes #state, visible controls inside the screen
  --full    adds the whole replay, 320×568, 390×844, 844×390 and 1200×800,
            rotation without losing progress, and the promo kit
  --release folder   with --full, compares a release that already exists. It does
            not make one. Run playx release first

A plan with view, walk or film plays again at 390×844 and 844×390. The report adds
landmark sizes, walking times, file size and the time this computer's graphics card
needs for a frame of the opening screen, not of what comes later. scene.png shows all
pictures side by side: look at it. A page that declares
${profile.scene.mark} needs at least one view.

The first input and its expect repeat at every size, at the same place inside the
same element. If a canvas moves its buttons between sizes, start with a key.
Status incomplete lists outcomes no expect "proves". See playx plan --help.
A failure prints step, last input, expected and actual. The complete record and
screenshots are in .playx/runs.`,

  release: () => `
Replays the plan on the sealed ZIP, then writes a folder that must not exist yet.

  index.html    double-click to play
  game.zip      the only file for a platform upload
  source.zip    editable project with its shared modules and licenses
  promo/        share.png 1200×630, story.png 1080×1920, post.txt, and trailer.mp4
                when FFmpeg is present and the plan uses fixedClock. It is silent,
                and a shot in which nothing moves is left out
  report.json, draft.json and the captures   evidence, keep private

HTML or ZIP input needs the plan named and has no source.zip. Nothing is uploaded.`,

  breakdown: (lang) =>
    lang === "zh"
      ? `
拆解片：把作品的一个部分单独放在素底上，旁边是真实源码，点亮一个数字，数字一变画面就跟着变。
每个数值都会用改过的源码重新构建这一部分，所以画面就是游戏真实的结果。成片静音，每个字幕写全的语言各出一条。

game.ts 旁边要有两个文件。试玩包和源码包都不会带上它们：
  breakdown.ts     export const parts: Parts，类型来自 playx/breakdown。每个部分拿到一块画布，
                   返回 draw(seconds) 和 marks。三维部分可以用 playx/breakdown/three 的 turntable
  breakdown.json   镜头表，1 到 12 个镜头

${shots}

  file, code   game.ts 旁的源文件和其中一行或几行原文，缩进不限。写错、改过或出现多次都会
               报出文件和最接近的一行。行号自动填写
  number       text 是代码里的原样。一行里有几个相同的数字时，用 after 写出它前面的文字。
               画面从 from 走到 to，最后总会停在代码里的数字
  mark         kind 为 arrow（2 个点）、plane（3 个以上）、curve（2 个以上）、slider（1 个）或
               count（每个东西一个点）。at 是 marks 里的名字
  reveal       播放 offline.json 中两次截图之间的画面，12 到 600 个 tick。then 是变化后的字幕
  size         "tall" 1080×1920（默认）或 "wide" 1920×1080。写在 shots 旁边
  seconds      单个镜头 3 到 12 秒，默认 6 秒

  --quick   不需要 FFmpeg，只出每个镜头的静帧和 sheet.png。先看它，再出成片
  输出      breakdown-zh.mp4、breakdown-en.mp4、sheet.png 和 manifest.json
数字变了而画面看不出变化时会停止。不会上传任何内容。`
      : `
A film of how the game is made: one part alone on a plain stage, the real lines of code
beside it, one number lit, and the picture changing as that number moves. For every value
the part is built again from the source with the number in it, so the picture is what the
game would do. The film is silent. Each language with complete captions gets its own.

Two files beside game.ts. Neither enters the player, game.zip or source.zip:
  breakdown.ts     export const parts: Parts, typed by playx/breakdown. A part gets an
                   empty canvas and returns draw(seconds) and marks. For a 3D part,
                   turntable from playx/breakdown/three gives the stand, light and camera
  breakdown.json   the shot list, 1 to 12 shots

${shots}

  file, code   a source file beside game.ts and one or more whole lines of it, without the
               indentation. A line that is missing, changed or there twice stops with the
               file and the closest line. Line numbers are filled in
  number       text as the code has it. after is what stands before it, when the same
               number is there twice. The picture goes from, to, and always ends at the
               number in the code
  mark         kind is arrow (2 places), plane (3 or more), curve (2 or more), slider (1)
               or count (one place for each thing). at names an entry of marks
  reveal       plays what happens between two captures of offline.json, 12 to 600 ticks.
               then is the caption after the change
  size         "tall" 1080×1920, the default, or "wide" 1920×1080. Goes beside shots
  seconds      3 to 12 for one shot, 6 unless named

  --quick   stills of every shot and sheet.png, without FFmpeg. Look at it before the film
  Writes    breakdown-en.mp4, breakdown-zh.mp4, sheet.png and manifest.json
It stops when the number moves and nothing in the picture does. Nothing is uploaded.`,

  assets: () => `
Lists images, sounds and models under a folder, or what a game uses and leaves
unused: size, transparency, seconds, duplicates and files without a credit.
Reads only. Name each source and license in CREDITS.md beside game.ts.`,

  check: () => `
Static packaging check of a built file, ZIP or folder. Runs no code and needs no
browser. --full prints the whole report. The rules are in playx build --help.`,

  pack: () => `
Seals a checked input into game.zip in a new folder without playing it.
Use playx release for a tested game.`,

  phaser: () => `
  list               topic names
  read <topic> [section]   one short offline API guide for Phaser ${version}
  route <task>       topics for a task in plain words
  audit <game.ts>    removed or excluded APIs in your code`,
};

export function help(command: string, lang = "en") {
  const lines = usage(lang)
    .split("\n")
    .filter((line) =>
      line
        .trim()
        .match(/^playx (\S+)/)?.[1]
        ?.split("|")
        .includes(command),
    );
  if (!lines.length) return;
  return (
    lines.join("\n") + (screens[command] ? "\n" + screens[command](lang) : "")
  );
}
export const documented = Object.keys(screens);
