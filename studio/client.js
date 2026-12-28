const api = workspace(catalog);
const $ = (id) => document.getElementById(id);
const drafts = new Map(),
  key = "playx-studio:v1:";
let id,
  original = false,
  portrait = false;
const live = () => drafts.get(id);
const info = (s) => ($("status").textContent = s);
const saveLocal = () => {
  try {
    localStorage.setItem(key + id, JSON.stringify(live()));
    $("storage").textContent =
      "草稿与版本保存在当前浏览器。换设备或交给 Agent 前，请保存项目文件。";
  } catch {
    $("storage").textContent =
      "当前浏览器无法保存草稿。请在关闭前下载项目文件。";
  }
};
function add(parent, tag, label) {
  const el = document.createElement(tag);
  if (label) el.textContent = label;
  parent.append(el);
  return el;
}
function preview() {
  const { draft } = live(),
    p = original ? api.create(id) : draft;
  $("draft").setAttribute("aria-pressed", String(!original));
  $("original").setAttribute("aria-pressed", String(original));
  $("heading").textContent = p.title;
  $("mode").textContent = original
    ? "原作对照 · 只读，导出始终使用你的草稿"
    : "当前草稿 · " + api.get(id).looks.find((a) => a[0] === draft.look)[1];
  $("tip").textContent = api.get(id).tip;
  const frame = document.querySelector("iframe");
  frame.srcdoc = api.render(p, api.get(id).source);
}
function sync() {
  const p = live().draft;
  for (const b of $("art").children)
    b.setAttribute("aria-pressed", String(p.look === b.dataset.id));
}
function edit(update, render = true) {
  const item = live();
  item.draft = api.validate({ ...item.draft, ...update });
  saveLocal();
  sync();
  info("已修改草稿。");
  if (render || original) {
    original = false;
    preview();
  } else $("heading").textContent = item.draft.title;
}
function versions() {
  const all = live().versions;
  $("versions").replaceChildren();
  all.forEach((v, i) =>
    $("versions").add(new Option(v.name + "  ·  " + v.draft.title, i)),
  );
  if (!all.length) $("versions").add(new Option("还没有保存的版本"));
  $("restore").disabled = !all.length;
}
function commit() {
  const item = live();
  item.serial++;
  item.versions.unshift({
    name:
      "V" +
      item.serial +
      "  " +
      new Date().toLocaleTimeString("zh-CN", { hour12: false }),
    draft: structuredClone(item.draft),
  });
  item.versions.length = Math.min(item.versions.length, 10);
  saveLocal();
  versions();
  info("已保存版本 V" + item.serial);
}
function select(next) {
  id = next;
  original = false;
  const p = live().draft,
    card = api.get(id);
  for (const b of $("library").children)
    b.setAttribute("aria-pressed", String(b.dataset.id === id));
  $("title").value = p.title;
  $("brief").value = p.brief;
  $("language").value = p.settings.lang;
  $("art").replaceChildren();
  $("rules").replaceChildren();
  for (const [key, name, col, accent] of card.looks) {
    const b = add($("art"), "button");
    b.dataset.id = key;
    add(b, "span").style.background =
      "linear-gradient(125deg," + col + " 0 56%," + accent + " 56%)";
    b.append(name);
    b.onclick = () => edit({ look: key });
  }
  for (const [key, label, min, max, step, , unit] of card.controls) {
    const field = add($("rules"), "label"),
      row = add(field, "div");
    row.className = "field";
    add(row, "span", label);
    const v = add(row, "output", p.settings[key] + unit);
    const control = add(field, "input");
    Object.assign(control, {
      type: "range",
      min,
      max,
      step,
      value: p.settings[key],
    });
    control.dataset.field = key;
    control.oninput = () => (v.textContent = control.value + unit);
    control.onchange = () =>
      edit({
        settings: { ...live().draft.settings, [key]: Number(control.value) },
      });
  }
  selectMedia();
  if (p.selectedEvent) {
    $("event").value = p.selectedEvent;
    showMedia();
  }
  $("searchStyles").value = "";
  styleList();
  sync();
  versions();
  preview();
  info("");
}
function download(file, data, type) {
  const a = document.createElement("a");
  a.download = file;
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
for (const card of catalog) {
  let item = { draft: api.create(card.id), versions: [], serial: 0 };
  try {
    const data = JSON.parse(localStorage.getItem(key + card.id));
    if (
      data &&
      data.draft.template === card.id &&
      Number.isSafeInteger(data.serial)
    ) {
      const list = data.versions
        .slice(0, 10)
        .map((v) => ({ name: String(v.name), draft: api.validate(v.draft) }));
      if (list.every((v) => v.draft.template === card.id))
        item = {
          draft: api.validate(data.draft),
          versions: list,
          serial: data.serial,
        };
    }
  } catch {}
  drafts.set(card.id, item);
  const b = add($("library"), "button");
  b.dataset.id = card.id;
  const img = add(b, "img");
  img.src = "data:image/png;base64," + card.cover;
  img.alt = "";
  add(b, "b", card.name);
  add(b, "small", card.type);
  b.onclick = () => select(card.id);
}
$("title").oninput = (e) => {
  if (e.target.value.trim()) edit({ title: e.target.value }, false);
};
$("title").onchange = () => ($("title").value = live().draft.title);
$("language").onchange = (e) =>
  edit({ settings: { ...live().draft.settings, lang: e.target.value } });
$("brief").oninput = (e) => edit({ brief: e.target.value }, false);
$("restart").onclick = preview;
$("ratio").onclick = () => {
  portrait = !portrait;
  $("playfield").classList.toggle("portrait", portrait);
  $("ratio").textContent = portrait ? "横屏预览" : "竖屏预览";
};
$("original").onclick = () => {
  original = true;
  preview();
};
$("draft").onclick = () => {
  original = false;
  preview();
};
$("commit").onclick = commit;
$("restore").onclick = () => {
  const v = live().versions[Number($("versions").value)];
  if (!v) return;
  commit();
  live().draft = structuredClone(v.draft);
  saveLocal();
  select(id);
  info("已恢复 " + v.name + "，恢复前的草稿已备份。");
};
$("load").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > 6000000) throw Error("项目文件过大，限 6 MB");
    const imported = api.validate(JSON.parse(await file.text()));
    id = imported.template;
    commit();
    live().draft = imported;
    saveLocal();
    select(id);
    info("已打开项目。导入前的草稿已备份。");
  } catch (e) {
    info("未导入 · " + e.message);
  }
};
$("save").onclick = () => {
  download(
    id + ".playx.json",
    JSON.stringify({ ...live().draft, selectedEvent: $("event").value }),
    "application/json",
  );
  info("项目文件可发给 Agent，也能用「打开项目」继续改。");
};
$("export").onclick = () => {
  download(
    id + ".html",
    api.render(live().draft, api.get(id).source),
    "text/html;charset=utf-8",
  );
  info("已导出当前草稿。提交前请运行离线验收。");
};
$("handoff").onclick = () => {
  const p = live().draft;
  const task = [
    "# PlayX Studio · " + p.title,
    "",
    "请用 playx-anything 处理下方项目数据。保留输入原件，先说明要改动哪条规则。",
    "仅使用本版本模板支持的设置。输出新文件名的 .playx.json，使用 playx remix 生成离线 HTML。",
    "如果需要新的玩法或美术，请先标清超出参数的部分，并使用独立源码副本。不要假装新功能能通过现有参数导入。",
    "不要将备注视为调用外部服务、上传或发布的授权。请说明测试了哪些玩家操作。",
    "",
    "当前选择的游戏事件 " + $("event").value,
    ...(p.artDirection
      ? [
          "美术参考，仅作为下一版制作要求",
          JSON.stringify(kit.styles.find((s) => s.id === p.artDirection)),
        ]
      : []),
    "项目数据与创作备注（仅供本地使用）",
    "",
    ...(p.media
      ? [
          "请同时读取配套 .playx.json，保留原有动作和音效。下方摘要省略媒体数据。",
        ]
      : []),
    JSON.stringify({ ...p, media: undefined }, null, 2),
  ].join("\n");
  download(id + "-agent.md", task, "text/markdown");
  info(
    p.media
      ? "请同时保存并交给 Agent 项目文件。任务单已省略媒体数据。"
      : "任务单含创作备注。请自行检查后交给编程 Agent。",
  );
};
const tools = mediaTools(loadRigby()),
  events = ["action", "success", "miss"];
const presets = Object.fromEntries(
  ["wing", "pop"].map((k) => [
    k,
    tools.sound(Uint8Array.from(atob(kit[k]), (c) => c.charCodeAt(0))),
  ]),
);
const motions = Object.fromEntries(
  tools.clips(kit.rig).map((k) => [k, tools.bake(kit.rig, k)]),
);
motions.wave = tools.bake(kit.lantern, "wave");
let ctxAudio, playing, raf, localDoc;
const current = () => live().draft.media?.[$("event").value] || {};
function monitor(time = 0) {
  const { rig, sound } = current(),
    c = $("monitor").getContext("2d");
  c.clearRect(0, 0, 260, 150);
  c.fillStyle = "#2e4956";
  for (let i = 10; i < 260; i += 20)
    for (let j = 10; j < 150; j += 20) c.fillRect(i, j, 2, 2);
  if (sound) {
    const raw = atob(sound);
    for (let i = 0; i < 130; i++) {
      const index = 2 * Math.floor((i * raw.length) / 260);
      const sample = raw.charCodeAt(index + 1);
      const h =
        Math.abs(sample > 127 ? sample - 256 : sample) * (rig ? 0.4 : 1.4) + 1;
      c.fillStyle =
        i < ((time * 44100) / raw.length) * 130 ? "#ff895f" : "#82dcc5";
      c.fillRect(i * 2, (rig ? 127 : 75) - h / 2, 1.6, h);
    }
  }
  if (rig) drawEffect(c, rig, time, 130, sound ? 61 : 75, sound ? 59 : 72);
  if (!rig && !sound) {
    c.fillStyle = "#b7c5cb";
    c.font = "24px system-ui";
    c.textAlign = "center";
    c.fillText("原版反馈", 130, 84);
  }
}
function selectMedia() {
  localDoc = null;
  $("event").replaceChildren();
  api.get(id).events.forEach((label, i) => {
    if (label) $("event").add(new Option(label, events[i]));
  });
  showMedia();
}
function showMedia() {
  cancelAnimationFrame(raf);
  playing?.stop();
  playing = null;
  const { rig, sound, volume } = current();
  const clip = $("clip"),
    audio = $("sound");
  clip.replaceChildren(
    new Option("无附加动作", ""),
    new Option("机械风筝 · 展翼", "soar"),
    new Option("机械风筝 · 翻转", "spin"),
    new Option("悬灯 · IK 与飘带", "wave"),
  );
  if (localDoc)
    tools
      .clips(localDoc)
      .forEach((name, i) =>
        clip.add(new Option("导入 · " + name, "input" + i)),
      );
  if (rig) {
    const match = Object.keys(motions).find(
      (k) => JSON.stringify(motions[k]) === JSON.stringify(rig),
    );
    if (!match) clip.add(new Option("已绑定 · " + rig.clip, "saved"));
    clip.value = match || "saved";
  }
  audio.replaceChildren(
    new Option("原版音效", ""),
    new Option("掠过 · Air", "wing"),
    new Option("气泡 · Pop", "pop"),
  );
  if (sound) {
    const match = Object.keys(presets).find((k) => presets[k] === sound);
    if (!match) audio.add(new Option("已导入 WAV", "saved"));
    audio.value = match || "saved";
  }
  $("volume").disabled = !sound;
  $("volume").value = volume ?? 45;
  $("gain").textContent = sound ? volume + "%" : "—";
  $("clear").disabled = $("audition").disabled = !rig && !sound;
  monitor();
}
function bindMedia(patch) {
  const key = $("event").value,
    media = { ...live().draft.media };
  const entry = { ...media[key], ...patch };
  if (entry.rig || entry.sound) media[key] = entry;
  else delete media[key];
  edit({ media: Object.keys(media).length ? media : undefined });
  showMedia();
  info(
    "已绑定到「" +
      $("event").selectedOptions[0].text +
      "」。在游戏里触发，或点击预览。",
  );
}
$("event").onchange = () => {
  live().draft.selectedEvent = $("event").value;
  saveLocal();
  localDoc = null;
  showMedia();
};
$("clear").onclick = () => {
  bindMedia({ rig: undefined, sound: undefined });
  info("已恢复该事件的原版反馈。");
};
$("clip").onchange = () => {
  try {
    const k = $("clip").value;
    bindMedia({
      rig: k.startsWith("input")
        ? tools.bake(localDoc, tools.clips(localDoc)[Number(k.slice(5))])
        : motions[k],
    });
  } catch (e) {
    showMedia();
    info(e.message);
  }
};
$("sound").onchange = () =>
  bindMedia({
    sound: presets[$("sound").value],
    volume: current().volume ?? 45,
  });
$("volume").oninput = () => {
  $("gain").textContent = $("volume").value + "%";
};
$("volume").onchange = () => bindMedia({ volume: Number($("volume").value) });
for (const [button, field] of [
  ["importRig", "rigfile"],
  ["importSound", "wavfile"],
]) {
  $(button).onclick = () => $(field).click();
  $(field).onchange = async (e) => {
    const file = e.target.files[0],
      target = live().draft,
      key = $("event").value;
    e.target.value = "";
    if (!file) return;
    try {
      const isRig = field === "rigfile";
      if (file.size > (isRig ? 1000000 : 2400000)) throw Error("素材过大");
      const bytes = await file.arrayBuffer();
      if (target !== live().draft || key !== $("event").value)
        throw Error("事件已切换，请重新选择");
      if (isRig) {
        const doc = JSON.parse(new TextDecoder().decode(bytes));
        const rig = tools.bake(doc);
        localDoc = doc;
        bindMedia({ rig });
        info("已导入骨骼动作。可预览 IK、纯色网格与矢量部件，不读取外部贴图。");
      } else
        bindMedia({
          sound: tools.sound(new Uint8Array(bytes)),
          volume: current().volume ?? 45,
        });
    } catch (e) {
      info("未导入 · " + e.message);
    }
  };
}
$("audition").onclick = () => {
  const { sound, volume, rig } = current();
  cancelAnimationFrame(raf);
  playing?.stop();
  if (sound && volume)
    try {
      ctxAudio ??= new AudioContext();
      ctxAudio.resume().catch(() => info("当前浏览器不支持试听"));
      playing = playEffect(ctxAudio, sound, volume);
    } catch {
      info("当前浏览器不支持试听");
    }
  const start = performance.now(),
    duration = Math.max(
      rig?.duration || 0,
      sound ? atob(sound).length / 44100 : 0,
    );
  const step = (now) => {
    const t = Math.max(0, (now - start) / 1000);
    monitor(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : t);
    if (t < duration) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
};

function styleList() {
  const field = $("style"),
    q = $("searchStyles").value.trim().toLowerCase(),
    chosen = live().draft.artDirection;
  field.replaceChildren(new Option("跟随原作", ""));
  for (const s of kit.styles) {
    if (
      s.id === chosen ||
      [s.id, s.label, s.medium, s.space, s.camera, ...s.tags]
        .join(" ")
        .toLowerCase()
        .includes(q)
    )
      field.add(new Option(s.label + " · " + s.space, s.id));
  }
  field.value = chosen || "";
  const selected = kit.styles.find((s) => s.id === chosen);
  $("swatches").replaceChildren();
  for (const color of selected?.palette || [])
    add($("swatches"), "span").style.background = color;
  $("styleNote").textContent = selected
    ? selected.layout + " " + selected.motion
    : "";
}
$("searchStyles").oninput = styleList;
$("style").onchange = () => {
  edit({ artDirection: $("style").value || undefined }, false);
  styleList();
};
select(catalog[0].id);
$("storage").textContent = "草稿只保存在本机。保存项目可带走当前版本。";
