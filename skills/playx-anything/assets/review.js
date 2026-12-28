import { createRenderer } from "./light.js";
import { makeForm, V } from "./forms.js";
import { glb } from "./glb.js";
import { display } from "./display.js";
import { createWorld } from "./world.js";
export function review(recipe, preferred, page, finish) {
  const $ = (id) => document.getElementById(id);
  const scene = recipe.scene,
    models = recipe.models,
    looks = recipe.looks;
  document.querySelector("h1").textContent = recipe.title;
  $("tag").textContent = looks.length + " 个方向";
  $("intro").textContent = scene
    ? "对比同一局的视觉方向。切换到模型，可拖动旋转，检查部件，修改选中方案。"
    : "拖动旋转，滚轮缩放。选择一个方向调整材质和部件，导出模型或保存可编辑配方。";
  if (scene) $("model").add(new Option("首屏实景", "@scene"));
  for (const k of Object.keys(models)) $("model").add(new Option(k, k));
  $("model").value = preferred || $("model").options[0].value;
  const state = {
    yaw: 0.7,
    tilt: 0.32,
    zoom: 0.84,
    split: false,
    selection: Math.max(
      0,
      looks.findIndex((look) => look.id === recipe.selected),
    ),
  };
  const pane = () => $("model").value;
  const chosen = () => looks[state.selection];
  const current = () => chosen().variants?.[pane()] || pane();
  const history = [];
  const remember = () => {
    history.push(
      structuredClone({ models, looks, selection: state.selection }),
    );
    if (history.length > 12) history.shift();
    $("undo").disabled = false;
  };
  function restore(snapshot) {
    Object.assign(models, snapshot.models);
    looks.forEach((v, i) => Object.assign(v, snapshot.looks[i]));
    state.selection = snapshot.selection;
    update();
    updateEditor();
  }
  $("undo").onclick = () => {
    if (history.length) restore(history.pop());
    $("undo").disabled = !history.length;
  };
  $("load").onclick = () => $("recipeFile").click();
  $("recipeFile").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    try {
      if (file.size > 8000000) throw Error("配方超过 8 MB");
      const other = JSON.parse(await file.text()),
        copy = structuredClone(recipe);
      for (const [key, parts] of Object.entries(copy.models)) {
        const edited = other.models[key];
        if (!Array.isArray(edited) || parts.length !== edited.length)
          throw Error("部件数量不同");
        parts.forEach((part, i) => {
          const from = edited[i];
          for (const field of ["shape", "ref", "socket", "name", "mat"])
            if (from[field] !== part[field]) throw Error("模型不同");
          for (const field of ["at", "rot", "size", "scale"]) {
            const v = from[field];
            if (v == null) {
              delete part[field];
              continue;
            }
            if (
              field === "scale" &&
              typeof v === "number" &&
              v > 0 &&
              v <= 200
            ) {
              part[field] = v;
              continue;
            }
            if (
              !Array.isArray(v) ||
              v.length !== 3 ||
              v.some((n) => !Number.isFinite(n) || Math.abs(n) > 360)
            )
              throw Error("部件参数不正确");
            part[field] = v;
          }
        });
      }
      for (const opt of copy.looks) {
        const incoming = other.looks.find((l) => l.id === opt.id);
        if (!incoming) throw Error("不是同一套方案");
        for (const [key, entry] of Object.entries(opt.materials)) {
          const v = incoming.materials[key];
          if (v == null) continue;
          const hex = v.color || v;
          if (!/^#[a-f0-9]{6}$/i.test(hex)) throw Error("颜色格式不正确");
          if (typeof entry === "object") entry.color = hex;
          else opt.materials[key] = hex;
        }
        for (const name of Object.keys(copy.models))
          makeForm(copy.models, name, opt);
      }
      remember();
      restore({
        models: copy.models,
        looks: copy.looks,
        selection: Math.max(
          0,
          looks.findIndex((l) => l.id === other.selected),
        ),
      });
      $("note").textContent = "已读回配方中的尺寸、旋转和颜色";
    } catch (err) {
      $("note").textContent = "请读取同一项目的配方 · " + err.message;
    }
  };
  $("game").hidden = !scene;
  $("game").onclick = () =>
    save(
      "play-" + chosen().id + ".html",
      finish(recipe, chosen(), page),
      "text/html",
    );
  let drag;
  function create(tag, parent, text) {
    const elem = document.createElement(tag);
    if (text) elem.textContent = text;
    parent.append(elem);
    return elem;
  }
  function save(name, data, type) {
    const blob = new Blob([data], { type }),
      url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }
  const views = looks.map((look, i) => {
    const root = create("article", $("grid")),
      canvas = create("canvas", root);
    canvas.width = 920;
    canvas.height = 552;
    const fx = create("canvas", root);
    fx.className = "fx";
    fx.width = 920;
    fx.height = 552;
    const panel = create("section", root),
      line = create("div", panel);
    line.className = "row";
    create("b", line, look.name);
    const choose = create("button", line, "选用");
    create("p", panel, look.description);
    const summary = create("small", panel);
    choose.onclick = () => {
      state.selection = i;
      updateEditor();
      paint();
    };
    canvas.onpointerdown = (e) => {
      if (pane() === "@scene") return;
      canvas.setPointerCapture(e.pointerId);
      drag = [e.clientX, e.clientY, state.yaw, state.tilt];
    };
    canvas.onlostpointercapture = () => (drag = null);
    canvas.onpointermove = (e) => {
      if (!drag) return;
      state.yaw = drag[2] - (e.clientX - drag[0]) * 0.012;
      state.tilt = V.bound(
        drag[3] + (e.clientY - drag[1]) * 0.012,
        -1.47,
        1.47,
      );
      paint();
    };
    canvas.onwheel = (e) => {
      if (pane() !== "@scene") {
        e.preventDefault();
        state.zoom = V.bound(state.zoom + e.deltaY * 0.001, 0.55, 2);
        paint();
      }
    };
    return { root, choose, canvas, look, summary, fx };
  });
  function setup(v) {
    v.renderer?.dispose();
    const { look, canvas, summary } = v;
    v.fx.hidden = pane() !== "@scene";
    if (pane() === "@scene") {
      const sim = createWorld(scene);
      v.renderer = display(canvas, v.fx, recipe, look, sim, "normal");
      v.draw = () => {
        const f = v.renderer.draw(0, true);
        const hud = v.fx.getContext("2d");
        hud.fillStyle = "#09172899";
        hud.fillRect(30, 30, 229, 64);
        hud.fillStyle = look.accent;
        hud.fillRect(30, 30, 4, 64);
        hud.font = "bold 15px monospace";
        hud.fillText("目标  0 / " + sim.s.objectives.length, 47, 54);
        hud.fillStyle = "#fff";
        hud.font =
          "bold 22px " + (look.type === "book" ? "serif" : "system-ui");
        hud.fillText(sim.s.objectives[0].title, 47, 82);
        summary.textContent =
          "首帧 · " + f.triangles.toLocaleString() + " 三角面 · " + look.id;
      };
      return;
    }
    const f = makeForm(models, pane(), look);
    const { size, center } = f.box;
    const radius = Math.max(0.01, Math.hypot(...size) * 0.5);
    const renderer = createRenderer(
      canvas,
      { ...look, mist: 0 },
      { shadowSize: 0 },
    );
    v.renderer = renderer;
    renderer.upload("mesh", f.vertices);
    const exploded = f.vertices.slice();
    for (const group of f.groups) {
      const avg = [0, 0, 0];
      for (let j = group.start; j < group.start + group.count; j++)
        for (let k = 0; k < 3; k++)
          avg[k] += exploded[j * 13 + k] / group.count;
      for (let j = group.start; j < group.start + group.count; j++)
        for (let k = 0; k < 3; k++)
          exploded[j * 13 + k] += 0.7 * (avg[k] - center[k]);
    }
    renderer.upload("parts", exploded);
    summary.textContent =
      size.map((x) => +x.toFixed(3)).join(" × ") +
      " m  ·  " +
      f.groups.length +
      " 件  ·  " +
      (f.vertices.length / 39).toLocaleString() +
      " 面";
    v.draw = () => {
      const { yaw, tilt, zoom, split } = state;
      const dir = [
        -Math.sin(yaw) * Math.cos(tilt),
        -Math.sin(tilt),
        -Math.cos(yaw) * Math.cos(tilt),
      ];
      renderer.frame({
        eye: V.sub(
          center,
          V.mul(dir, radius * 2.85 * zoom * (split ? 1.5 : 1)),
        ),
        dir,
        world: [{ id: split ? "parts" : "mesh" }],
        fov: 45,
        near: radius * 0.015,
        far: radius * 14,
      });
    };
  }
  function paint() {
    views.forEach((v, i) => {
      v.root.dataset.chosen = String(i === state.selection);
      v.choose.textContent = i === state.selection ? "已选" : "选用";
      v.choose.setAttribute("aria-pressed", String(i === state.selection));
      v.draw();
    });
  }
  function update() {
    for (const v of views) setup(v);
    paint();
  }
  function updateEditor() {
    const model = pane() !== "@scene",
      look = chosen();
    $("selection").textContent =
      look.name + "  /  " + (model ? pane() : "场景") + "   ·   编辑";
    $("parts").replaceChildren();
    $("palette").replaceChildren();
    for (const id of ["split", "export", "return"]) $(id).hidden = !model;
    $("axis").style.display = model ? "flex" : "none";
    const colors = model
      ? new Set(makeForm(models, pane(), look).groups.map((g) => g.mat))
      : new Set(Object.keys(look.materials));
    for (const id of colors) {
      if (!Object.hasOwn(look.materials, id)) continue;
      const label = create("label", $("palette"), id),
        picker = create("input", label);
      picker.type = "color";
      const entry = look.materials[id];
      picker.value = entry.color || entry;
      picker.onchange = () => {
        remember();
        if (typeof entry === "string") look.materials[id] = picker.value;
        else entry.color = picker.value;
        setup(views[state.selection]);
        paint();
      };
    }
    if (model) {
      const label = create("label", $("parts"), "共享几何"),
        parts = models[current()];
      const select = create("select", label);
      const sliders = create("div", $("parts"));
      sliders.className = "row";
      parts.forEach((p, i) =>
        select.add(
          new Option(
            i + 1 + " · " + (p.name || p.ref || p.socket || p.shape || "box"),
            i,
          ),
        ),
      );
      function slidersFor() {
        const p = parts[select.value];
        sliders.replaceChildren();
        for (const [key, title] of [
          ["at", "位置"],
          [p.size ? "size" : "scale", "大小"],
          ["rot", "旋转"],
        ]) {
          for (let i = 0; i < 3; i++) {
            const l = create("label", sliders, title + "XYZ"[i]),
              n = create("input", l);
            const def = key === "at" || key === "rot" ? 0 : 1;
            const val = Array.isArray(p[key]) ? p[key][i] : (p[key] ?? def);
            n.type = "number";
            n.step = key === "rot" ? "1" : ".001";
            n.value = val;
            n.min = key === "rot" ? -360 : key === "at" ? -200 : 0.001;
            n.max = key === "rot" ? 360 : 200;
            n.style.width = "71px";
            n.onchange = () => {
              if (
                !n.value ||
                !Number.isFinite(Number(n.value)) ||
                n.validity.rangeOverflow ||
                n.validity.rangeUnderflow
              ) {
                n.value = Array.isArray(p[key]) ? p[key][i] : val;
                return;
              }
              remember();
              if (!Array.isArray(p[key])) p[key] = Array(3).fill(p[key] ?? def);
              p[key][i] = Number(n.value);
              update();
            };
          }
        }
      }
      select.onchange = slidersFor;
      slidersFor();
      create(
        "small",
        $("parts"),
        "几何修改会作用于引用此部件的方案。颜色仅修改已选方案。",
      );
    }
  }
  function reset() {
    Object.assign(state, { yaw: 0.7, tilt: 0.32, zoom: 0.84, split: false });
    $("split").textContent = "拆开部件";
    paint();
  }
  $("return").onclick = reset;
  $("split").onclick = () => {
    state.split = !state.split;
    $("split").textContent = state.split ? "合起部件" : "拆开部件";
    paint();
  };
  for (const [text, yaw, tilt] of [
    ["正面", 0, 0],
    ["侧面", 1.571, 0],
    ["背面", Math.PI, 0],
    ["俯视", 0, 1.568],
  ]) {
    create("button", $("axis"), text).onclick = () => {
      Object.assign(state, { yaw, tilt });
      paint();
    };
  }
  $("model").onchange = () => {
    state.split = false;
    update();
    reset();
    updateEditor();
  };
  $("save").onclick = () =>
    save(
      "direction-" + chosen().id + ".json",
      JSON.stringify({ ...recipe, selected: chosen().id }, null, 2),
      "application/json",
    );
  $("export").onclick = () =>
    save(
      pane() + "-" + chosen().id + ".glb",
      glb(makeForm(models, pane(), chosen()), pane()),
      "model/gltf-binary",
    );
  updateEditor();
  update();
}
