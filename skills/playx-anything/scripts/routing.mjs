import { hint } from "./engine.mjs";
import { suggest } from "./phaser.mjs";
// A deterministic scope check for short follow-ups. Never grants authority or
// claims that a host invoked a skill. Ambiguous requests remain undecided.
const routes = {
  review: {
    allowed: ["inspect", "handoff", "compare", "report"],
    required: ["inspect", "report"],
    read: ["play", "iteration"],
  },
  ideas: {
    allowed: ["inspect", "propose"],
    required: ["propose"],
    read: ["explore"],
  },
  character: {
    allowed: [
      "inspect",
      "handoff",
      "model",
      "art",
      "build",
      "compare",
      "motion",
      "replay",
      "report",
    ],
    required: ["handoff", "compare", "motion", "replay"],
    read: ["blender", "motion", "visual-polish"],
  },
  continue: {
    allowed: [
      "inspect",
      "handoff",
      "rules",
      "art",
      "model",
      "build",
      "motion",
      "replay",
      "compare",
      "report",
    ],
    required: ["handoff", "replay"],
    read: ["session", "play", "iteration"],
  },
  create: {
    allowed: [
      "inspect",
      "propose",
      "rules",
      "art",
      "model",
      "build",
      "motion",
      "compare",
      "replay",
      "report",
      "release",
    ],
    required: ["rules", "build", "replay"],
    read: [], // Derived from the runtime only for a new game.
  },
  deliver: {
    allowed: ["inspect", "handoff", "replay", "release", "report"],
    required: ["replay", "release"],
    read: ["build"],
  },
  unknown: { allowed: [], required: [], read: [] },
};
export function route(text) {
  const q = text.toLowerCase();
  // Negated edits protect a facet. Never turn "how to improve" into edit consent.
  const facets = [
    ["rules", /玩法|规则|机制|gameplay|mechanics|rules/],
    ["levels", /关卡|难度|第[一二三四五六七八九十0-9]+关|level|difficulty/],
    ["art", /视觉|美术|画面|风格|\bart\b|visuals?/],
    ["character", /角色|模型|骨骼|character|model|rig\b/],
    ["motion", /手感|操作|动画|feel|controls?|animation/],
    ["device", /手机|触屏|移动端|横竖屏|mobile|touch|viewport/],
    ["audio", /音效|声音|音乐|audio|music/],
    ["camera", /镜头|机位|camera/],
    ["publish", /上线|上传|发布|publish|deploy|upload/],
  ];
  const clauses = q.split(/[。！？；，,;.!?\n]/);
  const targets = facets
    .filter(([, pattern]) => pattern.test(q))
    .map(([id]) => id);
  const protect = facets
    .filter(([, pattern]) =>
      clauses.some(
        (part) =>
          pattern.test(part) &&
          /别动|别改|不动|不改|不要|别上|不要动|不变|保留|保持|不发布|不上线|不上传|preserve|keep|unchanged|do not|don't/.test(
            part,
          ),
      ),
    )
    .map(([id]) => id);
  const rules = [
    [
      "review",
      /只审|仅评审|先别(做|动|改)|先不改|不要修改|不修改|评估一下|系统性?评审|评审一下|怎么优化|如何改进|检查.{0,10}(手机|移动端|触控|横竖屏)|how (?:can|would|should|to).{0,32}(improve|optimi[sz]e)|只(做|给|要)?(评审|分析|看看|审核)|先.{0,3}(评审|分析|审核)|review only|do not (edit|change anything)|no edits|不(要|用)(改代码|动代码|改游戏|实施)/,
    ],
    ["ideas", /只.{0,6}(创意|点子|思路)|ideas only|brainstorm/],
    [
      "character",
      /只(改|修|做|调整|优化).{0,9}(角色|模型|脚趾|前脚|动画|骨骼|肩胛)|\b(fix|edit|change|adjust) (only )?(the )?(character|rig|feet|toes|forefoot)|脚趾|肩胛|前脚/,
    ],
    [
      "deliver",
      /只.{0,5}(发布|交付|打包)|release only|package (this|the) game|离线交付/,
    ],
    [
      "continue",
      /难度.{0,4}(调|降|提)|调.{0,5}手感|第[一二三四五六七八九十0-9]+关.{0,8}(改|调|降|提)|继续|第二关|上次|修复|接着|旧项目|优化|改一下|resume|continue|existing game|existing project|原项目|已有项目|已有游戏|现有游戏|现有项目|level two/,
    ],
    [
      "create",
      /做.{0,15}游戏|变成.{0,8}游戏|create.{0,24}game|build.{0,24}game|turn .+ into a game/,
    ],
  ];
  // Detect an explicit edit alongside a reserved decision ("only the
  // character, gameplay for review") before considering a general review.
  const scope =
    /只(改|修|做).{0,3}(角色|模型)/.test(q) &&
    !/只评审|先别|不要修改|不要改|先不改|不修改|不改代码|先审核|只分析|不要实施|不改游戏|先评审一下/.test(
      q,
    ) &&
    !protect.includes("character")
      ? "character"
      : (rules.find(([, match]) => match.test(q))?.[0] ?? "unknown");
  const rule = routes[scope];
  const decision = scope === "create" ? hint(text) : null;
  const profile = decision?.status === "production" ? decision.choice : null;
  const guidance =
    profile === "phaser" ||
    (!decision &&
      scope !== "ideas" &&
      /phaser|\bworld3d\b|\bmatter\.js\b|arcade physics/i.test(q))
      ? suggest(text)
      : null;
  const read = decision
    ? profile
      ? [
          { phaser: "start", three: "three" }[profile] ?? "build",
          ...(guidance?.topics.length > 1 ? ["phaser"] : []),
        ]
      : ["engines"]
    : [...rule.read, ...(guidance ? ["phaser"] : [])];
  return {
    scope,
    advisory: true,
    targets,
    protect,
    publicationAuthorized: false,
    allowed: rule.allowed,
    required: rule.required,
    reviewOnly: scope === "review" || scope === "ideas",
    ...(decision
      ? {
          engine: {
            ...(profile
              ? {
                  start:
                    profile === "three"
                      ? "Three.js starter"
                      : "TypeScript starter",
                }
              : {}),
            choice: decision.choice,
            status: decision.status,
            next: decision.next,
            conflicts: decision.conflicts,
          },
        }
      : {}),
    ...(guidance
      ? {
          phaser: {
            version: guidance.version,
            topics: (decision
              ? guidance.topics.slice(1, 2)
              : guidance.topics
            ).map((t) => t.id),
            excluded: guidance.topics
              .filter((t) => t.profile === "excluded")
              .map((t) => t.id),
          },
        }
      : {}),
    references: read.map((name) => "references/" + name + ".md"),
  };
}
export function assessTrace({
  scope,
  events,
  protectedBefore = {},
  protectedAfter = {},
  invoked = null,
}) {
  if (
    !Object.hasOwn(routes, scope) ||
    scope === "unknown" ||
    !Array.isArray(events) ||
    events.some((e) => typeof e?.action !== "string") ||
    ![true, false, null].includes(invoked)
  )
    throw Error(
      "Expected scope, observed actions and optional host invocation",
    );
  const { allowed, required } = routes[scope],
    violations = [];
  for (const event of events)
    if (!allowed.includes(event.action))
      violations.push("out-of-scope:" + event.action);
  for (const action of required)
    if (
      !events.some(
        (e) =>
          e.action === action &&
          e.ok === true &&
          typeof e.evidence === "string" &&
          e.evidence.trim(),
      )
    )
      violations.push("unverified:" + action);
  for (const [id, value] of Object.entries(protectedBefore)) {
    if (!/^[a-f0-9]{64}$/.test(value) || protectedAfter[id] !== value)
      violations.push("protected-change:" + id);
  }
  if (scope === "character" && !Object.keys(protectedBefore).length)
    violations.push("unverified:protected-files");
  if (
    scope === "character" &&
    !events.some((e) => ["model", "art", "motion"].includes(e.action) && e.ok)
  )
    violations.push("unverified:character");
  const where = (name) =>
    events.findIndex((e) => e.action === name && e.ok === true);
  for (const [first, second] of [
    ["handoff", "model"],
    ["handoff", "art"],
    ["handoff", "rules"],
    ["rules", "build"],
    ["build", "replay"],
    ["replay", "release"],
  ]) {
    if (where(second) >= 0 && where(first) > where(second))
      violations.push("order:" + first + "-before-" + second);
  }
  return {
    scope,
    source: "supplied-trace",
    invocation:
      invoked === null ? "unobserved" : invoked ? "recorded" : "not-invoked",
    violations,
  };
}
