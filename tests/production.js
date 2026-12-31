// A second subject exercises the actual release graph, independently of the heist.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { PNG } from "pngjs";
import { unzipSync } from "fflate";
const root = fs.mkdtempSync(path.resolve("out", "harbour-"));
const cli = (...args) =>
  execFileSync(process.execPath, [path.resolve("cli.js"), ...args], {
    cwd: root,
    timeout: 100000,
    encoding: "utf8",
  });
try {
  const img = new PNG({ width: 144, height: 72 });
  for (let row = 0; row < 72; row++)
    for (let col = 0; col < 144; col++) {
      const x = col % 72;
      const mast = x >= 31 && x < 34 && row > 6 && row < 48;
      const sail =
        x >= 34 && x < 34 + (row - 8) * (col < 72 ? 0.62 : 0.36) && row < 43;
      const hull = row >= 48 && row < 58 && x >= row - 45 && x < 117 - row;
      if (mast || sail || hull)
        img.data.set(
          hull ? [244, 134, 70, 255] : [255, 238, 187, 255],
          (row * 144 + col) * 4,
        );
    }
  fs.writeFileSync(path.join(root, "boat.png"), PNG.sync.write(img));
  cli("atlas", "boat.png", "art", "2", "1");
  fs.writeFileSync(
    path.join(root, "shell.html"),
    '<!doctype html><html><head><title>Crossing</title></head><body><div id="view"></div><div id="state">waiting</div><script>/*GAME*/</script></body></html>',
  );
  fs.writeFileSync(
    path.join(root, "game.ts"),
    `
import Phaser from "phaser"
import {PerformanceClip, gallery, impulse} from 'playx/stagecraft'
import {Soundscape} from 'playx/soundscape'
import {rank} from 'playx/coach'
import sheet from './art/frames'
const fx=new Soundscape({sail:[{hz:2500,end:300,ms:200,gain:.24,wave:"noise"}]})
const wind=new PerformanceClip([0,1],{duration_ms:[75,160],loop:false,events_ms:[{name:"dock",at_ms:85}]})
gallery({boat:sheet}).then(mount=>{
 class Sea extends Phaser.Scene{
  boat!:Phaser.GameObjects.Sprite
  sail=false
  create(){
    mount(this)
    this.boat=this.add.sprite(90,122,"boat",0)
    this.add.rectangle(240,160,480,16,0x40c9b3)
    document.querySelector("canvas")!.onclick=()=>{fx.unlock();this.sail=true;impulse(this,.022,220,false)}
  }
  update(_t:number,dt:number){
    if(!this.sail)return
    this.boat.setFrame(wind.advance(dt,()=>fx.play("sail")))
    this.boat.x=Math.min(395,this.boat.x+dt*.6)
    if(this.boat.x===395)document.getElementById("state")!.textContent="docked "+rank(1,1,true,false)
  }
 }
 new Phaser.Game({type:Phaser.CANVAS,width:480,height:220,parent:'view',backgroundColor:'#124967',scene:Sea,audio:{noAudio:true}})
})
`,
  );
  fs.writeFileSync(
    path.join(root, "offline.json"),
    JSON.stringify({
      fixedClock: true,
      size: [640, 400],
      steps: [
        { click: "canvas" },
        { tick: 15 },
        { capture: "sea" },
        { tick: 39 },
        { expect: { selector: "#state", text: "docked 3" } },
      ],
      promo: {
        title: "Crossing",
        lang: "en",
        theme: { accent: "#ffedaa", ink: "#075448", artwork: false },
        moments: ["sea"],
        shots: ["sea"],
      },
    }),
  );
  const result = JSON.parse(cli("release", "game.ts", "dist"));
  assert.equal(result.promo.cards, "ready");
  assert.equal(result.offline, "passed-for-tested-path");
  assert(fs.existsSync(path.join(root, "dist/promo/cover.jpg")));
  const src = unzipSync(fs.readFileSync(path.join(root, "dist/source.zip")));
  for (const name of [
    "vendor/playx/stagecraft.ts",
    "vendor/playx/coach.ts",
    "vendor/playx/soundscape.ts",
    "art/frames.ts",
    "art/sheet.webp",
    "vendor/playx/LICENSE-Forge.txt",
  ])
    assert(src[name], name);
  for (const [name, data] of Object.entries(src)) {
    const dest = path.join(root, "copy", name);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
  }
  assert.equal(
    JSON.parse(cli("quality", "check", "dist", "--entry", "copy/game.ts"))
      .currentEntry,
    "matched",
  );
  console.log(
    "PASS boat atlas, Phaser, Forge, foley, score, promo and relocated source",
  );
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
