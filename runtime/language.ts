// Embedded with the player. No network, locale files, host settings or engine dependencies.
export type PlayerLanguage = "zh" | "en";
type Messages = Record<string, string>;
export function playerLanguage(
  value: string | null | undefined,
): PlayerLanguage | undefined {
  const base = value?.trim().split(/[-_]/)[0].toLowerCase();
  return base === "zh" || base === "en" ? base : undefined;
}

export function chooseLanguage(
  explicit: string | null,
  saved: string | null,
  browser: readonly string[],
  fallback: PlayerLanguage = "zh",
): PlayerLanguage {
  return (
    playerLanguage(explicit) ??
    playerLanguage(saved) ??
    browser.map(playerLanguage).find(Boolean) ??
    fallback
  );
}

const token = /\{([a-zA-Z][a-zA-Z0-9_]*)\}/g;
function placeholders(value: string) {
  return [...value.matchAll(token)]
    .map((match) => match[1])
    .sort()
    .join(":");
}
export function validateTranslations(copies: Record<PlayerLanguage, Messages>) {
  const bases = Object.keys(copies.zh);
  if (!bases.length || Object.keys(copies.en).length !== bases.length)
    throw Error("Language packs must contain the same keys");
  for (const key of bases) {
    const base = copies.zh[key],
      translation = copies.en[key];
    if (
      !Object.prototype.hasOwnProperty.call(copies.en, key) ||
      typeof base !== "string" ||
      !base.trim() ||
      typeof translation !== "string" ||
      !translation.trim()
    )
      throw Error("Missing translation: " + key);
    if (placeholders(base) !== placeholders(translation))
      throw Error("Mismatched placeholders: " + key);
  }
}

export function createLanguage<Key extends string>(
  gameId: string,
  copies: Record<PlayerLanguage, Record<Key, string>>,
  fallback: PlayerLanguage = "zh",
) {
  validateTranslations(copies);
  const storageKey = "playx:language:" + gameId;
  let saved = null;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    /* local file restrictions */
  }
  const params = new URLSearchParams(window.location.search);
  const fragment = window.location.hash.slice(1);
  let lang = chooseLanguage(
    playerLanguage(params.get("lang")) ?? playerLanguage(fragment) ?? null,
    saved,
    navigator.languages?.length ? navigator.languages : [navigator.language],
    fallback,
  );
  const views = new Set<() => void>();
  const sync = () => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  };
  sync();
  function set(next: PlayerLanguage) {
    if (next !== "en" && next !== "zh")
      throw Error("Unsupported player language");
    lang = next;
    sync();
    try {
      localStorage.setItem(storageKey, lang);
    } catch {
      /* switching still works in memory */
    }
    for (const redraw of views) redraw();
  }
  return {
    get lang() {
      return lang;
    },
    set,
    t(key: Key, values: Record<string, string | number> = {}): string {
      return copies[lang][key].replace(token, (_text: string, name: string) => {
        if (!Object.prototype.hasOwnProperty.call(values, name))
          throw Error("Missing message parameter: " + name);
        return String(values[name]);
      });
    },
    bind(button: HTMLElement, render: () => void) {
      const toggle = (event: MouseEvent) => {
        set(lang === "zh" ? "en" : "zh");
        if (event.detail > 0) button.blur();
      };
      const refresh = () => {
        button.textContent = lang === "zh" ? "EN" : "中文";
        button.lang = lang === "zh" ? "en" : "zh-CN";
        button.setAttribute(
          "aria-label",
          lang === "zh" ? "Switch to English" : "切换到中文",
        );
        render();
      };
      button.addEventListener("click", toggle);
      views.add(refresh);
      refresh();
      return () => {
        button.removeEventListener("click", toggle);
        views.delete(refresh);
      };
    },
  };
}
