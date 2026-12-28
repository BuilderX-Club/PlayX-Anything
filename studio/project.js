// Serializable, versioned project data. Both the browser and CLI use the same implementation.
export function workspace(catalog) {
  const get = (id) => {
    const item = catalog.find((v) => v.id === id);
    if (!item) throw Error("模板不存在 · Unknown template");
    return item;
  };
  function create(id) {
    const t = get(id);
    return {
      format: "playx/1",
      template: id,
      revision: t.version,
      title: t.name,
      look: t.looks[0][0],
      settings: {
        lang: t.language,
        ...Object.fromEntries(t.controls.map(([k, , , , , v]) => [k, v])),
      },
      brief: "",
    };
  }
  function validate(raw) {
    if (raw?.format !== "playx/1")
      throw Error("需要 PlayX 项目文件 · Unsupported format");
    const t = get(raw.template),
      p = create(t.id);
    if (raw.revision !== t.version)
      throw Error("模板版本不匹配 · Template version mismatch");
    if (
      typeof raw.title !== "string" ||
      !raw.title.trim() ||
      raw.title.length > 64
    )
      throw Error("请填写作品名称，限 64 个字符");
    if (!t.looks.some(([k]) => k === raw.look)) throw Error("未知美术方案");
    if (!["en", "zh"].includes(raw.settings?.lang)) throw Error("未知语言");
    if (typeof raw.brief !== "string" || raw.brief.length > 2000)
      throw Error("创意说明限 2000 个字符");
    if (Object.keys(raw.settings).some((k) => !Object.hasOwn(p.settings, k)))
      throw Error("不支持的参数");
    for (const [key, label, min, max, step] of t.controls) {
      const v = raw.settings[key];
      if (!Number.isInteger(v) || v < min || v > max || (v - min) % step !== 0)
        throw Error(label + " 参数超出范围");
      p.settings[key] = v;
    }
    p.settings.lang = raw.settings.lang;
    p.title = raw.title.trim();
    p.look = raw.look;
    p.brief = raw.brief;
    return p;
  }
  function render(raw, source) {
    const { title, look, settings } = validate(raw);
    const marker = "/*PLAYX_DRAFT_V1*/{}";
    if (source.split(marker).length !== 2) throw Error("Invalid template slot");
    return source.replace(marker, () =>
      JSON.stringify({ title, look, settings }).replaceAll("<", "\\u003c"),
    );
  }
  return { create, validate, get, render };
}
