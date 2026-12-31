// Draft an acceptance and promo plan by playing. It records only actions that change
// the game's own status text, replays them from a fresh start, then lists what a
// creator still has to decide. It never claims the game was won.
import fs from "node:fs";
import type { Page } from "playwright-core";
import { withBuild, type Plan, type Step } from "./verify.js";
import { translator } from "../src/locale.js";

const pace = 20,
  idle = 60,
  wanted = 6;
const back = /undo|reset|restart|again|撤销|重置|重来|重开|再来/i;
// These change the page, not the game.
const aside = /sound|mute|music|lang|share|声|音|静|语言|分享/i;
type Found = { step: Step; text: string; skipped: Step[] };
type Explored = {
  selector: string;
  first: string;
  title: string;
  lang: string;
  description: string;
  found: Found[];
  reset?: Step;
};

async function controls(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button,[role=button]")]
      .filter(
        (el) =>
          el.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
          }) && !(el as HTMLButtonElement).disabled,
      )
      .map((el) => ({
        id: el.id,
        label: [el.id, el.textContent, el.ariaLabel].join(" ").trim(),
        text: el.textContent!.trim().slice(0, 40),
      })),
  );
}
const tapOf = ({ id, text }: { id: string; text: string }): Step | undefined =>
  id
    ? { tap: "#" + id }
    : text
      ? { tap: `button:has-text(${JSON.stringify(text)})` }
      : undefined;

async function act(page: Page, step: Step) {
  const [op, v] = Object.entries(step)[0];
  if (op === "key") await page.keyboard.press(v);
  else if (op === "touch") await page.touchscreen.tap(v[0], v[1]);
  else await page.locator(v).tap({ timeout: 1500 });
}
export async function explore(
  page: Page,
  frames: (n: number) => Promise<void>,
): Promise<Explored> {
  const about = await page.evaluate(() => {
    const el = ["#state", "[role=status]", "[aria-live]", "output"].find((s) =>
      document.querySelector<HTMLElement>(s)?.innerText.trim(),
    );
    const c = document.querySelector("canvas")?.getBoundingClientRect();
    return {
      selector: el,
      title: document.title,
      lang: document.documentElement.lang,
      description:
        document.querySelector<HTMLMetaElement>('meta[name="description"]')
          ?.content ?? "",
      canvas: c && [c.left, c.top, c.width, c.height],
    };
  });
  const { selector, canvas } = about;
  if (!selector)
    throw Error(
      "Nothing observable. Write short status to #state / 没有可观察的状态，请把简短状态写入 #state",
    );
  const read = async () =>
    (await page.locator(selector).first().innerText()).trim();
  const first = await read();
  await frames(idle);
  if ((await read()) !== first)
    throw Error(
      `${selector} changes without input, so a draft would guess. Write this plan by hand / 状态会自行变化，请手写计划`,
    );
  const buttons = await controls(page);
  const grid = [0.5, 0.2, 0.8].flatMap((x) =>
    [0.5, 0.3, 0.7, 0.9, 0.1].map((y) => ({
      touch: canvas
        ? [
            Math.round(canvas[0] + canvas[2] * x),
            Math.round(canvas[1] + canvas[3] * y),
          ]
        : [0, 0],
    })),
  );
  const tries: Step[] = [
    ...buttons
      .filter((b) => !back.test(b.label) && !aside.test(b.label))
      .flatMap((b) => tapOf(b) ?? []),
    ...(canvas ? grid : []),
    ..."Space Enter ArrowRight ArrowLeft ArrowUp ArrowDown"
      .split(" ")
      .map((key) => ({ key })),
  ];
  const found: Found[] = [];
  let skipped: Step[] = [],
    text = first;
  for (let round = 0; round < 2 && found.length < wanted; round++)
    for (const step of tries) {
      if (found.length === wanted) break;
      try {
        await act(page, step);
      } catch {
        // The control went away. The next one may still be there.
        continue;
      }
      await frames(pace);
      const now = await read();
      if (now === text) skipped.push(step);
      else {
        found.push({ step, text: now, skipped });
        skipped = [];
        text = now;
      }
    }
  let reset: Step | undefined;
  const ways = [
    ...(await controls(page))
      .filter((b) => back.test(b.label))
      .flatMap((b) => tapOf(b) ?? []),
    { key: "r" },
  ];
  for (const step of found.length ? ways : []) {
    const start = await read();
    if (start === first) break;
    await act(page, step).catch(() => {});
    await frames(pace);
    if ((await read()) === first) {
      reset = step;
      break;
    }
  }
  return {
    selector,
    first,
    title: about.title,
    lang: about.lang,
    description: about.description,
    found,
    reset,
  };
}
// Careful repeats the whole visit, with the inputs and waits that seemed to do nothing.
export function compose(e: Explored, base: Partial<Plan>, careful = false) {
  const say = (text: string, extra = {}) => ({
    expect: { selector: e.selector, text: text.slice(0, 200), ...extra },
  });
  const shots = [0, Math.floor(e.found.length / 2), e.found.length - 1];
  const steps: Step[] = [say(e.first), ...(careful ? [{ tick: idle }] : [])];
  e.found.forEach(({ step, text, skipped }, i) => {
    if (careful) steps.push(...skipped.flatMap((s) => [s, { tick: pace }]));
    steps.push(step, { tick: pace }, say(text));
    if (shots.includes(i)) steps.push({ capture: "moment-" + (i + 1) });
  });
  if (e.reset)
    steps.push(e.reset, { tick: pace }, say(e.first, { proves: "reset" }));
  const lang = e.lang.startsWith("zh")
    ? "zh"
    : e.lang.startsWith("en")
      ? "en"
      : undefined;
  return {
    ...base,
    steps,
    promo: {
      ...(lang ? { lang } : {}),
      title: (e.title || "Untitled").slice(0, 80),
      ...(e.description ? { hook: e.description.slice(0, 160) } : {}),
      shots: [...new Set(shots)].map((i) => "moment-" + (i + 1)),
    },
  } as Plan;
}
export async function draftPlan(input: string, dest: string, lang = "en") {
  const t = translator(lang);
  if (!dest || fs.existsSync(dest))
    throw Error(t("Choose a new plan file", "请选择尚不存在的计划文件"));
  return withBuild(input, lang, async ({ visit }) => {
    const base = {
      size: [390, 844] as [number, number],
      mobile: true,
      fixedClock: true,
    };
    const seen = (await visit(
      { ...base, steps: [] },
      {
        explore: ({ page, frames }: { page: Page; frames: any }) =>
          explore(page, frames),
      },
    )) as unknown as Explored;
    if (!seen.found.length)
      throw Error(
        t(
          "No tap, button or common key changed the status. Write the first action by hand",
          "点按、按钮和常用按键都没有改变状态，请手写第一步操作",
        ),
      );
    let plan = compose(seen, base);
    try {
      await visit(plan);
    } catch {
      // An input without visible effect can still matter. Keep them all once.
      plan = compose(seen, base, true);
      await visit(plan);
    }
    fs.writeFileSync(dest, JSON.stringify(plan, null, 2) + "\n", {
      flag: "wx",
    });
    return {
      report: {
        status: "draft",
        file: dest,
        replayed: "passed",
        steps: plan.steps.length,
        actions: seen.found.map(({ step, text }) => ({
          do: step,
          then: text.slice(0, 80),
        })),
        reset: seen.reset ?? null,
        todo: [
          t(
            'Replay the intended outcome and mark its expect "proves":"success"',
            '回放预期结局，并在对应 expect 标 "proves":"success"',
          ),
          t(
            'Replay a different choice or a failure and mark it "proves":"contrast"',
            '回放另一种选择或失败，并标 "proves":"contrast"',
          ),
          ...(seen.reset
            ? []
            : [
                t(
                  'Undo or restart, then mark the restored state "proves":"reset"',
                  '撤销或重开后，在恢复的状态标 "proves":"reset"',
                ),
              ]),
          t(
            "Capture the best moment and set promo.hero" +
              (seen.description ? "" : ", hook") +
              " and controls",
            "截取精彩时刻，补 promo.hero" +
              (seen.description ? "" : "、hook") +
              " 和 controls",
          ),
        ],
      },
    };
  });
}
