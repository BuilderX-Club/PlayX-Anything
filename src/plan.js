import { z } from "zod";

export const gestureOps = ["touchDown", "touchMove", "touchUp", "touchCancel"];
export const inputOps = [
  "click",
  "tap",
  "key",
  "down",
  "up",
  "drag",
  "touch",
  "swipe",
  "trail",
  ...gestureOps,
];

const frameName = z.string().regex(/^[a-z0-9_-]{1,36}$/i);
const copy = z
  .string()
  .max(200)
  .refine((s) => s.trim().length > 0)
  .optional();
const translatedCopy = z.strictObject({
  title: copy.unwrap(),
  hook: copy.unwrap(),
  controls: copy.unwrap(),
});
export const promoSchema = z.strictObject({
  lang: z.enum(["zh", "en"]).optional(),
  title: copy,
  hook: copy,
  controls: copy,
  shots: z.array(frameName).min(1).max(6).optional(),
  hero: frameName.optional(),
  theme: z
    .strictObject({
      accent: z.string().regex(/^#[a-f0-9]{6}$/i),
      ink: z.string().regex(/^#[a-f0-9]{6}$/i),
      artwork: z.boolean(),
    })
    .optional(),
  moments: z.array(frameName).min(1).max(4).optional(),
  trailer: z.boolean().optional(),
  translations: z
    .strictObject({
      en: translatedCopy.optional(),
      zh: translatedCopy.optional(),
    })
    .optional(),
});

export function validatePromo(plan) {
  const data = promoSchema.safeParse(plan.promo);
  if (!data.success) return false;
  const {
    shots = [],
    hero,
    translations,
    lang,
    title,
    hook,
    controls,
  } = data.data;
  if (translations) {
    if (
      !lang ||
      !title ||
      !hook ||
      !controls ||
      Object.hasOwn(translations, lang)
    )
      return false;
    const other = translations[lang === "zh" ? "en" : "zh"];
    if (!other) return false;
    const variables = (value) =>
      (value.match(/\{[a-zA-Z][a-zA-Z_0-9]*\}/g) ?? []).sort().join();
    for (const [k, v] of Object.entries({ title, hook, controls }))
      if (variables(v) !== variables(other[k])) return false;
  }
  if (data.data.moments) {
    if (!plan.fixedClock) return false;
    let previous = 0,
      tick = 0,
      order = 0;
    for (const step of plan.steps) {
      if (step.tick) tick += step.tick;
      if (step.capture === data.data.moments[order] && step.capture) {
        if (tick - previous < 3) return false;
        previous = tick;
        order++;
      }
    }
    if (
      order !== data.data.moments.length ||
      new Set(data.data.moments).size !== order ||
      data.data.moments.some(
        (n) => plan.steps.filter((s) => s.capture === n).length !== 1,
      )
    )
      return false;
  }
  const names = new Set(shots);
  if (names.size !== shots.length || (hero && shots.length && !names.has(hero)))
    return false;
  if (hero) names.add(hero);
  return [...names].every(
    (name) => plan.steps.filter((s) => s?.capture === name).length === 1,
  );
}

// A translation is a complete authored copy for the *same* route and capture IDs.
// Locale overrides never affect the playable archive or mutate the saved plan.
export function selectPromoLanguage(plan, requested) {
  if (!requested) return plan;
  const match = /^(zh|en)(?:[-_][a-z0-9]{2,8})*$/i.exec(requested);
  if (!match)
    throw Error(
      "PLAYX_PLAYER_LANG supports zh or en / 玩家语言仅支持 zh 或 en",
    );
  const next = match[1].toLowerCase();
  const meta = plan.promo;
  if (meta?.lang === next) return plan;
  if (!meta?.translations?.[next])
    throw Error(
      "Missing approved promo copy / 未提供对应语言宣发文案: " + next,
    );
  const { lang, title, hook, controls } = meta;
  return {
    ...plan,
    promo: {
      ...meta,
      ...meta.translations[next],
      lang: next,
      translations: { [lang]: { title, hook, controls } },
    },
  };
}

// One finger stays down across clock ticks. A cancelled gesture never sends an up.
export function validateGestures(steps, mobile) {
  let active = false;
  for (const s of steps) {
    const op = Object.keys(s ?? {})[0];
    if (
      active &&
      ["tap", "touch", "swipe", "trail", "drag", "click"].includes(op)
    )
      throw Error("Finish touch before starting another pointer action");
    if (!gestureOps.includes(op)) continue;
    if (mobile !== true || (op === "touchDown") === active)
      throw Error("Unpaired touch gesture or missing mobile:true");
    const target = s[op];
    active = op === "touchDown" || op === "touchMove";
    if (
      active
        ? !(
            (typeof target === "string" && target.trim()) ||
            (Array.isArray(target) &&
              target.length === 2 &&
              target.every(Number.isFinite))
          )
        : target !== true
    )
      throw Error(
        "Touch needs a selector or [x,y], then touchUp:true or touchCancel:true",
      );
  }
  if (active) throw Error("Unclosed touch gesture");
}

export async function gesture(page, client, op, target) {
  const type = {
    touchDown: "touchStart",
    touchMove: "touchMove",
    touchUp: "touchEnd",
    touchCancel: "touchCancel",
  }[op];
  const touchPoints = [];
  if (target !== true) {
    if (typeof target === "string") {
      const el = page.locator(target);
      await el.waitFor({ state: "visible" });
      const box = await el.boundingBox();
      if (!box) throw Error("Touch target is not visible: " + target);
      target = [box.x + box.width / 2, box.y + box.height / 2];
    }
    touchPoints.push({ x: target[0], y: target[1], id: 1 });
  }
  await client.send("Input.dispatchTouchEvent", { type, touchPoints });
}
