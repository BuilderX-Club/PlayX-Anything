// Serializable, versioned project data. Both the browser and CLI use the same implementation.
export function workspace(catalog, lang = "en") {
  const tr = (en, zh) => (lang === "zh" ? zh : en);
  // Control keys, ranges, event ordering and source bytes never vary by locale.
  const templates = catalog.map((card) => {
    const { zh } = card;
    if (lang !== "zh" || !zh) return card;
    return {
      ...card,
      ...zh,
      language: "zh",
      looks: card.looks.map(([id, name, ...rest]) => [
        id,
        zh.looks[id] || name,
        ...rest,
      ]),
      controls: card.controls.map(
        ([key, label, min, max, step, value, unit]) => {
          const [cn, suffix] = zh.controls[key] || [label, unit];
          return [key, cn, min, max, step, value, suffix];
        },
      ),
    };
  });
  const get = (id) => {
    const item = templates.find((v) => v.id === id);
    if (!item) throw Error(tr("Unknown template", "模板不存在"));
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
  const mediaCache = [new WeakMap(), new WeakMap()],
    entryCache = new WeakMap();
  function validateMedia(input, custom = false) {
    const cache = mediaCache[custom ? 1 : 0];
    if (input && typeof input === "object" && !Array.isArray(input)) {
      const hit = cache.get(input);
      if (hit) return hit;
    }
    const output = {};
    const check = (value) => {
      if (!value)
        throw Error(
          tr("Invalid animation or sound data", "动作或音效数据无效"),
        );
    };
    const numbers = (a, n) =>
      Array.isArray(a) &&
      a.length === n &&
      a.every((x) => Number.isFinite(x) && Math.abs(x) <= 100000);
    check(input && typeof input === "object" && !Array.isArray(input));
    for (const [event, item] of Object.entries(input)) {
      check(
        (custom
          ? /^[a-z][a-z0-9_-]{0,39}$/.test(event) &&
            !Object.hasOwn(Object.prototype, event)
          : ["action", "success", "miss"].includes(event)) && item,
      );
      const cachedEntry = entryCache.get(item);
      if (cachedEntry) {
        output[event] = cachedEntry;
        continue;
      }
      const { sound, volume, rig } = item,
        entry = {};
      if (sound !== undefined) {
        check(
          typeof sound === "string" &&
            sound.length > 0 &&
            sound.length <= 235200 &&
            /^[a-zA-Z0-9+/]+={0,2}$/.test(sound),
        );
        const pcm = atob(sound);
        check(
          pcm.length % 2 === 0 &&
            btoa(pcm) === sound &&
            Number.isInteger(volume) &&
            volume >= 0 &&
            volume <= 100,
        );
        Object.assign(entry, { sound, volume });
      }
      if (rig) {
        const { clip, duration, radius, frames, parts } = rig;
        check(
          typeof clip === "string" &&
            clip.length > 0 &&
            clip.length <= 100 &&
            Number.isFinite(duration) &&
            duration > 0 &&
            duration <= 4 &&
            Number.isInteger(radius) &&
            radius >= 1 &&
            radius <= 100000,
        );
        check(
          Array.isArray(frames) &&
            frames.length === Math.ceil(duration * 30) + 1,
        );
        const count = frames[0]?.length;
        check(
          count >= 1 &&
            count <= 64 &&
            frames.every(
              (row) =>
                Array.isArray(row) &&
                row.length === count &&
                row.every((m) => numbers(m, 6)),
            ),
        );
        check(Array.isArray(parts) && parts.length > 0 && parts.length <= 128);
        for (const part of parts) {
          check(Array.isArray(part) && part.length === 3);
          const [i, color, xy] = part;
          check(
            Number.isInteger(i) &&
              i >= 0 &&
              i < count &&
              typeof color === "string" &&
              /^#[0-9a-f]{6}$/i.test(color) &&
              xy?.length >= 6 &&
              xy.length <= 128 &&
              xy.length % 2 === 0 &&
              numbers(xy, xy.length),
          );
        }
        entry.rig = { clip, duration, radius, frames, parts };
        if (rig.meshFrames !== undefined) {
          const rows = rig.meshFrames;
          check(Array.isArray(rows) && rows.length === frames.length);
          for (const row of rows) {
            check(Array.isArray(row) && row.length <= 256);
            for (const t of row)
              check(
                Array.isArray(t) &&
                  t.length === 2 &&
                  typeof t[0] === "string" &&
                  /^#[0-9a-f]{8}$/i.test(t[0]) &&
                  numbers(t[1], 6),
              );
          }
          entry.rig.meshFrames = rows;
        }
      }
      check(entry.sound || entry.rig);
      entryCache.set(entry, entry);
      output[event] = entry;
    }
    check(JSON.stringify(output).length <= 1200000);
    cache.set(output, output);
    return output;
  }
  function validate(raw) {
    if (raw?.format !== "playx/1")
      throw Error(tr("Choose a PlayX project file", "需要 PlayX 项目文件"));
    const t = get(raw.template),
      p = create(t.id);
    if (raw.revision !== t.version)
      throw Error(tr("Template version mismatch", "模板版本不匹配"));
    if (
      typeof raw.title !== "string" ||
      !raw.title.trim() ||
      raw.title.length > 64
    )
      throw Error(
        tr(
          "Enter a project title of up to 64 characters",
          "请填写作品名称，限 64 个字符",
        ),
      );
    if (!t.looks.some(([k]) => k === raw.look))
      throw Error(tr("Unknown look", "未知美术方案"));
    if (!["en", "zh"].includes(raw.settings?.lang))
      throw Error(tr("Unknown game language", "未知语言"));
    if (typeof raw.brief !== "string" || raw.brief.length > 2000)
      throw Error(
        tr(
          "The brief can contain up to 2,000 characters",
          "创意说明限 2000 个字符",
        ),
      );
    if (Object.keys(raw.settings).some((k) => !Object.hasOwn(p.settings, k)))
      throw Error(tr("Unsupported setting", "不支持的参数"));
    for (const [key, label, min, max, step] of t.controls) {
      const v = raw.settings[key];
      if (!Number.isInteger(v) || v < min || v > max || (v - min) % step !== 0)
        throw Error(label + tr(" is out of range", " 参数超出范围"));
      p.settings[key] = v;
    }
    p.settings.lang = raw.settings.lang;
    p.title = raw.title.trim();
    p.look = raw.look;
    p.brief = raw.brief;
    if (raw.artDirection !== undefined) {
      if (
        typeof raw.artDirection !== "string" ||
        !/^[a-z0-9-]{1,48}$/.test(raw.artDirection)
      )
        throw Error(tr("Invalid art direction", "无效的风格参考"));
      p.artDirection = raw.artDirection;
    }
    if (raw.selectedEvent !== undefined) {
      if (!t.events[["action", "success", "miss"].indexOf(raw.selectedEvent)])
        throw Error(tr("Invalid selected event", "无效的事件"));
      p.selectedEvent = raw.selectedEvent;
    }
    if (raw.media !== undefined) {
      p.media = validateMedia(raw.media);
      for (const event of Object.keys(p.media))
        if (!t.events[["action", "success", "miss"].indexOf(event)])
          throw Error(
            tr(
              "This template does not support that event",
              "当前模板没有这个事件",
            ),
          );
    }
    return p;
  }
  function render(raw, source) {
    const { title, look, settings, media } = validate(raw);
    const marker = "/*PLAYX_DRAFT_V1*/{}";
    if (source.split(marker).length !== 2)
      throw Error(tr("Invalid template slot", "无效的模板插槽"));
    return source.replace(marker, () =>
      JSON.stringify({ title, look, settings, media }).replaceAll(
        "<",
        "\\u003c",
      ),
    );
  }
  return { create, validate, validateMedia, get, render };
}
