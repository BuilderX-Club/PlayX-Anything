#!/usr/bin/env node
// Local authoring adapter. Prompt generation never talks to an external provider.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { inspectAtlas } from "./atlas.mjs";
import { canvasGame } from "./stage.mjs";
const zh = process.env.PLAYX_LANG === "zh";
const t = (a, b) => (zh ? b : a);
const fail = (msg) => {
  throw Error(msg);
};
function load(file, max = 1024 * 1024) {
  const st = fs.statSync(file);
  if (!st.isFile() || st.size > max) fail("Invalid file or size");
  return fs.readFileSync(file);
}
const read = (file) => JSON.parse(load(file));
const field = (v, n) => {
  if (typeof v !== "string" || !v.trim() || v.length > 4000)
    fail("Expected text for " + n);
  return v.trim();
};
function integer(n, min, max) {
  if (!Number.isSafeInteger(n) || n < min || n > max)
    fail("Expected integer in " + min + ".." + max);
  return n;
}
export function prompts(brief) {
  const { identity, style, camera, action, root, poses } = brief;
  for (const k of ["identity", "style", "camera", "action", "root"])
    field(brief[k], k);
  if (!Array.isArray(poses) || poses.length < 2 || poses.length > 48)
    fail("Supply 2–48 poses");
  const hz = 60;
  const master = [
    "Create an original full silhouette in one readable resting pose. Keep all clothing, extremities and held objects within the frame.",
    "Identity: " + identity,
    "World and lighting: " + style,
    "View and framing: " + camera,
    "Registration: " + root,
    "Use the identity reference for construction and proportions. Read edge treatment and lighting from the scene reference. Do not borrow the identity of a different scene actor.",
    "Keep cast shadows and independent effects on separate layers. No typography, guide lines, boxes or background.",
  ].join("\n");
  const columns = integer(
    brief.columns ?? Math.ceil(Math.sqrt(poses.length)),
    1,
    poses.length,
  );
  const rows = Math.ceil(poses.length / columns);
  const loop = brief.loop === true;
  if (brief.loop !== undefined && typeof brief.loop !== "boolean")
    fail("loop must be boolean");
  const exposure = [],
    hold = [];
  let tick = 0;
  const beats = poses.map((key, i) => {
    const ticks = integer(key.ticks, 1, 3600);
    field(key.pose, "pose");
    field(key.contact, "contact");
    if (key.hold !== undefined && typeof key.hold !== "boolean")
      fail("hold must be boolean");
    if (key.hold) hold.push(i);
    const line =
      i +
      1 +
      ". " +
      key.pose +
      " | Support, grip and visibility: " +
      key.contact;
    exposure.push({
      index: i,
      start: tick,
      ticks,
      pivot: pointOrCenter(key.pivot),
      pose: key.pose,
      contact: key.contact,
      hold: !!key.hold,
    });
    tick += ticks;
    return line;
  });
  const key = brief.key ?? "#00ff00";
  if (!/^#[0-9a-f]{6}$/i.test(key)) fail("Use a solid #RRGGBB matte");
  const refs = Object.entries(brief.references ?? {})
    .map(([k, v]) => k + " = " + field(v, "reference"))
    .join("\n");
  const common = [
    "Use the approved master as the identity reference throughout.",
    identity,
    style,
    camera,
    "Root: " + root,
    "Action: " + action,
    "Show intentional weight, gaze or directional cues that suit this subject. Preserve asymmetry and hand ownership. No camera movement, zoom, cropping, effects, text or outside characters.",
  ].join("\n");
  const sheet = [
    common,
    "Transparent sheet, " +
      columns +
      " columns by " +
      rows +
      " rows, " +
      poses.length +
      " separate poses in reading order. Keep unused trailing cells transparent. Allow padding for the whole motion, including airborne poses. Match subject scale in all cells.",
    ...beats,
  ].join("\n");
  const video = [
    common,
    "One uninterrupted take. Use a flat " +
      key +
      " backing, absent from the subject. Avoid ground shadows, lens blur, camera drift and detached particles.",
    loop
      ? "Return to the first stance without pausing twice."
      : "End in the specified final pose.",
    ...exposure.map((e) => (e.start / hz).toFixed(3) + " s: " + beats[e.index]),
  ].join("\n");
  const between = [],
    repair = [];
  for (let i = 0; i < poses.length; i++) {
    const j = (i + 1) % poses.length;
    if (!poses[i].hold && (j || loop))
      between.push(
        [
          "PAIR " + (i + 1) + " → " + (j + 1),
          common,
          "Use both endpoint drawings in order. Draw only the missing passing pose halfway in time. Show how weight travels. Preserve planted contacts until explicitly released. Preserve the far limb behind the torso where occluded.",
          beats[i],
          beats[j],
        ].join("\n"),
      );
    repair.push(
      [
        "REPAIR " + (i + 1),
        common,
        beats[i],
        "Inspect neighboring approved poses. Name the specific defect and correct only its connected area including any dependent occlusion, without changing palette, camera, canvas, timing or other parts. If the pose changes facing, draw the newly visible anatomy.",
      ].join("\n"),
    );
  }
  return {
    "01-master.txt": master,
    "02-sheet.txt": sheet,
    "03-video.txt": video,
    "04-between.txt":
      between.join("\n\n") ||
      "All transitions protected. Keep the authored poses.",
    "05-repair.txt": repair.join("\n\n"),
    "06-review.txt": [
      "Review at intended size on the actual scene. Inspect silhouettes, edge contamination, registration, facing, weight, held objects and release. Replay success, interruption, reset, loop seam and reduced motion. Mark failing frame numbers and review again after local repairs.",
      refs,
    ].join("\n"),
    "timing.json": JSON.stringify(
      { hz, ticks: tick, columns, loop, hold, poses: exposure },
      null,
      2,
    ),
  };
}
export function binding(dir) {
  const file = (name) => path.join(dir, name);
  if (fs.existsSync(file("pose.json"))) {
    const doc = read(file("pose.json"));
    if (
      !doc ||
      doc.format !== "playx/pose/1" ||
      !Number.isFinite(doc.fps) ||
      doc.fps <= 0 ||
      !Number.isFinite(doc.width) ||
      doc.width <= 0 ||
      !Number.isFinite(doc.height) ||
      doc.height <= 0 ||
      !Array.isArray(doc.joints) ||
      !doc.joints.length ||
      doc.joints.includes("__proto__") ||
      !Array.isArray(doc.bones) ||
      !Array.isArray(doc.frames) ||
      !doc.frames.length ||
      doc.frames.some(
        (f, i) =>
          !f ||
          !Number.isFinite(f.t) ||
          (i && f.t <= doc.frames[i - 1].t) ||
          !f.joints2d ||
          typeof f.joints2d !== "object",
      )
    )
      fail("Invalid pose skeleton");
    return { name: "playxPose", helper: "skeletonKit", data: doc };
  }
  if (fs.existsSync(file("tracks.json"))) {
    const { format, tracks } = read(file("tracks.json"));
    if (format !== "playx/tracks/1" || !tracks || !Object.keys(tracks).length)
      fail("Invalid tracks");
    for (const [name, keys] of Object.entries(tracks)) {
      if (
        name === "__proto__" ||
        !Array.isArray(keys) ||
        !keys.length ||
        keys.some(
          (key, i) =>
            !Array.isArray(key) ||
            key.length !== 3 ||
            !key.every(Number.isFinite) ||
            key[0] < 0 ||
            (i && key[0] <= keys[i - 1][0]) ||
            key.slice(1).some((v) => v < 0 || v > 1),
        )
      )
        fail("Invalid track keys");
    }
    return { name: "playxTracks", helper: "trackKit", data: tracks };
  }
  const { format, hz, loop, pivot, frames, width, height, sha256 } = read(
    file("clip.json"),
  );
  if (
    format !== "playx/clip/1" ||
    hz !== 60 ||
    typeof loop !== "boolean" ||
    !Array.isArray(pivot) ||
    pivot.length !== 2 ||
    !pivot.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) ||
    !Array.isArray(frames) ||
    !frames.length
  )
    fail("Invalid clip");
  integer(width, 1, 8192);
  integer(height, 1, 8192);
  for (const f of frames) {
    integer(f.ticks, 1, 3600);
    if (!Array.isArray(f.box) || f.box.length !== 4) fail("Invalid frame");
    const [x, y, w, h] = f.box;
    if (
      integer(x, 0, width) + integer(w, 1, width) > width ||
      integer(y, 0, height) + integer(h, 1, height) > height
    )
      fail("Frame outside atlas");
  }
  const bytes = load(file("atlas.webp"), 16_000_000);
  if (
    bytes.toString("ascii", 8, 12) !== "WEBP" ||
    createHash("sha256").update(bytes).digest("hex") !== sha256
  )
    fail("Atlas does not match clip");
  return {
    name: "playxBakedClip",
    helper: "clipKit",
    data: { hz, loop, pivot, frames, webp: bytes.toString("base64") },
  };
}
export function buildMotion(dir, code, sourceFile) {
  const b = binding(dir);
  if (!new RegExp("\\b" + b.helper + "\\s*\\(").test(code))
    fail("Game must call " + b.helper + "()");
  const data = JSON.stringify(b.data).replaceAll("<", "\\u003c");
  return canvasGame(
    "const " + b.name + "=" + data + ";\n" + code,
    "default",
    false,
    false,
    sourceFile,
  );
}
function preview(dir) {
  const { helper, data } = binding(dir);
  const source =
    helper === "clipKit"
      ? `const clip=clipKit(),frames=playxBakedClip.frames
 const total=clip.duration
 function render(seconds){
 const index=clip.sample(seconds).index
 const [, , w,h]=frames[index].box
 clip.draw(ctx,seconds,440+(playxBakedClip.pivot[0]-.5)*Math.min(780,400*w/h),240+(playxBakedClip.pivot[1]-.5)*Math.min(400,780*h/w),Math.min(780,400*w/h))
 return (index+1)+" / "+frames.length+"   "+(frames[index].generated?"${t("In-between", "补间")}":"${t("Key", "原画")}")
 }`
      : helper === "skeletonKit"
        ? `const skel=skeletonKit(playxPose,{loop:true}),clip={}
 const total=Math.max(0.1,skel.duration)
 function seg(a,b,col,lw){if(!a||!b)return;ctx.beginPath();ctx.lineCap="round";ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.stroke()}
 function render(seconds){
 const s=skel.sample(seconds)
 if(!s)return "0 / "+skel.joints.length+"   ${t("missing", "缺失区间")}"
 let live=0
 for(const [a,b] of skel.bones){
 const pa=s.joints[a],pb=s.joints[b]
 if(pa&&pb)seg([60+pa[0]*340,40+pa[1]*370],[60+pb[0]*340,40+pb[1]*370],a.startsWith("left")?"#5cd6ff":a.startsWith("right")?"#ff8f54":"#ffe082",3)
 }
 for(const p of Object.values(s.joints))if(p){live++;dot(60+p[0]*340,40+p[1]*370,3.5,"#fff")}
 const r=skel.retarget(seconds,{origin:[650,412],height:142,groundY:s.contacts.leftFoot||s.contacts.rightFoot?412:null})
 if(r){
 for(const [a,b] of skel.bones)seg(r.joints[a],r.joints[b],"#9fefd5",4)
 for(const [ok,pt] of [[r.contacts.leftFoot,r.joints.leftAnkle],[r.contacts.rightFoot,r.joints.rightAnkle]])if(ok&&pt)dot(pt[0],pt[1],6,"#53f6a8")
 }
 return live+" / "+skel.joints.length+"   ${t("joints + retarget", "关键点与重定向")}"
 }`
        : `const tracks=trackKit(),clip={}
 const total=${helper === "trackKit" ? Math.max(0.1, ...Object.values(data).map((x) => x.at(-1)[0])) : 0.1}
 function render(seconds){
 let live=0
 tracks.names.forEach((name,i)=>{
 const p=tracks.sample(name,seconds)
 if(!p)return
 live++
 const x=32+p[0]*816,y=35+p[1]*392
 dot(x,y,8,"#ffcb73")
 text(name,x,y-18,"15px system-ui","#fff","center")
 })
 return live+" / "+tracks.names.length+"   ${t("tracked", "有效跟踪点")}"
 }`;
  return buildMotion(
    dir,
    `function createGame({ctx,rect,dot,input,text,motion}){
 ${source}
 let at=0,running=false,light=false
 function reset(){at=0;running=false}
 function draw(){
 rect(0,0,880,540,light?'#f3dfbc':'#102527')
 const status=render(at)
 rect(0,456,880,84,'#0b1920')
 rect(25,471,830,6,'#49666a')
 rect(25,471,830*at/total,6,'#ffce80')
 text(status,25,506,"bold 17px system-ui","#fff")
 text("${t("Space · play / ← → · step / B · ground", "空格 播放　← → 逐拍　B 明暗")} ",852,506,"16px system-ui","#d3ece9","right")
 }
 function action(type,key){
 if(type==="key"&&key==="KeyB"){light=!light;return}
 if(type==="down"&&input.y>453){running=false;at=total*Math.min(1,Math.max(0,(input.x-25)/830));return}
 if(type==="key"&&(key==="ArrowRight"||key==="ArrowLeft")){running=false;at=Math.min(total,Math.max(0,at+(key==="ArrowRight"?1:-1)/60));return}
 if(type==="down"||(type==="key"&&key==="Space"))running=!running
 }
 return {title:"PlayX / Motion",width:880,height:540,lang:"${zh ? "zh-CN" : "en"}",ready:clip.ready,action,draw,reset,tick(dt){if(running)at=(at+dt)%total},status:()=>[running?"play":"pause",Math.round(at*60)].join(" ")}
 }`,
  );
}
// Preserve a common camera and cell rectangle, including lift and recoil.
// Reject ambiguous sheets so a stray accessory cannot silently shift every subsequent pose.
export function registration(timing, scan, source) {
  const { poses, columns, loop } = timing;
  if (!Array.isArray(poses) || poses.length < 2 || typeof loop !== "boolean")
    fail("Invalid exposure sheet");
  integer(columns, 1, poses.length);
  const rows = Math.ceil(poses.length / columns);
  const { width, height, items } = scan;
  const boxes = new Map();
  for (const {
    box: [x, y, w, h],
    edge,
  } of items) {
    const col = Math.floor(((x + w / 2) * columns) / width),
      row = Math.floor(((y + h / 2) * rows) / height);
    const pos = row * columns + col;
    if (edge || pos >= poses.length || boxes.has(pos))
      fail(
        "Clipped, detached or ambiguous pose. Inspect the scan and supply manual cells.",
      );
    const left = Math.round((col * width) / columns),
      top = Math.round((row * height) / rows);
    const right = Math.round(((col + 1) * width) / columns),
      bottom = Math.round(((row + 1) * height) / rows);
    if (x <= left || x + w >= right || y <= top || y + h >= bottom)
      fail("Artwork crosses a cell boundary. Use manual boxes and pivots.");
    boxes.set(pos, [left, top, right - left, bottom - top]);
  }
  if (boxes.size !== poses.length)
    fail("Pose count mismatch. Inspect the source sheet before baking.");
  return {
    source,
    loop,
    factor: 1,
    hold: poses.flatMap((p, i) => (p.hold ? [i] : [])),
    cells: poses.map((p, i) => ({
      box: boxes.get(i),
      pivot: pointOrCenter(p.pivot),
      ticks: integer(p.ticks, 1, 3600),
    })),
  };
}
function pointOrCenter(p) {
  if (p === undefined) return [0.5, 0.94];
  if (
    !Array.isArray(p) ||
    p.length !== 2 ||
    !p.every((v) => Number.isFinite(v) && v >= 0 && v <= 1)
  )
    fail("Expected normalized [x,y] pivot");
  return p;
}

function resolvePython() {
  const local = fileURLToPath(
    new URL(
      "../../../.cache/motion-tools/" +
        (process.platform === "win32" ? "Scripts/python.exe" : "bin/python"),
      import.meta.url,
    ),
  );
  return process.env.PLAYX_PYTHON || (fs.existsSync(local) ? local : "python3");
}

function main([op, src, dest, output, ...rest]) {
  if (op === "craft") {
    const craftArgs = [src, dest, output, ...rest].filter(
      (v) => v !== undefined,
    );
    if (!craftArgs.length)
      fail(
        "motion craft <pixelize|lock-palette|select-loop|retime|audit-turnaround|breakable|export|slice-props> ...",
      );
    const r = spawnSync(
      resolvePython(),
      [
        "-B",
        fileURLToPath(new URL("./sprite_craft.py", import.meta.url)),
        ...craftArgs,
      ],
      {
        stdio: "inherit",
        timeout: 120000,
        env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
      },
    );
    if (r.error) throw r.error;
    if (r.status !== 0) process.exitCode = r.status ?? 1;
    return;
  }
  if (op === "fit" && src && dest && output && !rest.length) {
    const next = registration(
      read(src),
      inspectAtlas(dest, { minArea: 32 }),
      path.relative(path.dirname(path.resolve(output)), path.resolve(dest)),
    );
    fs.writeFileSync(output, JSON.stringify(next, null, 2) + "\n", {
      flag: "wx",
    });
    console.log(output);
    return;
  }

  if (
    !src ||
    !dest ||
    rest.length ||
    !["plan", "bake", "build"].includes(op) ||
    !!output !== (op === "build")
  )
    fail(
      "motion plan|bake <json> <new-directory> / motion fit <timing.json> <sheet.webp> <new.json> / motion build <directory> <game.js> <new.html> / motion craft <op> ...",
    );
  if (op === "build") {
    fs.writeFileSync(output, buildMotion(src, load(dest).toString(), dest), {
      flag: "wx",
    });
    console.log(output);
    return;
  }
  if (fs.existsSync(dest)) fail(t("Choose a new folder", "请选择新目录"));
  const temp = fs.mkdtempSync(
    path.join(path.dirname(path.resolve(dest)), ".motion-job-"),
  );
  try {
    const target = path.join(temp, "result");
    if (op === "plan") {
      const payload = prompts(read(src));
      fs.mkdirSync(target);
      for (const [file, v] of Object.entries(payload))
        fs.writeFileSync(path.join(target, file), v + "\n");
    } else {
      const r = spawnSync(
        resolvePython(),
        [
          "-B",
          fileURLToPath(new URL("./motion.py", import.meta.url)),
          src,
          target,
        ],
        {
          timeout: 120000,
          encoding: "utf8",
          env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
        },
      );
      if (r.error) throw r.error;
      if (r.status !== 0) fail(r.stderr.slice(-1500) || "Motion worker failed");
      fs.writeFileSync(path.join(target, "preview.html"), preview(target));
    }
    if (fs.existsSync(dest)) fail("Output exists");
    fs.renameSync(target, dest);
    console.log(dest);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
