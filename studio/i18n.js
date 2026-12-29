// Standalone functions are embedded by the builders. They must have no module dependencies.
export function localizeStyle(card, lang = "en") {
  if (!card) return undefined;
  const { zh, ...base } = card;
  return lang === "zh" && zh ? { ...base, ...zh } : base;
}

export function styleMatches(card, query) {
  const terms = [
    card.id,
    card.label,
    card.zh?.label,
    card.medium,
    card.space,
    card.camera,
    card.character || "",
    card.zh?.character || "",
    ...card.tags,
    ...(card.zh?.tags || []),
  ];
  const text = terms.join(" ").toLowerCase();
  return query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((q) => text.includes(q));
}

export function browserLanguage() {
  const override = location.hash.slice(1);
  if (["zh", "en"].includes(override)) return override;
  try {
    const lang = localStorage.getItem("playx:ui");
    if (["zh", "en"].includes(lang)) return lang;
  } catch {}
  return /^zh(?:-|$)/i.test(navigator.language) ? "zh" : "en";
}

export function translateUI(lang, save = false) {
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  if (save) {
    try {
      localStorage.setItem("playx:ui", lang);
    } catch {}
    if (/^#(en|zh)$/.test(location.hash)) location.hash = lang;
  }
  // Only marked text nodes or attributes are UI. Never translate a creator's own fields.
  for (const el of document.querySelectorAll("[data-zh]")) {
    const attr = el.dataset.attr;
    const original = attr ? el.getAttribute(attr) : el.textContent;
    el.dataset.en ??= original;
    const text = el.dataset[lang];
    if (attr) el.setAttribute(attr, text);
    else el.textContent = text;
  }
  const toggle = document.getElementById("uiLang");
  toggle.textContent = lang === "zh" ? "English" : "中文";
  toggle.lang = lang === "zh" ? "en" : "zh-CN";
  toggle.setAttribute(
    "aria-label",
    lang === "zh" ? "Switch to English" : "切换到中文",
  );
}
