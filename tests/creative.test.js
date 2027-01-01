import { parse } from "parse5";
import { test } from "node:test";
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import { reviewPlan, seal } from "../src/offline.js";
import { inspect, readInput, bytes, text } from "../src/core.js";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
const read = (name) => fs.readFileSync("examples/" + name + ".js", "utf8");
function study(name, api = {}) {
  const module = vm.runInNewContext(read(name) + ";({createGame,directions})");
  return module.createGame({ input: {}, cue() {}, ...api });
}
test("Chongqing: every reachable state has a remaining path. A detour changes the last pickup.", () => {
  const { stops, progress, neighbors, shortest } = vm.runInNewContext(
    read("chongqing") + ";({stops,progress,neighbors,shortest})",
  );
  const opt = Array.from(stops, (s) => shortest(s, "00", []).length);
  assert.deepEqual(opt, [5, 5, 7, 6]);
  for (const s of stops) {
    const queue = [{ id: "00", got: [], fresh: -1 }],
      seen = new Set();
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i],
        key = item.id + ":" + item.got.sort() + ":" + item.fresh;
      if (seen.has(key)) continue;
      seen.add(key);
      const route = shortest(s, item.id, item.got, item.fresh);
      if (item.id === "24" && item.got.length === s.items.length) {
        assert.equal(route.length, 0);
        continue;
      }
      assert(route.length > 0);
      for (const next of neighbors(s, item.id))
        queue.push({ id: next, ...progress(s, item, next) });
    }
    assert(seen.size > 5);
  }
  const run = (ids) =>
    ids.reduce((p, id) => progress(stops[3], p, id), { got: [], fresh: -1 });
  assert.equal(run(["13", "10", "20", "24"]).got.includes("13"), true);
  assert.equal(run(["13", "10", "20", "23", "24"]).got.includes("13"), false);
});
test("The meme changes constraints and cannot be solved by always making the circle larger", () => {
  const input = {};
  const g = study("revision", { input });
  function tap(x, y) {
    Object.assign(input, { x, y });
    g.action("down");
    g.action("up");
  }
  tap(356, 562);
  for (let i = 0; i < 12; i++) tap(180, 671);
  assert.match(g.status(), /v2/);
});
test("Subway: always asleep misses the stop, never sleeping fails to rest", () => {
  const g = study("nap");
  g.action("key", "Space");
  for (let i = 0; i < 520; i++) g.tick(1 / 60);
  assert.match(g.status(), /坐过站/);
  g.reset();
  g.action("key", "Space");
  g.action("release", "Space");
  for (let i = 0; i < 730; i++) g.tick(1 / 60);
  g.action("key", "Enter");
  assert.match(g.status(), /很困/);
});
test("Release requires real input and a later assertion. Sealed runtime blocks network by policy.", () => {
  for (const steps of [
    [{ click: "button" }, { wait: 10 }],
    [{ expect: { selector: "#value", text: "ready" } }, { click: "button" }],
    [{ tap: "button" }, { expect: { selector: "#value", text: "x" } }],
  ]) {
    assert.throws(() => reviewPlan({ steps }));
  }
  for (const name of ["chongqing", "stamps", "nap", "revision"]) {
    const result = seal(
      inspect([["index.html", bytes(canvasGame(read(name)))]]),
    );
    const [[, raw]] = readInput("game.zip", result.archive);
    assert.match(text(raw), /connect-src 'none'/);
  }
});

test("Malformed test steps are rejected with a validation error", () => {
  for (const steps of [[null, null], [5, 5], ["x", "y"]])
    assert.throws(
      () => reviewPlan({ steps }),
      (err) => err instanceof Error && /Unknown test step/.test(err.message),
    );
});

test("Sealing keeps document prologues valid with comments and quoted attributes", () => {
  const decode = (html) =>
    text(seal(inspect([["index.html", bytes(html)]])).files.get("index.html"));
  const commented = decode(
    '<!-- note -->\n<!doctype html><html><head><title>x</title></head><body><canvas></canvas></body></html>',
  );
  assert(
    commented.indexOf('<meta http-equiv="Content-Security-Policy"') >
      commented.indexOf("<!doctype html>"),
  );
  assert(
    commented.indexOf('<meta http-equiv="Content-Security-Policy"') >
      commented.indexOf("<head>"),
  );
  const quoted = decode(
    '<!doctype html><html data-x=">"><head><canvas></canvas></html>',
  );
  assert(
    quoted.includes(
      '<html data-x=">"><head><meta http-equiv="Content-Security-Policy"',
    ),
  );
  for (const prefix of ["<!-->", "<!--->"]) {
    const out = decode(
      prefix +
        '<script>var x = 1</script><!-- x --><!doctype html><html><head><title>x</title></head><body><canvas></canvas></body></html>',
    );
    const metaAt = out.indexOf('<meta http-equiv="Content-Security-Policy"');
    assert(metaAt >= 0 && metaAt < out.indexOf("<script>"), prefix);
  }
  const bang = decode(
    '<!-- note --!><!doctype html><html><head><canvas></canvas></html>',
  );
  assert(
    bang.indexOf('<meta http-equiv="Content-Security-Policy"') >
      bang.indexOf("<head>"),
  );
});

test("The policy opens the head a browser builds, before any script", () => {
  const run = "<script>var x = 1</script>",
    rest = "<title>x</title></head><body><canvas></canvas></body></html>";
  for (const html of [
    `<!doctype html><html><head>${run}${rest}`,
    `${run}<canvas></canvas>`,
    `<!-->${run}<!-- x --><!doctype html><html><head>${rest}`,
    `<!-- a --!>${run}<!-- x --><!doctype html><html><head>${rest}`,
    `<!doctype html><html data-x=">">${run}<head>${rest}`,
    // A quote inside a name or a bare value does not open a string.
    `<!doctype html><html a">${run}<i title=">"></i>${rest}`,
    `<!doctype html><html a=b">${run}<i title=">"></i>${rest}`,
    `<!doctype html><html><head a'>${run}<i title='>'></i>${rest}`,
    // These are text to a browser, and text opens the body.
    `\u00a0<!doctype html><html><head>${run}${rest}`,
    `<!doctype html><html>\u00a0<head>${run}${rest}`,
    `<!-- a -->\u000b<html><head>${run}${rest}`,
  ]) {
    const sealed = seal(inspect([["index.html", bytes(html)]]));
    const page = parse(text(sealed.files.get("index.html")));
    const head = page.childNodes
      .find((n) => n.nodeName === "html")
      .childNodes.find((n) => n.nodeName === "head");
    const first = head.childNodes.find((n) => n.tagName);
    assert.equal(first?.tagName, "meta", html);
    assert.equal(first.attrs[0].value, "Content-Security-Policy", html);
  }
});

test("Crowd shifts: enumerate every strategy and rewind to the latest decision that can still win", () => {
  const { rushHours, rushRun, recover } = vm.runInNewContext(
    read("rush") + ";({rushHours,rushRun,recover})",
  );
  for (let index = 0; index < rushHours.length; index++) {
    const shift = rushHours[index],
      n = shift.flow.length;
    const paths = Array.from({ length: 2 ** n }, (_, i) =>
      [...i.toString(2).padStart(n, "0")].map(Number),
    );
    const wins = paths.filter((p) => rushRun(shift, p).peak <= shift.limit);
    assert.equal(wins.length, [6, 2, 4][index]);
    assert.equal(
      Math.min(...wins.map((p) => rushRun(shift, p).wait)),
      [0, 13, 49][index],
    );
    const failed = Array(n).fill(0);
    assert(rushRun(shift, failed).peak > shift.limit);
    const hint = recover(shift, failed);
    assert(
      wins.some(
        (w) =>
          w.slice(0, hint.keep + 1).join("") ===
          [...failed.slice(0, hint.keep), hint.lane].join(""),
      ),
    );
    const greedy = [];
    for (const [x, y] of shift.flow) {
      const {
        queue: [a, b],
      } = rushRun(shift, greedy);
      greedy.push(Number(a + x < b + y));
    }
    if (index === 2) assert.equal(rushRun(shift, greedy).peak, 11);
  }
});

test("Hoist release windows include robust hits and obvious misses in all three winds", () => {
  const { jobs, hoist, dock, dropPoint } = vm.runInNewContext(
    read("cable") + ";({jobs,hoist,dock,dropPoint})",
  );
  for (const job of jobs) {
    let longest = 0,
      streak = 0,
      misses = 0;
    for (let i = 0; i < 600; i++) {
      const t = i / 60,
        { dt } = hoist(job, t);
      assert(Number.isFinite(dt) && dt > 0);
      if (Math.abs(dropPoint(job, t) - dock(job, t + dt)) <= job.r - 23)
        streak++;
      else {
        streak = 0;
        misses++;
      }
      longest = Math.max(streak, longest);
    }
    assert(longest >= 10 && misses > 250);
  }
});
test("Cantina: independent exhaustive search confirms the minimum dish budgets and a bad first move", () => {
  const { menus, chef, serve } = vm.runInNewContext(
    read("diner") + ";({menus,chef,serve})",
  );
  const minimum = (orders) => {
    let active = [orders];
    for (let n = 0; n < 9; n++) {
      if (active.some((o) => o.every((s) => !s.length))) return n;
      active = active.flatMap((o) =>
        ["0", "1", "2"].map((k) => o.map((v) => (v[0] === k ? v.slice(1) : v))),
      );
    }
  };
  assert.deepEqual(Array.from(menus, minimum), [3, 5, 6, 7]);
  for (const orders of menus) {
    const suggested = chef(orders);
    assert.equal(suggested.length, minimum(orders));
    assert([...suggested].reduce(serve, orders).every((s) => !s));
  }
  assert(["0", "1", "2"].some((k) => minimum(serve(menus[3], k)) > 6));
});
test("Print motion grammar: non-looping holds the pose, looping wraps with long frames", () => {
  const ink = vm.runInNewContext(
    fs.readFileSync("skills/playx-anything/assets/print.js", "utf8") +
      ";inkStudio({})",
  );
  const seq = [
    [60, "anticipate"],
    [80, "jump"],
    [170, "land"],
  ];
  assert.equal(ink.pose(seq, 0.12), "jump");
  assert.equal(ink.pose(seq, 0.34), "land");
  assert.equal(ink.pose(seq, 0.34, true), "anticipate");
});
test("Runner: no input fails, pause freezes time and a correctly timed flip increases score", () => {
  const make = () =>
    vm.runInNewContext(
      fs.readFileSync("skills/playx-anything/assets/direction.js", "utf8") +
        ";" +
        read("grind") +
        ";createGame({cue(){},input:{},ctx:{},motion:true})",
      { location: { hash: "" }, inkStudio: () => ({ dots() {} }), directionKit: () => ({}) },
    );
  const init = () => {
    const game = make();
    const key = (code) => game.action("key", code);
    const run = (n) => {
      for (let i = 0; i < n; i++) game.tick(1 / 60);
    };
    key("Space");
    return { game, key, run };
  };
  const a = init();
  a.key("KeyP");
  a.run(800);
  assert.match(a.game.status(), /pause 0 3/);
  a.key("KeyP");
  a.run(500);
  assert.match(a.game.status(), /lost/);
  const b = init(),
    d = init();
  for (const x of [b, d]) {
    x.run(55);
    x.key("ArrowUp");
    x.run(16);
  }
  b.key("ArrowUp");
  b.run(14);
  d.run(14);
  assert.match(b.game.status(), /1 3 22$/);
  assert.match(d.game.status(), /1 3 12$/);
});
test("Visual layers are optional. Scene content stays in the game source", () => {
  const html = (n) => canvasGame(read(n));
  assert(!html("nap").includes("function inkStudio"));
  assert(html("cable").includes("function inkStudio"));
  assert(!html("grind").includes("function toonStage"));
  assert(html("diner").includes("function toonStage"));
  assert(!html("diner").includes("function inkStudio"));
});
test('Shared direction controls reduce movement, preserve limb lengths and replay validated seeds',()=>{
 const kit=vm.runInNewContext(fs.readFileSync('skills/playx-anything/assets/direction.js','utf8')+';directionKit')
 const {track,bend,variant}=kit()
 assert.equal(track(.5,[[0,1],[1,3]]),2)
 assert.equal(kit(true).track(.5,[[0,1],[1,3]],7),7)
 const [x,y]=bend([0,0],[6,0],5,5)
 assert.equal(Math.hypot(x,y),5);assert.equal(Math.hypot(6-x,y),5)
 assert.equal(variant(12,r=>r(),()=>false),null)
})
test('Replay 24 different seeds for every campaign. Remixes remain winnable and repeatable.',()=>{
 const {variant}=vm.runInNewContext(fs.readFileSync('skills/playx-anything/assets/direction.js','utf8')+';directionKit()')
 const {remixMenu,chef}=vm.runInNewContext(read('diner')+';({remixMenu,chef})')
 const {runs,remixRun}=vm.runInNewContext(read('grind')+';({runs,remixRun})')
 const {remixJob,hoist,dropPoint,dock}=vm.runInNewContext(read('cable')+';({remixJob,hoist,dropPoint,dock})')
 const courses=new Set(),food=new Set(),dest=new Set()
 for(let lap=1;lap<=24;lap++){
  for(let k=0;k<4;k++){
   const order=remixMenu(k,lap,variant)
   assert.deepEqual(order,remixMenu(k,lap,variant))
   assert(chef(order).length<=7);food.add(order.join(','))
   if(k===3)continue
   const route=remixRun(runs[k],lap,k,variant)
   assert(route.beat>.81&&/jd/.test(route.pattern)&&/dj/.test(route.pattern))
   courses.add(route.pattern)
   const job=remixJob(k,lap,variant)
   dest.add(job.x)
   let good=0,best=0
   for(let frame=1;frame<=540;frame++){
     const t=frame/60
     good=Math.abs(dropPoint(job,t)-dock(job,t+hoist(job,t).dt))<job.r-23?good+1:0
     best=Math.max(best,good)
   }
   assert(best>=10)
  }
 }
 assert(courses.size>20&&food.size>45&&dest.size>30)
})
