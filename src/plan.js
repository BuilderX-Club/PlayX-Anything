import { z } from "zod";
import {
  pictures,
  played,
} from "../skills/playx-anything/scripts/evidence.mjs";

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
  "walk",
  ...gestureOps,
];

// The page size of a plan that names none.
export const usual = /** @type {[number, number]} */ ([896, 540]);
// A failed check that also says what was expected and what was there.
export const differs = (expected, actual, message) =>
  Object.assign(Error(message), { expected, actual });

export const frameName = z.string().regex(/^[a-z0-9_-]{1,36}$/i);
const mark = z.string().trim().min(1).max(40);
// Steps for a place to walk through. src/scene.ts performs them.
export const sceneOps = {
  view: z.strictObject({
    name: frameName,
    shows: z.array(mark).min(1).max(8),
    least: z.number().positive().max(1).optional(),
  }),
  walk: z.strictObject({
    to: mark,
    within: z.number().min(0.1).max(50).optional(),
  }),
  film: z
    .strictObject({
      name: frameName,
      ticks: z.number().int().min(12).max(900),
      shots: z.number().int().min(2).max(8).optional(),
    })
    .refine((f) => f.ticks % (f.shots ?? 5) === 0, "ticks divides by shots"),
};
export function validateScene(steps, fixedClock) {
  const names = new Set(),
    place = steps.some((s) => s?.view || s?.film);
  for (const s of steps) {
    const [op] = Object.keys(s ?? {});
    if (Object.hasOwn(sceneOps, op)) {
      const read = sceneOps[op].safeParse(s[op]);
      if (!read.success) {
        const [issue] = read.error.issues;
        throw Error(`${[op, ...issue.path].join(".")}: ${issue.message}`);
      }
      if (op !== "view" && !fixedClock)
        throw Error(op + ' requires "fixedClock":true');
    }
    // Two pictures with one name would hide the first.
    if (!place) continue;
    for (const name of pictures(s)) {
      if (names.has(name)) throw Error("Two pictures are called " + name);
      names.add(name);
    }
  }
}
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
      tick += played(step);
      if (
        pictures(step).at(-1) === data.data.moments[order] &&
        order < data.data.moments.length
      ) {
        if (tick - previous < 3) return false;
        previous = tick;
        order++;
      }
    }
    if (
      order !== data.data.moments.length ||
      new Set(data.data.moments).size !== order ||
      data.data.moments.some(
        (n) => plan.steps.filter((s) => pictures(s).at(-1) === n).length !== 1,
      )
    )
      return false;
  }
  const names = new Set(shots);
  if (names.size !== shots.length || (hero && shots.length && !names.has(hero)))
    return false;
  if (hero) names.add(hero);
  return [...names].every(
    (name) => plan.steps.filter((s) => pictures(s).includes(name)).length === 1,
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
      ["tap", "touch", "swipe", "trail", "drag", "click", "walk"].includes(op)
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

// The one finger of a replay. It lifts when no place is given.
export const touch = (
  client,
  type,
  x = /** @type {number|undefined} */ (undefined),
  y = /** @type {number|undefined} */ (undefined),
) =>
  client.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: x === undefined ? [] : [{ x, y, id: 1 }],
  });
export async function gesture(page, client, op, target) {
  const type = {
    touchDown: "touchStart",
    touchMove: "touchMove",
    touchUp: "touchEnd",
    touchCancel: "touchCancel",
  }[op];
  if (target === true) return touch(client, type);
  if (typeof target === "string") {
    const el = page.locator(target);
    await el.waitFor({ state: "visible" });
    const box = await el.boundingBox();
    if (!box) throw Error("Touch target is not visible: " + target);
    target = [box.x + box.width / 2, box.y + box.height / 2];
  }
  await touch(client, type, ...target);
}
// Through all points in turn, six moves for each stretch.
export async function stroke(client, [from, ...rest]) {
  await touch(client, "touchStart", ...from);
  for (const to of rest) {
    for (let i = 1; i <= 6; i++)
      await touch(
        client,
        "touchMove",
        ...from.map((n, k) => n + ((to[k] - n) * i) / 6),
      );
    from = to;
  }
  await touch(client, "touchEnd");
}
