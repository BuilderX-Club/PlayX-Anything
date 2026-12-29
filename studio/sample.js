import { dispatchRuntime } from "../skills/playx-anything/scripts/dispatch.mjs";

// Render the same offline player in both editors. Keep the selected style
// separate from sample state until the creator explicitly picks it.
function previewStyle(card, lang, choose, showMap = false) {
  const dialog = document.createElement("dialog");
  dialog.id = "stylePreview";
  dialog.style.cssText =
    "border:0;border-radius:14px;padding:0;background:#131b24;color:white;width:min(1050px,96vw);max-width:96vw;max-height:96dvh;overflow:auto";
  const head = document.createElement("div"),
    title = document.createElement("strong"),
    action = document.createElement("button"),
    close = document.createElement("button"),
    host = document.createElement("div");
  head.style.cssText =
    "display:flex;align-items:center;gap:10px;padding:10px 14px;flex-wrap:wrap";
  title.style.cssText =
    "font:600 16px system-ui;margin-right:auto;letter-spacing:normal";
  action.textContent = lang === "zh" ? "选用当前风格" : "Use this direction";
  action.id = "chooseStyle";
  close.textContent = lang === "zh" ? "关闭" : "Close";
  close.id = "closeStyle";
  head.append(title, action, close);
  dialog.append(head, host);
  document.body.append(dialog);
  const sync = () => {
    const selected = dispatchData.cards.find(
      (item) => item.id === host.dataset.station,
    );
    title.textContent = lang === "zh" ? selected.cn : selected.en;
  };
  const watcher = new MutationObserver(sync);
  watcher.observe(host, {
    attributes: true,
    attributeFilter: ["data-station"],
  });
  const dispose = mountDispatch(
    host,
    dispatchData,
    card.sample.station - 1,
    lang,
  );
  if (showMap) host.shadowRoot.getElementById("list").click();
  sync();
  close.onclick = () => dialog.close();
  action.onclick = () => {
    choose(host.dataset.station);
    dialog.close();
  };
  dialog.addEventListener(
    "close",
    () => {
      watcher.disconnect();
      dispose();
      dialog.remove();
    },
    { once: true },
  );
  dialog.showModal();
}
export const sampleRuntime = () =>
  dispatchRuntime() + "\n" + previewStyle.toString() + "\n";
