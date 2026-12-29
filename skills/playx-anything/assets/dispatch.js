import { dispatchLife } from "./dispatch-life.js";
// The scene index is also the cut position in four 2x2 art sheets.
// Pure rules keep thumbnails, replay tests and the interactive view in sync.
export function dispatchRules(index) {
  const s = { step: 0, pos: 0, values: [], result: "play", last: -1 };
  const levels = [
    [
      "会迟到的早餐",
      "Breakfast express",
      "按传送带从左到右分拣，先寄最左边。",
      "Sort the belt from left to right.",
      "信件|包裹|点心",
      "Letter|Parcel|Bun",
    ],
    [
      "潮汐渡口",
      "Tidal crossing",
      "三轮到 7 号泊位。避开 4 号暗礁，航程要加上潮水。",
      "Reach 7 in three turns. Add the tide and avoid reef 4.",
      "停船|慢桨 +1|快桨 +2",
      "Drift|Row +1|Row +2",
    ],
    [
      "寄一个字",
      "Ink by post",
      "选右半边，拼出驿使要带走的汉字。",
      "Choose the right half of the requested character.",
      "月|木|青",
      "月|木|青",
    ],
    [
      "星环慢递",
      "Orbital post",
      "沿轨道走三步，停在星标 7。超过 7 回到 0。",
      "Land on star 7 in three moves. Wrap from 7 to 0.",
      "前进 2|前进 3|后退 1",
      "Orbit +2|Orbit +3|Orbit −1",
    ],
    [
      "把春天寄出去",
      "Spring by mail",
      "每次浇两盆。让三盆的水量刚好为 1、2、1。",
      "Water two pots at once. Reach exactly 1, 2, 1.",
      "左＋中|中＋右|左＋右",
      "Left + mid|Mid + right|Left + right",
    ],
    [
      "零点来电",
      "Midnight relay",
      "转动旋钮，在三次内收听 96 MHz 的晚安留言。",
      "Tune to 96 MHz in at most three turns.",
      "−1 MHz|+3 MHz|+7 MHz",
      "−1 MHz|+3 MHz|+7 MHz",
    ],
    [
      "七格渡桥",
      "Seven planks",
      "用三根梁架满七格。第四格岩石松动，不能接缝。",
      "Span seven tiles with three beams. No joint on tile 4.",
      "一格|两格|三格",
      "1 tile|2 tiles|3 tiles",
    ],
    [
      "雪线之前",
      "Before the snow",
      "带一件过河。无人看管时，狼吃羊，羊吃草。",
      "Ferry one at a time. Alone, wolf eats sheep, sheep eats hay.",
      "狼|羊|草|独行",
      "Wolf|Sheep|Hay|Solo",
    ],
    [
      "海关奇谈",
      "Borderline",
      "只放行有圆印、重量不超过 5 kg 的行李。",
      "Only clear bags with a round seal and weight ≤ 5 kg.",
      "退回|放行",
      "Return|Clear",
    ],
    [
      "送一街灯火",
      "After dark",
      "点一盏灯，左右相邻的灯也会翻转。让整条街亮起。",
      "Tap a light to flip it and its neighbors. Light the street.",
      "西街|中街|东街",
      "West|Center|East",
    ],
    [
      "滑过这一拍",
      "Pass it on",
      "光点进入黄色区时传递。连续完成三棒。",
      "Pass inside the yellow gate. Land three in a row.",
      "传递！",
      "Pass!",
    ],
    [
      "铜雀报时",
      "Brass bird",
      "让两枚指针都指向 3。左轮同时带动右轮倒转。",
      "Set both hands to 3. Left also reverses the right wheel.",
      "转左轮|转右轮",
      "Turn left|Turn right",
    ],
    [
      "云层收件人",
      "Cloud addresses",
      "每次穿过下一道云门。高度还会受到气流影响。",
      "Fly through each gate. Add the current to your climb.",
      "下降 −1|平飞|爬升 +1",
      "Dive −1|Glide|Climb +1",
    ],
    [
      "风向回执",
      "Wind receipt",
      "选投放位置，让风把信送到中间的信箱。",
      "Choose a release lane. Wind must land the letter in the middle.",
      "左投|中投|右投",
      "Left|Center|Right",
    ],
    [
      "末班分拣线",
      "Last dispatch",
      "把包裹送入对应编号的滑道。一次只能取队首或队尾。",
      "Fill the requested chute using the first or last parcel.",
      "取队首|取队尾",
      "Take first|Take last",
    ],
    [
      "晚安卧铺",
      "Quiet carriage",
      "交换相邻的两张票，三次内排成 1、2、3。",
      "Swap adjacent tickets. Sort 1, 2, 3 in three moves.",
      "交换左边|交换右边",
      "Swap left|Swap right",
    ],
  ];
  const info = levels[index];
  if (!info) throw Error("Unknown station");
  const initial = [
    [2, 0, 1, 0],
    [1, -1, 2],
    [
      ["日", "明", 0],
      ["木", "林", 1],
      ["日", "晴", 2],
    ],
    [],
    [0, 0, 0],
    [],
    [],
    [0, 0, 0],
    [
      [4, 1],
      [7, 1],
      [5, 0],
      [5, 1],
    ],
    [0, 1, 0],
    [0.48, 0.72, 0.32],
    [1, 3],
    [
      [1, 4],
      [-1, 2],
      [0, 3],
    ],
    [1, -1, 0, -1],
    [2, 1, 3, 2, 1],
    [3, 2, 1],
  ];
  s.values = initial[index];
  s.pos = { 5: 91, 12: 2 }[index] ?? 0;
  const goal = [4, 3, 3, 3, 2, 3, 3, 7, 4, 0, 3, 0, 3, 4, 5, 3][index];
  function act(a, pulse = 0) {
    if (
      s.result !== "play" ||
      !Number.isInteger(a) ||
      a < 0 ||
      a >= info[4].split("|").length
    )
      return;
    const v = s.values,
      n = s.step;
    if (index === 7 && a < 3 && v[a] !== s.pos) return;
    s.last = a;
    s.step++;
    const test = (pass, done = s.step === goal) =>
      (s.result = !pass ? "miss" : done ? "sent" : "play");
    switch (index) {
      case 0:
        test(a === v.shift());
        break;
      case 1:
        s.pos += a + v[n];
        test(s.pos !== 4 && s.pos <= 7 && (n < 2 || s.pos === 7));
        break;
      case 2:
        test(a === v[n][2]);
        break;
      case 3:
        s.pos = (s.pos + [2, 3, 7][a]) % 8;
        test(n < 2 || s.pos === 7);
        break;
      case 4:
        for (const j of [
          [0, 1],
          [1, 2],
          [0, 2],
        ][a])
          v[j]++;
        test(v.every((x, i) => x <= [1, 2, 1][i]));
        break;
      case 5:
        s.pos += [-1, 3, 7][a];
        test(n < 2 || s.pos === 96, s.pos === 96);
        break;
      case 6:
        v.push(a + 1);
        s.pos += a + 1;
        test(s.pos !== 4 && s.pos <= 7 && (n < 2 || s.pos === 7));
        break;
      case 7:
        s.pos = 1 - s.pos;
        if (a < 3) v[a] = s.pos;
        test(
          v[1] === s.pos || (v[0] !== v[1] && v[2] !== v[1]),
          v.every(Boolean),
        );
        break;
      case 8:
        test(a === Number(v[n][0] <= 5 && v[n][1] === 1));
        break;
      case 9:
        for (let j = 0; j < 3; j++) if (Math.abs(a - j) < 2) v[j] ^= 1;
        test(true, v.every(Boolean));
        break;
      case 10:
        test(Math.abs(pulse - v[n]) <= 0.104);
        break;
      case 11:
        if (a === 0) {
          v[0] = (v[0] + 1) % 6;
          v[1] = (v[1] + 5) % 6;
        } else v[1] = (v[1] + 1) % 6;
        test(
          true,
          v.every((x) => x === 3),
        );
        break;
      case 12:
        s.pos += v[n][0] + a - 1;
        test(s.pos === v[n][1]);
        break;
      case 13:
        s.pos = a - 1 + v[n];
        test(s.pos === 0);
        break;
      case 14:
        test((a ? v.pop() : v.shift()) === [1, 2, 2, 3, 1][n]);
        break;
      case 15:
        [v[a], v[a + 1]] = [v[a + 1], v[a]];
        {
          let sorted = v.join("") === "123";
          test(n < 2 || sorted, sorted);
        }
        break;
    }
  }
  return { s, goal, info, act };
}

export function mountDispatch(host, kit, start = 0, language = "en") {
  const root = host.shadowRoot || host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
 :host{display:block;--paper:#ffefd0;--ink:#143343;--pop:#bd4531;--edge:13px;--gold:#ffcd54;--type:system-ui;font-family:var(--type),sans-serif;line-height:1.35;color:var(--ink);text-align:left;container-type:inline-size}
 *{box-sizing:border-box}
 [hidden]{display:none!important}
 #frame{position:relative;overflow:hidden;background:var(--ink);isolation:isolate}
 canvas{display:block;width:100%;aspect-ratio:16/9}
 button{font:inherit;color:inherit;cursor:pointer;background:var(--paper);border:1.5px solid var(--ink);border-radius:var(--edge);font-weight:750;box-shadow:0 .25em 0 var(--ink);padding:.64em 1em;touch-action:manipulation;letter-spacing:.015em}
 button:hover,button:focus-visible{filter:brightness(1.1);outline:2px solid var(--gold);outline-offset:1px}
 button:active{transform:translateY(.22em);box-shadow:none}
 button:disabled{filter:grayscale(1);opacity:.63;cursor:default}
 #top,#bottom{position:absolute;left:2.3%;right:2.3%;display:flex;align-items:center;justify-content:space-between;gap:1.1cqw;font-size:clamp(13px,1.5cqw,22px)}
 #top{top:3.5%;align-items:flex-start}#top nav{display:flex;gap:.6em}
 #ticket{display:flex;align-items:center;gap:1em;padding:.6em 1.1em .65em .75em;box-shadow:0 .2em 0 var(--ink);text-align:left;line-height:1.15}
 #num{display:grid;place-items:center;color:var(--paper);background:var(--ink);font:800 1.36em/1.9 ui-monospace,monospace;width:1.9em;border-radius:50%}
 b{display:block;font-size:1.27em;letter-spacing:.01em}
 small{font:700 .71em/1.55 ui-monospace,monospace;letter-spacing:.11em;white-space:nowrap}
 #bottom{bottom:4%;align-items:stretch}
 #note{padding:.75em 1.2em;flex:1;background:var(--paper);border:1.5px solid var(--ink);border-radius:var(--edge);box-shadow:0 .25em 0 var(--ink);font-weight:650}
 #state{font:800 .84em ui-monospace,monospace;letter-spacing:.06em;display:block;margin-bottom:.32em}
 #actions{display:flex;gap:.58em;align-items:stretch;justify-content:stretch;flex:1;max-width:53%}
 #actions button{display:flex;align-items:center;justify-content:center;gap:.42em;flex:1;padding:.55em;white-space:nowrap;font-size:1.05em;background:var(--gold);color:#221c2c;border-color:#221c2c;box-shadow:0 .25em 0 #221c2c}
 #actions button:nth-child(2){background:var(--paper);color:var(--ink);border-color:var(--ink)}
 #actions button:nth-child(3){background:var(--ink);color:var(--paper);border-color:var(--paper)}
 kbd{font:bold .82em ui-monospace,monospace;display:inline-block;border:1px solid;border-radius:.25em;padding:.1em .35em;opacity:.75}
 #menu{position:absolute;inset:0;background:#101e2cf7;overflow:auto;padding:1.8%;z-index:3;color:#ffefd2}
 #menu header{display:flex;justify-content:space-between;align-items:center;margin-bottom:1.1%;font-size:1.6cqw}
 #menu button{border-radius:6px;overflow:hidden;box-shadow:none;color:#ffefd2;background:#24374a;border:0}
 #prints{display:block;max-width:100%;max-height:46cqw;margin:auto;user-select:auto}#book{margin-left:auto;margin-right:8px}#heading{font-size:1em}
 @container(max-width:580px){#prints{max-height:none}#menu header{flex-wrap:wrap;gap:5px}#menu button{padding:7px}}
 #grid{display:grid;grid-template-columns:repeat(4,1fr);gap:.75cqw}
 #grid button{position:relative;padding:0;aspect-ratio:2/1;display:flex;align-items:flex-end;text-align:left;background-size:203% 203%;font-size:1.45cqw}
 #grid span{width:100%;padding:1.6em .7em .55em;background:linear-gradient(transparent,#03101def);text-shadow:0 1px 4px #140923}
 #grid .delivered{outline:2px solid #8cf6bb}
 :host([data-medium="ink"]) #ticket,:host([data-medium="print"]) #note{outline:1px solid var(--pop);outline-offset:-6px}
 :host([data-medium="ink"]) #num{background:var(--pop);border-radius:2px;transform:rotate(-7deg)}
 :host([data-medium="oil"]) button,:host([data-medium="oil"]) #note{outline:1px solid #a0682e;outline-offset:-5px}
 :host([data-medium="cel"]) #ticket,:host([data-medium="print"]) #ticket{transform:rotate(-2deg)}
 :host([data-medium="pixel"]) button,:host([data-medium="pixel"]) #note{border-width:3px;border-radius:0;box-shadow:4px 4px 0 #150d25}
 :host([data-medium="watercolor"]) #note,:host([data-medium="gouache"]) #note{background:color-mix(in srgb,var(--paper) 94%,transparent);box-shadow:1px 3px 5px #3e271654}
 :host([data-medium="miniature"]) #actions button{box-shadow:inset 0 -4px 0 #15072435,0 3px 5px #1c182575}
 #stamp{position:absolute;top:41%;left:50%;transform:translate(-50%,-50%) rotate(-9deg);padding:.45em .8em;border:5px double currentColor;color:#ac302c;background:#fff7dfed;font:bold 3cqw var(--type),serif;letter-spacing:.1em;box-shadow:0 4px 14px #1f0c1945;white-space:nowrap}
 @container(max-width:760px){
 #frame{padding-bottom:0}#top{top:8px;left:8px;right:8px;font-size:11px}#top button{padding:.6em .72em}#top small{display:none}#top nav{gap:.4em}
 #ticket{gap:.48em}#num{font-size:1.1em}#top b{font-size:1.05em}
 #bottom{position:relative;left:0;right:0;bottom:0;flex-direction:column;padding:10px 10px 16px;gap:10px;background:var(--ink);font-size:14px}
 #note{min-height:67px;padding:9px 12px}#actions{max-width:100%;min-height:46px}#actions button{box-shadow:none;font-size:14px}
 #stamp{top:28cqw;font-size:5cqw}kbd{display:none}
 #menu header{font-size:14px;margin:6px 4px 12px}#grid{grid-template-columns:repeat(2,1fr);gap:7px}#grid button{font-size:13px}
 }
 @container(max-width:580px){
 #top{position:relative;left:auto;right:auto;top:auto;padding:14px 10px;align-items:center}
 #top small{display:block;font-size:9px}#top button{min-height:39px}
 #frame{background:var(--ink)}#bottom{gap:16px;padding:16px 12px 24px}
 #actions button{white-space:normal;font-size:clamp(12px,3.6cqw,16px);padding:8px 5px}
 #stamp{top:calc(28cqw + 69px)}#note{font-size:15px;min-height:86px}
 #menu header{font-size:13px}#menu button{color:#fff7df}
 }
 </style>
 <div id="frame">
 <div id="top"><button id="ticket"><span id="num"></span><div><small id="route"></small><b id="label"></b></div></button>
 <nav><button id="list"></button><button id="retry"></button><button id="lang"></button></nav></div>
 <div id="stamp" hidden></div>
 <div id="bottom"><div id="note"><span id="state"></span><div id="task" aria-live="polite"></div></div><div id="actions"></div></div>
 <div id="menu" hidden><header><b id="heading"></b><button id="book"></button><button id="close">×</button></header><img hidden id="prints" alt="Postage stamps"><div id="grid"></div></div>
 </div>`;
  const $ = (id) => root.getElementById(id),
    canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  $("frame").prepend(canvas);
  const c = canvas.getContext("2d"),
    { sin, cos, PI } = Math;
  const sheets = kit.images.map((uri) => {
    const im = new Image();
    im.src = uri;
    return im;
  });
  const faces = (map) =>
    Object.fromEntries(
      Object.entries(map).map(([name, src]) => {
        const im = new Image();
        im.src = src;
        return [name, im];
      }),
    );
  const portraits = faces(kit.portraits),
    fronts = faces(kit.fronts);
  const done = new Set();
  let i = start,
    zh = language === "zh",
    level,
    colors,
    t = 0,
    last,
    raf,
    changed = -2,
    oldPos,
    oldValues;
  const tr = (a, b) => (zh ? a : b);
  const pad = (n) => String(n).padStart(2, "0");
  const living = dispatchLife(
    c,
    {
      rect,
      oval,
      line,
      glow,
      envelope,
      parcel,
      portraits,
      fronts,
      extras: kit.extras,
      cards: kit.cards,
    },
    matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  function go(idx) {
    living.reset();
    i = idx;
    level = dispatchRules(i);
    t = 0;
    last = undefined;
    changed = -2;
    oldPos = level.s.pos;
    oldValues = level.s.values.slice();
    $("menu").hidden = true;
    const card = kit.cards[i];
    colors = card.palette;
    host.dataset.medium = card.medium;
    host.dataset.station = card.id;
    for (const [n, k] of ["ink", "paper", "pop", "cool", "gold"].entries())
      host.style.setProperty("--" + k, colors[n]);
    host.style.setProperty(
      "--edge",
      (["ink", "print", "pixel"].includes(card.medium)
        ? 2
        : card.medium === "miniature"
          ? 19
          : 10) + "px",
    );
    host.style.setProperty(
      "--type",
      ["ink", "oil", "watercolor", "gouache"].includes(card.medium)
        ? "Georgia"
        : ["pixel", "print"].includes(card.medium)
          ? "monospace"
          : "system-ui",
    );
    update();
    draw();
  }
  const pulse = () => 1 - Math.abs(1 - (t % 2));
  function act(n) {
    let s = level.s;
    if (s.result !== "play") return;
    oldPos = s.pos;
    oldValues = s.values.slice();
    changed = t;
    level.act(n, pulse());
    living.signal(t, s.result, n);
    if (s.result === "sent") done.add(i);
    update();
    draw();
  }
  function update() {
    const { s, info, goal } = level,
      over = s.result !== "play",
      win = s.result === "sent";
    $("num").textContent = pad(i + 1);
    $("route").textContent =
      tr("万物邮局", "ELSEWHERE POST") + "  /  " + done.size + " · 16";
    $("label").textContent = info[zh ? 0 : 1];
    $("list").textContent = tr("邮路", "Map") + "  ▦";
    $("lang").textContent = tr("EN", "中");
    $("retry").textContent = tr("重来", "Reset") + " ↻";
    $("stamp").hidden = !over;
    $("stamp").textContent = win
      ? tr("投递成功", "DELIVERED")
      : tr("退回邮局", "RETURNED");
    $("stamp").style.color = win ? "#11664a" : "#9c3026";
    $("state").dataset.result = s.result;
    $("state").textContent =
      pad(i + 1) +
      " / 16   ·   " +
      (win
        ? tr("已签收", "SENT")
        : over
          ? tr("退件", "RETRY")
          : tr("操作 ", "MOVE ") + s.step + (goal ? " / " + goal : ""));
    $("task").textContent = win
      ? done.size === 16
        ? tr(
            "十六站全部签收！点邮路保存邮票册。",
            "All delivered! Map → Stamps to save.",
          )
        : tr(
            "邮票已收好，可以去下一站。",
            "Stamp collected. On to the next stop.",
          )
      : info[zh ? 2 : 3];
    if (s.result === "miss")
      $("task").textContent = tr(
        ...{
          0: [
            "看最左边的物件，面包要送去点心柜。",
            "Read the leftmost item. Bread goes to the bun counter.",
          ],
          1: [
            "暗礁不能停船。试着把下一轮的逆流也算进去。",
            "Avoid the reef. Plan for the next opposing tide.",
          ],
          2: [
            "看清左半边，再配右半边。",
            "Match the right part to the printed left half.",
          ],
          3: [
            "三次位移加起来要等于 7。",
            "Your three steps need to add up to seven.",
          ],
          4: ["中间那盆要浇两次。", "The middle pot needs both rounds."],
          5: [
            "从 91 到 96，只需要增加 5。",
            "Start at 91. The net change must be five.",
          ],
          6: [
            "让梁跨过第四格，别在这里接缝。",
            "Bridge over tile four, never end a beam there.",
          ],
          7: [
            "检查你离开的那一岸，必要时带羊回来。",
            "Check the bank you left. Bring the sheep back if needed.",
          ],
          8: ["印章形状和重量都要合格。", "Check both seal shape and weight."],
          10: [
            "在光点中心进入黄区时按下。",
            "Wait until the center of the dot is in yellow.",
          ],
          12: [
            "门上的数字是气流，先加气流，再选升降。",
            "The sign shows the current. Add it before steering.",
          ],
          13: [
            "从逆风一侧投放，让风把信吹向中间。",
            "Release upwind so the letter drifts to the center.",
          ],
          14: [
            "编号亮起的滑道决定要取哪一个包裹。",
            "Match the lit chute to a parcel at either end.",
          ],
          15: ["让 1 号先向左移动两次。", "Try moving ticket 1 left twice."],
        }[i],
      );
    $("actions").replaceChildren();
    let options = over
      ? win
        ? [tr("下一站 →", "Continue →")]
        : [tr("再试一次", "Try again")]
      : info[zh ? 4 : 5].split("|");
    options.forEach((text, n) => {
      const btn = document.createElement("button");
      btn.id = "choice" + n;
      if (!over) {
        const key = document.createElement("kbd");
        key.textContent = n + 1;
        btn.append(key);
        if (i === 7 && n < 3 && s.values[n] !== s.pos) btn.disabled = true;
      }
      btn.append(text);
      btn.onclick = () => (over ? go(win ? (i + 1) % 16 : i) : act(n));
      $("actions").append(btn);
    });
  }
  function albumImage() {
    const page = document.createElement("canvas");
    page.width = 2000;
    page.height = 1430;
    const pen = page.getContext("2d");
    function type(s, x, y, size, color, font = "Georgia", align = "left") {
      pen.fillStyle = color;
      pen.font = "700 " + size + "px " + font;
      pen.textAlign = align;
      pen.fillText(s, x, y);
    }
    const base = "#132c37",
      ivory = "#f9ebcc",
      golden = "#f8b95d";
    pen.fillStyle = base;
    pen.fillRect(0, 0, page.width, page.height);
    pen.fillStyle = "#203c45";
    for (let x = 0; x < 2000; x += 13)
      for (let y = 0; y < 1430; y += 13) pen.fillRect(x, y, 2, 2);
    type(tr("万物邮局", "Elsewhere Post"), 76, 104, 66, ivory);
    type(
      tr(
        "十 六 站   /   寄 给 远 方 的 十 六 件 小 事",
        "S T A M P   C O L L E C T I O N     /     V O L .   0 1",
      ),
      80,
      149,
      22,
      golden,
      "monospace",
    );
    type(pad(done.size) + " / 16", 1920, 105, 50, golden, "monospace", "right");
    type(
      "P L A Y X    •    E L S E W H E R E    P O S T",
      1920,
      149,
      21,
      ivory,
      "monospace",
      "right",
    );
    kit.cards.forEach((card, j) => {
      const x = 80 + 470 * (j % 4),
        y = 201 + 302 * Math.floor(j / 4),
        got = done.has(j);
      pen.save();
      pen.translate(x, y);
      if (!got) {
        pen.setLineDash([9, 9]);
        pen.strokeStyle = "#86a39e";
        pen.lineWidth = 2;
        pen.strokeRect(0, 0, 432, 270);
        type(pad(j + 1), 216, 147, 36, "#8da8a8", "monospace", "center");
      } else {
        pen.fillStyle = ivory;
        pen.fillRect(0, 0, 432, 270);
        pen.fillStyle = base;
        for (let z = 0; z <= 432; z += 18) {
          for (const p of [
            [z, 0],
            [z, 270],
            ...(z > 270
              ? []
              : [
                  [0, z],
                  [432, z],
                ]),
          ]) {
            pen.beginPath();
            pen.arc(...p, 5, 0, 2 * Math.PI);
            pen.fill();
          }
        }
        pen.drawImage(sheets[card.sheet], ...card.source, 16, 16, 400, 208);
        type(zh ? card.cn : card.en, 20, 253, 24, base);
        type(pad(j + 1), 407, 253, 26, "#ac3326", "monospace", "right");
        pen.fillStyle = ivory;
        pen.fillRect(17, 17, 62, 28);
        type("PX", 48, 39, 20, base, "Georgia", "center");
        pen.strokeStyle = "rgba(57,30,30,.73)";
        pen.lineWidth = 2;
        pen.translate(363, 64);
        pen.rotate(-0.26);
        for (const radius of [35, 43]) {
          pen.beginPath();
          pen.arc(0, 0, radius, 0, Math.PI * 2);
          pen.stroke();
        }
        for (let l = -1; l <= 1; l++) {
          pen.beginPath();
          pen.moveTo(35, 10 * l);
          pen.quadraticCurveTo(49, 10 * l - 6, 64, 10 * l);
          pen.stroke();
        }
        type("POST", 0, 6, 18, "#351e20b3", "serif", "center");
      }
      pen.restore();
    });
    return page.toDataURL();
  }
  function displayAlbum() {
    const opened = $("grid").hidden;
    $("grid").hidden = !opened;
    $("prints").hidden = opened;
    $("book").textContent = opened
      ? tr("邮票册", "Stamps")
      : tr("返回邮路", "Map");
    $("heading").textContent =
      (opened
        ? tr("万物邮局 · 选一站", "Elsewhere Post · Pick a stop")
        : tr("长按或右键保存", "Hold or right-click to save")) +
      "   " +
      done.size +
      " / 16";
    if (!opened) $("prints").src = albumImage();
    $("menu").scrollTop = 0;
  }
  $("book").onclick = displayAlbum;
  function menu() {
    $("prints").hidden = true;
    $("book").textContent = tr("邮票册", "Stamps");
    $("book").disabled = !done.size;
    $("grid").hidden = false;
    $("menu").scrollTop = 0;

    $("menu").hidden = false;
    $("grid").replaceChildren();
    $("heading").textContent =
      tr("万物邮局 · 选一站", "Elsewhere Post · Pick a stop") +
      "   " +
      done.size +
      " / 16";
    kit.cards.forEach((card, j) => {
      const button = document.createElement("button"),
        label = document.createElement("span");
      label.textContent =
        pad(j + 1) +
        "  " +
        dispatchRules(j).info[zh ? 0 : 1] +
        (done.has(j) ? " ✓" : "");
      button.id = "station" + j;
      button.append(label);
      if (done.has(j)) button.className = "delivered";
      button.style.backgroundImage = "url(" + kit.images[j >> 2] + ")";
      button.style.backgroundPosition =
        (j % 2 ? "100%" : "0%") + " " + (j % 4 > 1 ? "100%" : "0%");
      button.onclick = () => go(j);
      $("grid").append(button);
    });
  }
  $("ticket").onclick = $("list").onclick = menu;
  $("close").onclick = () => {
    $("menu").hidden = true;
  };
  $("retry").onclick = () => go(i);
  $("lang").onclick = () => {
    zh = !zh;
    update();
    draw();
  };
  function key(e) {
    if (
      !host.isConnected ||
      e.repeat ||
      !$("menu").hidden ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey
    )
      return;
    if (/^[1-4]$/.test(e.key)) $("choice" + (+e.key - 1))?.click();
    if (e.code === "KeyR") go(i);
    if (e.code === "KeyM") menu();
  }
  window.addEventListener("keydown", key);
  function rect(x, y, w, h, col, r = 0, edge = null, line = 2) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = col;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = line;
      c.stroke();
    }
  }
  function oval(x, y, w, h, col) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 2 * PI);
    c.fill();
  }
  function line(pts, color, width = 3, fill = false) {
    c.beginPath();
    for (let j = 0; j < pts.length; j += 2) c.lineTo(pts[j], pts[j + 1]);
    if (fill) {
      c.fillStyle = color;
      c.fill();
    } else {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    }
  }
  function text(s, x, y, col, size = 22, font = "system-ui") {
    c.font = "800 " + size + "px " + font;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = col;
    c.fillText(s, x, y);
  }
  function glow(x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col + "00");
    oval(x, y, r, r, g);
  }
  function stamp(x, y, title, w = 130) {
    const [ink, paper] = colors;
    rect(x - w / 2, y - 22, w, 44, ink, 8, paper);
    text(title, x, y, paper, 22);
  }
  function envelope(x, y, s = 1) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    rect(-32, -21, 64, 42, "#fff3c9", 4, "#432432", 3);
    line([-32, -21, 0, 4, 32, -21], "#9b533c", 3);
    oval(0, 3, 7, 7, "#c54230");
    c.restore();
  }
  function parcel(x, y, item) {
    const [ink, paper] = colors;
    if (item === 0) envelope(x, y, 1.04);
    if (item === 1) {
      rect(x - 30, y - 28, 60, 54, "#d99242", 4, ink);
      rect(x - 31, y - 30, 62, 15, "#ffce7a", 2, ink);
      rect(x - 6, y - 30, 12, 55, paper);
    }
    if (item === 2) {
      oval(x, y + 16, 42, 13, paper);
      oval(x, y + 6, 34, 19, "#a94e22");
      oval(x, y - 1, 32, 19, "#ffba51");
      for (let a = -1; a < 2; a++)
        line([x + a * 14 - 3, y - 8, x + a * 14 + 2, y + 3], "#fff3ba", 5);
    }
  }
  function draw() {
    const image = sheets[i >> 2];
    if (!image.naturalWidth) return;
    const [ink, paper, red, blue, gold] = colors,
      { s, goal } = level,
      v = s.values,
      n = Math.min(s.step, v.length - 1);
    const phase = Math.min(1, Math.max(0, (t - changed) * 1.65)),
      f = phase * phase * (3 - 2 * phase);
    const p = s.pos,
      pos = oldPos + (p - oldPos) * f,
      lift = sin(phase * PI),
      bob = sin(t * 3);
    c.imageSmoothingEnabled = kit.cards[i].medium !== "pixel";
    c.drawImage(image, ...kit.cards[i].source, 0, 0, 960, 540);
    c.lineJoin = "round";
    c.lineCap = "round";
    const foreground = living.draw({
      index: i,
      state: s,
      t,
      oldPos,
      oldValues,
      pos,
      lift,
      n,
      colors,
      f,
    });
    if (s.result !== "play")
      $("stamp").style.opacity = String(
        Math.max(0, Math.min(1, (t - changed - 0.47) * 7)),
      );
    switch (i) {
      case 0: {
        for (let j = 0; j < v.length; j++) {
          const x =
              397 +
              113 * j +
              113 * (1 - Math.min(1, Math.max(0, (phase - 0.38) / 0.62))),
            y = 320 + j * 5 + bob * 2;
          oval(x, y + 26, 39, 9, "#28192068");
          parcel(x, y, v[j]);
          if (j === 0)
            line([x - 14, y - 58, x, y - 40, x + 14, y - 58], red, 0, true);
        }
        break;
      }
      case 1: {
        const X = 270 + pos * 62,
          Y = 368 + 3 * bob;
        for (let j = 0; j < 8; j++) {
          const x = 270 + j * 62;
          oval(x, 400, 15, 10, j === 4 ? red : ink);
          text(j, x, 400, paper, 15);
        }
        line([493, 375, 516, 335, 546, 375], ink, 0, true);
        text("!", 517, 362, paper, 20);
        line(
          [X - 54, Y - 14, X + 52, Y - 14, X + 34, Y + 5, X - 33, Y + 5],
          ink,
          0,
          true,
        );
        line([X, Y - 16, X, Y - 86], ink, 4);
        line([X + 4, Y - 82, X + 4, Y - 20, X + 49, Y - 20], paper, 0, true);
        line([X - 6, Y - 69, X - 6, Y - 20, X - 38, Y - 20], red, 0, true);
        for (let j = 0; j < 5; j++)
          line(
            [X - 40 + j * 5, Y + 10 + j * 3, X + 16 + j * 6, Y + 10 + j * 3],
            "#ccfff489",
            2,
          );
        stamp(480, 244, tr("潮", "Tide") + "  " + (v[n] > 0 ? "+" : "") + v[n]);
        break;
      }
      case 2: {
        const [a, b] = v[n];
        stamp(585, 249, tr("寄往", "Send") + "  " + b, 166);
        for (let j = 0; j < 2; j++) {
          const x = 494 + j * 92;
          rect(x - 38, 309, 76, 92, paper, 4, ink);
          rect(x - 31, 316, 62, 78, "#00000000", 1, red, 1);
          text(
            j ? (s.result === "sent" ? ["月", "木", "青"][s.last] : "?") : a,
            x,
            352,
            j ? red : ink,
            48,
            "serif",
          );
        }
        if (s.step > 0 && s.result !== "miss")
          text(v[s.step - 1][1], 698, 356, red, 50, "serif");
        break;
      }
      case 3: {
        function at(k) {
          let a = (k * PI) / 4 - PI / 2;
          return [459 + 229 * cos(a), 255 + 153 * sin(a)];
        }
        c.beginPath();
        c.ellipse(459, 255, 229, 153, 0, 0, PI * 2);
        c.strokeStyle = paper;
        c.lineWidth = 3;
        c.setLineDash([6, 8]);
        c.stroke();
        c.setLineDash([]);
        for (let j = 0; j < 8; j++) {
          const [x, y] = at(j);
          oval(x, y, 20, 20, j === 7 ? red : ink);
          text(j === 7 ? "★" : j, x, y, paper, 23);
        }
        const delta = [2, 3, -1][s.last] || 0;
        const [x, y] = at(p - delta * (1 - f));
        glow(x, y, 56, gold);
        envelope(x, y - 21, 0.84);
        break;
      }
      case 4: {
        for (let j = 0; j < 3; j++) {
          const x = 369 + 124 * j,
            h = oldValues[j] + (v[j] - oldValues[j]) * f;
          line([x, 331, x, 299 - h * 31], ink, 5);
          for (let m = 0; m <= v[j]; m++) {
            let y = 306 - m * 25;
            oval(x + 14, y, 16, 7, blue);
            oval(x - 14, y - 7, 15, 7, ink);
          }
          if (h > 0)
            for (let a = 0; a < 6; a++) {
              oval(
                x + sin((a * PI) / 3) * 13,
                297 - h * 31 + cos((a * PI) / 3) * 13,
                10,
                10,
                red,
              );
            }
          oval(x, 297 - h * 31, 8, 8, gold);
          line(
            [x - 34, 321, x + 34, 321, x + 26, 375, x - 26, 375],
            "#a45935",
            1,
            true,
          );
          rect(x - 38, 315, 76, 14, "#dc8650", 4, ink);
          stamp(x, 390, v[j] + " / " + [1, 2, 1][j], 88);
        }
        break;
      }
      case 5: {
        rect(106, 208, 409, 151, ink, 12, paper, 3);
        const meter = (x) => 136 + (x - 88) * 15;
        rect(meter(96) - 8, 227, 16, 94, blue);
        for (let j = 88; j < 113; j++)
          rect(meter(j), 233, 2, j % 2 ? 9 : 18, paper);
        for (let j = 0; j < 90; j++) {
          let y =
            286 +
            sin(j * 0.42 + t * 8) * 15 +
            sin(j * 643 + t * 23) * Math.min(22, Math.abs(pos - 96) * 4);
          rect(135 + j * 3.9, y, 4, 4, gold);
        }
        rect(meter(pos), 225, 4, 92, red);
        text(p + " MHz", 310, 333, paper, 23, "monospace");
        break;
      }
      case 6: {
        for (let j = 0; j < 7; j++) {
          const x = 288 + j * 58;
          rect(x, 295, 55, 12, "#251a3a99", 0, paper, 1);
          text(j + 1, x + 27, 329, j === 3 ? "#ffb783" : paper, 20);
        }
        let x = 288;
        for (const [j, d] of v.entries()) {
          let w = 58 * d,
            y = 270 - (j === v.length - 1 ? lift * 39 : 0);
          rect(x, y, w - 3, 34, "#bc753f", 0, ink, 4);
          rect(x + 4, y + 5, w - 12, 5, gold);
          rect(x + 8, y + 20, 6, 6, ink);
          rect(x + w - 16, y + 20, 6, 6, ink);
          x += w;
        }

        break;
      }
      case 7: {
        for (let j = 0; j < 3; j++) {
          const x =
            316 +
            j * 127 +
            ((oldValues[j] ?? 0) + (v[j] - oldValues[j]) * f) * 136;
          const y =
            347 -
            j * 26 -
            ((oldValues[j] ?? 0) + (v[j] - oldValues[j]) * f) * 118;
          stamp(
            x,
            y,
            (zh ? ["狼", "羊", "草"] : ["Wolf", "Sheep", "Hay"])[j],
            92,
          );
        }
        stamp(
          479,
          121,
          p
            ? tr("上游 · 返航", "Upper · return")
            : tr("下游 · 出发", "Lower · cross"),
          210,
        );

        break;
      }
      case 8: {
        const [kg, valid] = v[n];
        c.save();
        c.translate(467, 314 - 49 * lift);
        c.rotate(-0.09 + 0.12 * lift);
        rect(-106, -65, 212, 130, paper, 3, ink, 4);
        for (let m = 0; m < 3; m++) rect(-87, -36 + 11 * m, 64 + m * 7, 4, ink);
        text(kg + " kg", -48, 22, ink, 32, "Georgia");
        if (valid) oval(51, 0, 34, 34, red);
        else rect(19, -32, 64, 64, red);
        text("✦", 51, 0, paper, 30);
        c.restore();
        break;
      }
      case 9: {
        for (let j = 0; j < 3; j++) {
          let x = 163 + j * 313,
            y = 258 + (j === 1 ? -27 : 0),
            a = v[j];
          if (a) {
            glow(x, y, 126, "#ffb64e");
            for (let l = -2; l <= 2; l++)
              rect(x + l * 23 - 8, y - 32, 16, 59, "#ffe79a", 2);
          } else rect(x - 67, y - 40, 134, 80, "#15192bdd", 4, "#756498");
          line([x, 180, x, y - 12], a ? gold : blue, 3);
          oval(x, y, 22, 22, a ? paper : ink);
          text(a ? "✦" : "○", x, y, a ? ink : blue, 28);
          if (a)
            for (let l = 0; l < 10; l++)
              rect(
                x - 30 + sin(l + t * 2) * 22,
                369 + l * 4,
                59,
                2,
                "#fbd98c99",
              );
        }
        break;
      }
      case 10: {
        const mid = 204 + v[n] * 552;
        rect(184, 330, 592, 58, ink, 25, paper, 4);
        rect(mid - 57, 335, 114, 48, gold, 12);
        line([mid, 324, mid, 396], red, 3);
        const x = 204 + pulse() * 552;
        oval(x, 359, 19, 19, paper);
        oval(x, 359, 12, 12, red);
        const completed = s.step - Number(s.result === "miss");
        for (let j = 0; j < goal; j++) {
          const cx = 434 + j * 46;
          oval(cx, 413, 15, 15, ink);
          if (j < completed)
            line([cx - 7, 413, cx - 2, 418, cx + 8, 407], gold, 4);
          else oval(cx, 413, 5, 5, paper);
        }
        break;
      }
      case 11: {
        for (let j = 0; j < 2; j++) {
          const x = 337 + j * 148,
            y = 323,
            rot = v[j] - (1 - f) * (s.last === 0 ? (j ? -1 : 1) : j);
          glow(x, y, 110, gold);
          c.save();
          c.translate(x, y);
          c.rotate((rot * PI) / 3);
          for (let k = 0; k < 12; k++) {
            c.rotate(PI / 6);
            rect(-9, -80, 18, 21, gold, 2, ink);
          }
          oval(0, 0, 68, 68, ink);
          oval(0, 0, 63, 63, gold);
          oval(0, 0, 55, 55, "#62362b");
          c.restore();
          for (let k = 0; k < 6; k++) {
            const a = (k * PI) / 3;
            text(
              k,
              x + 44 * sin(a),
              y - 44 * cos(a),
              k === 3 ? "#ffbd54" : paper,
              18,
              "serif",
            );
          }
          line(
            [x, y, x + 32 * sin((rot * PI) / 3), y - 32 * cos((rot * PI) / 3)],
            paper,
            6,
          );
          oval(x, y, 10, 10, red);
          oval(x, y, 5, 5, gold);
        }
        break;
      }
      case 12: {
        for (let j = 0; j < 3; j++) {
          let x = 339 + j * 224,
            y = 391 - v[j][1] * 57;
          c.beginPath();
          c.ellipse(x, y, 25, 47, 0, 0, PI * 2);
          c.lineWidth = 6;
          c.strokeStyle = j < s.step ? blue : red;
          c.stroke();
          stamp(x, y - 71, (v[j][0] > 0 ? "+" : "") + v[j][0], 60);
          stamp(x, y + 73, "H " + v[j][1], 68);
        }
        const x = 115 + 224 * (s.step - 1 + f),
          y = 391 - pos * 57 + 2 * bob;
        line(
          [x - 61, y - 26, x + 66, y, x - 48, y + 19, x - 21, y],
          ink,
          0,
          true,
        );
        line([x - 55, y - 22, x + 59, y, x - 21, y - 3], paper, 0, true);
        line([x - 21, y - 3, x + 64, y, x - 41, y + 15], red, 0, true);
        stamp(145, 154, tr("高度 ", "Alt ") + p, 115);
        break;
      }
      case 13: {
        const wind = v[n],
          lane = (a) => 479 + a * 163;
        for (let j = -1; j < 2; j++) {
          const x = lane(j);
          line([x, 197, x, 355], paper, 2);
          oval(x, 357, 41, 13, j === 0 ? red : ink);
          text(j + 2, x, 356, paper, 17);
        }
        stamp(
          479,
          142,
          wind === 0 ? tr("静风", "Calm") : wind > 0 ? "→  +1" : "−1  ←",
          142,
        );
        if (s.step) {
          let x = lane(s.last - 1 + v[s.step - 1] * f),
            y = 184 + 138 * f;
          envelope(x, y);
        } else envelope(479, 229 + bob * 4);
        break;
      }
      case 14: {
        const dest = [1, 2, 2, 3, 1][Math.min(s.step, 4)];
        for (let j = 1; j <= 3; j++) {
          let x = 482 + (j - 2) * 173;
          rect(x - 37, 208, 74, 55, j === dest ? red : ink, 0, paper);
          text("0" + j, x, 236, paper, 30, "monospace");
        }
        v.forEach((num, j) => {
          const x =
            480 +
            (j - (v.length - 1) / 2) * 75 +
            (s.last === 0 ? 1 : -1) * (1 - f) * 37;
          rect(x - 30, 343, 60, 52, paper, 0, ink, 4);
          text(num, x, 369, ink, 28, "monospace");
        });
        break;
      }
      case 15: {
        for (let j = 0; j < 3; j++) {
          let start = oldValues.indexOf(v[j]);
          let delta = Math.round(f * 6) / 6;
          let x = 479 + ((1 - delta) * start + j * delta - 1) * 183;
          let y = 287 + Math.sign(j - start) * lift * 48;
          glow(x, y, 91, "#ffda80");
          rect(x - 40, y - 54, 80, 108, paper, 8, ink);
          rect(x - 32, y - 47, 64, 94, "#00000000", 6, red, 2);
          text(v[j], x, y - 5, ink, 37, "Georgia");
          text("•••", x, y + 30, red, 14);
        }
        break;
      }
    }
    foreground?.();
  }
  function loop(now) {
    if (!host.isConnected) {
      window.removeEventListener("keydown", key);
      return;
    }
    if (!$("menu").hidden) {
      last = now;
    } else if (sheets[i >> 2].naturalWidth) {
      t +=
        last === undefined
          ? 0
          : Math.min(0.05, Math.max(0, (now - last) / 1000));
      draw();
    }
    last = now;
    raf = requestAnimationFrame(loop);
  }
  [...sheets, ...Object.values(portraits), ...Object.values(fronts)].forEach(
    (im) => (im.onload = draw),
  );
  canvas.onpointerdown = canvas.onpointermove = (e) => {
    const b = canvas.getBoundingClientRect();
    living.look(
      [
        ((e.clientX - b.left) * 960) / b.width,
        ((e.clientY - b.top) * 540) / b.height,
      ],
      e.pointerType === "touch" ? t + 1.4 : Infinity,
    );
  };
  canvas.onpointerleave = (e) => {
    if (e.pointerType !== "touch") living.look(null);
  };
  go(i);
  raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("keydown", key);
    root.replaceChildren();
  };
}
