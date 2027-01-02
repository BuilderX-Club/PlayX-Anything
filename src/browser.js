// The browser for checks and releases. Chrome first, then Edge, which comes with Windows,
// then a Chromium from Playwright. PLAYX_BROWSER names one of them or a program file.
import { createRequire } from "node:module";
import { translator } from "./locale.js";

const brands = { chrome: "Chrome", msedge: "Edge" };
export function choices(wish = process.env.PLAYX_BROWSER) {
  if (wish && !Object.hasOwn(brands, wish) && wish !== "chromium")
    return [{ name: wish, executablePath: wish }];
  return [...Object.keys(brands), "chromium"]
    .filter((id) => !wish || id === wish)
    .map((id) =>
      id in brands ? { name: brands[id], channel: id } : { name: "Chromium" },
    );
}
export async function openBrowser(options = {}, lang = "en") {
  const { chromium } = await import("playwright-core");
  for (const { name, ...where } of choices()) {
    try {
      const browser = await chromium.launch({
        headless: true,
        ...options,
        ...where,
      });
      return Object.assign(browser, { brand: name });
    } catch (error) {
      // Only a missing program leads to the next one. Other faults need to be seen.
      if (!/is not found at|executable doesn't exist/i.test(error.message))
        throw error;
    }
  }
  const { version } = createRequire(import.meta.url)(
    "playwright-core/package.json",
  );
  const get = `npx playwright-core@${version} install --only-shell chromium`;
  throw Error(
    translator(lang)(
      `No browser for the check. Install Google Chrome or Microsoft Edge, or run: ${get}. PLAYX_BROWSER=<program file> uses another Chromium browser. The game itself also plays in Safari and Firefox.`,
      `没有可用来检查的浏览器。请安装 Google Chrome 或 Microsoft Edge，或运行：${get}。也可以用 PLAYX_BROWSER=<程序路径> 指定其他 Chromium 浏览器。做好的游戏在 Safari 和 Firefox 里也能玩。`,
    ),
  );
}
