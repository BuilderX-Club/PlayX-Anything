// Facts are supplied by the Agent after inspecting the entry and brief. No project mutation.
const stable = ["phaser", "canvas", "three"];
const trials = ["pixi", "eva", "melonjs", "other"];
const known = [...stable, ...trials];
const flags = [
  "needsPixi",
  "rotatedBodies",
  "requiresGPU",
  "canvasFallback",
  "hybrid",
  "delegated",
];
const allowed = new Set(["existing", "requested", "scene", ...flags]);
export function decide(facts) {
  if (
    !facts ||
    typeof facts !== "object" ||
    Array.isArray(facts) ||
    Object.keys(facts).some((k) => !allowed.has(k)) ||
    flags.some((k) => k in facts && typeof facts[k] !== "boolean") ||
    ["existing", "requested"].some(
      (k) => k in facts && !known.includes(facts[k]),
    ) ||
    !["2d", "toy", "spatial", "unknown"].includes(facts.scene ?? "unknown")
  )
    throw Error("Invalid engine facts. See references/engines.md");
  const {
    existing,
    requested,
    scene,
    needsPixi,
    rotatedBodies,
    requiresGPU,
    canvasFallback,
    hybrid,
    delegated,
  } = facts;
  const fallback =
    scene === "spatial"
      ? "three"
      : scene === "toy"
        ? "canvas"
        : scene === "2d"
          ? "phaser"
          : null;
  const choice = existing ?? requested ?? (needsPixi ? "pixi" : fallback);
  const conflicts = [];
  if (existing && requested && existing !== requested)
    conflicts.push("migration");
  if (scene === "spatial" && choice !== "three")
    conflicts.push("spatial-capability");
  if (needsPixi && choice !== "pixi" && choice !== "eva")
    conflicts.push("pixi-dependency");
  if (rotatedBodies && choice === "phaser")
    conflicts.push("arcade-has-no-rotated-boxes");
  if (choice === "three" && canvasFallback) conflicts.push("spatial-fallback");
  if (requiresGPU && (canvasFallback || choice === "canvas"))
    conflicts.push("graphics-fallback");
  if (rotatedBodies && choice === "canvas") conflicts.push("stage-physics");
  if (hybrid) conflicts.push("two-renderers");
  const status = conflicts.length
    ? "tradeoff"
    : !choice
      ? "inspect"
      : existing
        ? "preserve"
        : trials.includes(choice)
          ? "experiment"
          : "production";
  return {
    advisory: true,
    choice,
    status,
    conflicts,
    reason: existing
      ? "existing-entry"
      : requested
        ? "creator-choice"
        : needsPixi
          ? "required-library"
          : fallback
            ? "scene-default"
            : "missing-facts",
    next:
      status === "tradeoff"
        ? delegated
          ? "check-baseline-first"
          : "explain-player-impact-and-confirm"
        : status === "inspect"
          ? "resolve-scene"
          : status === "experiment"
            ? "prove-offline-slice"
            : existing
              ? "handoff"
              : "use-existing-profile",
    publicationAuthorized: false,
  };
}

// Advisory only. Never infer a migration or a third-party dependency from a topic.
export function hint(text) {
  const q = text.toLowerCase();
  const inspect = () => decide({});
  if (
    /existing project|my existing|原项目|已有项目|已有游戏|现有游戏|现有项目/.test(
      q,
    )
  )
    return inspect();
  const mentions = [
    ["phaser", /phaser/],
    ["three", /three\.?js/],
    ["canvas", /\bcanvas\b/],
    ["pixi", /\bpixi(?:\.?js)?\b/],
    ["eva", /eva\.?js|\beva\b/],
    ["melonjs", /melon\.?js/],
    ["other", /\b(?:godot|unity|cocos|playcanvas)\b/],
  ].filter(([, pattern]) => pattern.test(q));
  if (
    mentions.length > 1 ||
    (mentions.length &&
      /不用|不要|无需|不要用|不想|不需要|不使用|参考|类似|风格|without|avoid|instead|like |not |no /.test(
        q,
      ))
  )
    return inspect();
  const flat =
    /2d|二维|横版|贴图|绘制的透视|预渲染|手绘透视|伪3d|painted perspective|pre-rendered/.test(
      q,
    );
  const depth =
    /三维|3d|立体模型|空间相机|空间镜头|模型漫游|第一人称|能走进去|可以走进去|spatial camera|first-person|first person (?:view|camera|game|walk)|walkable place/.test(
      q,
    );
  if ((flat && depth) || /2\.5d|不用3d|不要三维|no 3d/.test(q))
    return inspect();
  const toy =
    /单手势玩具|单手势互动|one.gesture toy/.test(q) &&
    !/碰撞|物理|镜头|关卡|场景|physics|camera|levels?|scenes?/.test(q);
  const scene = depth ? "spatial" : toy ? "toy" : "2d";
  const requested = mentions[0]?.[0];
  if (/webgpu|world3d|matter\.?js|双渲染|two renderers/.test(q))
    return inspect();
  if (
    requested === "canvas" &&
    !toy &&
    !/只用|仅用|使用|用\s*canvas|canvas only|use canvas/.test(q)
  )
    return inspect();
  return decide({
    scene,
    ...(requested ? { requested } : {}),
    canvasFallback: /(?:无|没有|不用)\s*webgl|without webgl/.test(q),
    rotatedBodies: /旋转刚体|rotating rigid bod/.test(q),
    requiresGPU: /webgpu.only|必须.*webgpu/.test(q),
  });
}
