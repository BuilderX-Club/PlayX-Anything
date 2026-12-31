import type { Route } from "./route";
import type { cloudLanguage } from "./messages";

type Language = ReturnType<typeof cloudLanguage>;
export function aimBand(level: 1 | 2) {
  return level === 1 ? { left: 54, width: 33 } : { left: 34, width: 16 };
}

const find = (id: string) => document.getElementById(id)!;
export function bindLanguage(ui: Language, route: () => Route) {
  return ui.bind(find("lang"), () => {
    document.title = ui.t("title") + " · PlayX";
    find("name").textContent = ui.t("title");
    find("dispatch").textContent = ui.t("dispatch");
    find("retry").textContent = ui.t("retry");
    find("controls").textContent = ui.t("controls");
    const sound = find("sound");
    sound.textContent = ui.t(
      sound.getAttribute("aria-pressed") === "true" ? "muted" : "sound",
    );
    show(route(), ui);
  });
}

export function show(r: Route, ui: Language) {
  const state = find("state");
  if (state.textContent !== r.status) state.textContent = r.status;
  const view = ui.lang + "-" + r.level + "-" + r.phase;
  if (state.dataset.phase === view && r.phase !== "charge") return;
  state.dataset.phase = view;
  const message = ui.t(
    r.phase === "ready"
      ? r.level === 1
        ? "ready1"
        : "ready2"
      : r.phase === "miss" ||
          r.phase === "next" ||
          r.phase === "done" ||
          r.phase === "charge"
        ? r.phase
        : "moving",
  );
  find("prompt").textContent = message;
  find("brief").textContent = message;
  const hold = find("hold");
  const label = ui.t(
    r.phase === "charge"
      ? "release"
      : r.phase === "done"
        ? "replay"
        : r.phase === "miss"
          ? "tryAgain"
          : r.phase === "next"
            ? "continue"
            : "hold",
  );
  if (hold.textContent !== label) hold.textContent = label;
  find("level").textContent = ui.t(r.level === 1 ? "level1" : "level2");
  find("power").style.width = 100 * r.power + "%";
  const aim = aimBand(r.level);
  find("aim").style.left = aim.left + "%";
  find("aim").style.width = aim.width + "%";
}
