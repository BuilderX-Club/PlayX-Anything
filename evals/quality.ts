import { sandbox, life, loops } from "./policies";
export { travelRoute } from "./policies";
import { journeyTest } from "./journey";
// Deterministic evidence only. Use the shipped rules, never an imitation of their outcomes.
import { Route } from "../examples/cloud-post/route";
import { aimBand } from "../examples/cloud-post/ui";
import {
  Pond,
  levels,
  count,
  solvableFork,
  type Position,
} from "../examples/pond-lights/rules";

export { Pond };
type Level = 1 | 2;
export function flight(level: Level, hold: number) {
  if (!Number.isInteger(hold) || hold < 0 || hold > 180)
    throw Error("Invalid hold");
  const r = new Route(level);
  r.press();
  for (let i = 0; i < hold; i++) r.step();
  const power = r.power;
  r.release();
  let elapsed = 0;
  while (!["next", "miss", "done"].includes(r.phase) && elapsed < 180) {
    r.step();
    elapsed++;
  }
  const phase = r.phase;
  const won = phase === (level === 1 ? "next" : "done");
  const stable = r.status;
  for (let i = 0; i < 90; i++) r.step();
  return {
    hold,
    power,
    phase,
    won,
    stamp: r.stamps,
    elapsed,
    stable: r.status === stable,
    afterPress: r.press(),
  };
}

export function chargeTest(level: Level) {
  const idle = new Route(level);
  for (let i = 0; i < 300; i++) idle.step();
  const idleStable = idle.phase === "ready" && idle.stamps === 0;
  idle.press();
  for (let i = 0; i < 43; i++) idle.step();
  idle.cancel();
  idle.release();
  idle.step();
  const cancelStable =
    idle.phase === "ready" && idle.power === 0 && idle.stamps === 0;
  const sweep = Array.from({ length: 61 }, (_, i) => flight(level, i));
  const winTicks = sweep.filter((x) => x.won).map((x) => x.hold);
  const band = aimBand(level);
  const guided = sweep.filter(
    (x) =>
      x.power * 100 >= band.left - 1e-8 &&
      x.power * 100 <= band.left + band.width + 1e-8,
  );
  return {
    level,
    idleStable,
    cancelStable,
    winTicks,
    band,
    guidedTicks: guided.map((x) => x.hold),
    misleading: guided.filter((x) => !x.won).map((x) => x.hold),
    unmarkedSuccesses: winTicks.filter(
      (i) => !guided.some((x) => x.hold === i),
    ),
    invalid: sweep.filter(
      (x) =>
        !(x.won || x.phase === "miss") ||
        !x.stable ||
        x.stamp !== Number(x.won) ||
        x.afterPress !== (x.won ? 3 - level : level),
    ),
    examples: [
      ...new Set([
        0,
        8,
        25,
        43,
        60,
        120,
        ...winTicks
          .flatMap((t) => [t - 1, t + 1])
          .filter((t) => t >= 0 && t <= 60 && !winTicks.includes(t)),
      ]),
    ].map((t) => flight(level, t)),
  };
}

// Enumerate complete decisions, not individual hops. Do not use the hint solver
// to classify wins; check its advice against the completed search.
export function pondTest(index: number) {
  const b = new Pond(index);
  let nodes = 0,
    badHints = 0,
    forced = 0;
  const terminals: number[][] = [],
    solutions: number[][] = [];
  const viable = new Set<string>();
  function visit(p: Position, choices: number[]): boolean {
    if (++nodes > 100000 || choices.length > 16)
      throw Error("Unexpected pond graph size");
    const before = JSON.stringify(p);
    const moves = b.choices(p);
    const won = b.status(p) === "won";
    if (!moves.length) {
      (won ? solutions : terminals).push(choices);
      if (won && count(p.lights) !== b.target) throw Error("Premature lotus");
    }
    const winners = moves.filter((i) => {
      const steps = b.move(p, i);
      if (!steps?.length) throw Error("Advertised move rejected");
      if (steps.length > 1) forced++;
      const next = steps[steps.length - 1];
      if (next.sunk === p.sunk) throw Error("Departed pad was not consumed");
      return visit(next, [...choices, i]);
    });
    const canFinish = won || winners.length > 0;
    if (canFinish) viable.add(choices.join(","));
    const hint = b.solve(p);
    if (
      canFinish
        ? won
          ? hint?.length !== 0
          : !hint || !winners.includes(hint[0])
        : hint !== null
    )
      badHints++;
    if (before !== JSON.stringify(p))
      throw Error("Choice or hint modified state");
    return canFinish;
  }
  visit(b.start, []);
  const losses = terminals
    .map((path) => {
      const lostAt =
        path.findIndex((_, j) => !viable.has(path.slice(0, j + 1).join(","))) +
        1;
      let p = b.start;
      const history = path.map((id) => {
        const previous = p;
        p = b.move(p, id)!.slice(-1)[0];
        return previous;
      });
      const fork = solvableFork(b, history);
      const prefix = path.slice(0, lostAt - 1);
      const good = solutions.find((win) =>
        prefix.every((k, j) => k === win[j]),
      );
      const recovered = fork >= 0 && fork === lostAt - 1 && !!good;
      return {
        path,
        lostAt,
        recovered,
        extraChoices: path.length - lostAt,
        undoToViable: path.length - lostAt + 1,
        alternative: good?.[lostAt - 1] ?? null,
      };
    })
    .sort((a, b) => b.extraChoices - a.extraChoices);
  const first = solutions[0] ?? [];
  let p = b.start;
  const landmarks = first.flatMap((id) => {
    const hops = b.move(p, id)!;
    p = hops[hops.length - 1];
    return hops.map((q) => b.board[q.at]);
  });
  return {
    level: index + 1,
    board: b.board,
    nodes,
    forced,
    solutions,
    deadEnds: losses.length,
    recovered: losses.filter((l) => l.recovered).length,
    badHints,
    landmarks,
    delayedDeadEnds: losses.filter((l) => l.extraChoices > 0).length,
    worst: losses[0] ?? null,
  };
}

export function measure() {
  const cloud = ([1, 2] as const).map(chargeTest);
  const pond = levels.map((_, i) => pondTest(i));
  const journey = journeyTest();
  const valley = sandbox(),
    nap = life(),
    loop = loops();
  const targets = [
    {
      id: "canopy-lock",
      variant: "valley",
      rule: "examples/canopy-lock/valley/land.ts",
      category: "sandbox",
      active: true,
    },
    {
      id: "cloud-post",
      variant: "main",
      rule: "examples/cloud-post/route.ts",
      category: "action",
      active: true,
    },
    {
      id: "pond-lights",
      variant: "main",
      rule: "examples/pond-lights/rules.ts",
      category: "puzzle",
      active: true,
    },
    {
      id: "nap",
      variant: "main",
      rule: "examples/nap.js",
      category: "life",
      active: true,
    },
    {
      id: "canopy-lock",
      variant: "garden",
      rule: "examples/canopy-lock/garden/rules.ts",
      category: "sandbox",
      active: false,
    },
    {
      id: "canopy-lock",
      variant: "loop",
      rule: "examples/canopy-lock/loop/rules.ts",
      category: "puzzle",
      active: false,
    },
  ];
  const shared = cloud[0].winTicks.filter((t) => cloud[1].winTicks.includes(t));
  const failures: string[] = [];
  for (const c of cloud) {
    if (
      !c.idleStable ||
      !c.cancelStable ||
      c.invalid.length ||
      !c.winTicks.length ||
      !c.guidedTicks.length ||
      c.misleading.length
    )
      failures.push("cloud-post/" + c.level);
  }
  if (shared.length) failures.push("cloud-post/repeated-winning-hold");
  for (const p of pond) {
    if (
      !p.solutions.length ||
      !p.deadEnds ||
      p.badHints ||
      p.recovered !== p.deadEnds
    )
      failures.push("pond-lights/" + p.level);
  }
  if (valley.empty || valley.repeat.colours !== 1 || valley.walk.colours === 0)
    failures.push("canopy-lock/valley");
  if (
    !nap.reset ||
    nap.examples.map((q) => q.outcome).join() !== "early,rested,missed"
  )
    failures.push("nap/hold-and-exit");
  if (loop.some((l) => l.collected !== l.buds))
    failures.push("canopy-lock/loop");
  return {
    schema: "playx/quality/3",
    targets,
    cloud,
    pond,
    journey,
    shared,
    failures,
    valley,
    nap,
    loop,
  };
}
export type Evidence = ReturnType<typeof measure>;

type Snapshot = Evidence & { fingerprint: string };
function ticks(a: number[]): string {
  const ranges: string[] = [];
  for (let i = 0; i < a.length; i++) {
    const first = a[i];
    while (a[i + 1] === a[i] + 1) i++;
    ranges.push(first === a[i] ? String(first) : first + "–" + a[i]);
  }
  return ranges.join("、") || "无";
}
export function compare(old: Snapshot, now: Snapshot) {
  if (
    old?.schema !== now.schema ||
    JSON.stringify(old.targets) !== JSON.stringify(now.targets) ||
    typeof old.fingerprint !== "string" ||
    !Array.isArray(old.cloud) ||
    !Array.isArray(old.pond)
  )
    throw Error("Expected matching playx/quality/3 targets and metrics");
  const changes: string[] = [];
  for (const c of now.cloud) {
    const b = old.cloud.find((x) => x.level === c.level);
    if (!b) throw Error("Missing Cloud Post baseline level " + c.level);
    const lost = b.winTicks.filter((t) => !c.winTicks.includes(t)),
      added = c.winTicks.filter((t) => !b.winTicks.includes(t));
    changes.push(
      `邮差第 ${c.level} 关，原可通过、现在失败的蓄力步数为 ${ticks(lost)}，新增可通过步数为 ${ticks(added)}。金色区间内的失败点从 ${b.misleading.length} 个变为 ${c.misleading.length} 个。`,
    );
  }
  for (const p of now.pond) {
    const b = old.pond.find((x) => x.level === p.level);
    if (!b) throw Error("Missing Pond Lights baseline level " + p.level);
    const board = new Pond(p.level - 1);
    const kept = b.solutions.filter((path) => {
      let s = board.start;
      for (const i of path) {
        const moves = board.move(s, i);
        if (!moves) return false;
        s = moves[moves.length - 1];
      }
      return board.status(s) === "won";
    }).length;
    changes.push(
      `夜渡第 ${p.level} 关，旧通关路线仍有效 ${kept}/${b.solutions.length} 条。最坏回退步数从 ${b.worst?.undoToViable ?? 0} 变为 ${p.worst?.undoToViable ?? 0}。`,
    );
  }
  if (!old.journey?.times) throw Error("Missing garden baseline");
  const changed = Object.entries(now.journey.times)
    .filter(([name, ticks]) => old.journey.times[name] !== ticks)
    .map(
      ([name, ticks]) =>
        name +
        "（" +
        (old.journey.times[name] ?? "新增") +
        " → " +
        ticks +
        " 步）",
    );
  changes.push(
    "变色花园的转换时长变化为" +
      (changed.length ? changed.join("、") : "无") +
      "。",
  );
  if (
    old.pond.length !== now.pond.length ||
    old.cloud.length !== now.cloud.length
  )
    throw Error("Unmatched baseline levels");
  if (JSON.stringify(old.valley) !== JSON.stringify(now.valley))
    changes.push("杏霞漫游的采色路径或到达结果有变化");
  if (JSON.stringify(old.nap) !== JSON.stringify(now.nap))
    changes.push("就眯五分钟的有效输入窗口或结果有变化");
  if (JSON.stringify(old.loop) !== JSON.stringify(now.loop))
    changes.push("历史版尾巴画个圈的解法有变化");
  return { previous: old.fingerprint, changes };
}

export function reviewTemplate() {
  return {
    schema: "playx/independent-notes/1",
    instructions:
      "每份作品、每位独立试玩者分别复制记录。未观察的项目保留 null。原始聊天与身份资料不要入库。",
    game: null,
    releaseSha256: null,
    creation: {
      brief: null,
      host: null,
      model: null,
      skillRevision: null,
      minutesToPlayable: null,
      technicalInterventions: null,
      requestedEdit: null,
      protectedDecision: null,
      observedDrift: null,
      evidence: null,
    },
    play: {
      anonymousId: null,
      device: null,
      language: null,
      blindOrder: null,
      firstChoice: null,
      expectedCostBeforeSecondMove: null,
      whenDidYouNoticeTheMistake: null,
      nextStrategy: null,
      voluntaryReplay: null,
      why: null,
      artAndMotionObservation: null,
      noticedColorChanges: null,
      favoritePlaceAndReason: null,
      evidence: null,
    },
  };
}

export function report(
  data: Snapshot,
  delta: ReturnType<typeof compare> | null,
) {
  const lines = [
    "# 玩法回归与试玩观察单",
    "",
    data.failures.length
      ? "需修复 " + data.failures.join("、")
      : "自动规则检查通过。真实玩家反馈、画面质量、模型增益均未评定。",
    "",
    "本次直接运行作品规则模块。每个动作步为模拟时间的 1/60 秒，结果不代表设备帧率或真人成功率。规则与评测代码联合指纹 `" +
      data.fingerprint +
      "`。",
    "",
    "## 云层邮差 · 同样的力度能否连续过关",
    "",
    "|关卡|成功蓄力步数|金色提示内的离散步数|提示内失败点|提示之外仍能通过|",
    "|---|---|---|---|---|",
    ...data.cloud.map(
      (c) =>
        "|" +
        [
          c.level,
          ticks(c.winTicks),
          ticks(c.guidedTicks),
          ticks(c.misleading),
          ticks(c.unmarkedSuccesses),
        ].join("|") +
        "|",
    ),
    "",
    "分别穷举 0 到 60 步才松手的选择。两关共有的成功蓄力步数为“" +
      ticks(data.shared) +
      "”。更长按压、取消、空等、失败后再次按键和落地单次计数另有检查。提示边缘以数据百分比计算，不包含屏幕像素取整。",
    "",
    ...[43, 25].map(
      (n) =>
        "按住 " +
        n +
        " 步（约 " +
        Math.round((n * 1000) / 60) +
        " 毫秒）后松手，" +
        data.cloud
          .map(
            (c) =>
              "第 " +
              c.level +
              " 关" +
              (c.winTicks.includes(n) ? "通过" : "失败"),
          )
          .join("，") +
        "。",
    ),
    "",
    "## 杏霞漫游 · 当前河街版 · sandbox",
    "",
    "原地等待 600 步获得 " +
      data.valley.empty +
      " 色。重复同一地点获得 " +
      data.valley.repeat.colours +
      " 色。走闭环获得 " +
      data.valley.walk.colours +
      " 色。",
    "",
    "只传送和采色获得 " +
      data.valley.shortcut.colours +
      "/" +
      data.valley.total +
      " 色，步行 " +
      data.valley.shortcut.metres +
      " 米。假设「必须走路才能集齐」的结果为 " +
      data.valley.requiresWalking +
      "。快旅可以是设计选择，需由创作者判断探索是否成立。",
    "",
    "## 就眯五分钟 · 生活题材 · life",
    "",
    "松手 11 步后尝试下车。成功按压步数 " +
      ticks(data.nap.winTicks) +
      "。" +
      data.nap.examples.map((x) => x.hold + " 步 → " + x.outcome).join("，") +
      "。需要真人观察能否从画面判断站点和代价。",
    "",
    "## 独立保留的历史变体 · 不代表当前河街版",
    "",
    "尾巴画个圈（loop）提示路线找回的花朵数为 " +
      data.loop.map((l) => l.collected + "/" + l.buds).join("、") +
      "。",
    "",
    "### 茶色岛（garden） · 四种颜色",
    "",
    "从初始色出发，遍历其余三色的全部 " +
      data.journey.orders.length +
      " 种顺序，覆盖 " +
      Object.keys(data.journey.times).length +
      " 个有方向的颜色转换。每次抵达后重复点同色三次，已访问颜色不会重复计数。四种颜色都看过后，仍可以再选两次。",
    "",
    "起始色编号为 0。先选 1，途中再点 2 和 3，实际到达顺序为 " +
      data.journey.queuedArrivals.join(" → ") +
      "。逐步检查抵达时才记录颜色，临时选过但没到达的 2 不计入。原地等待 " +
      data.journey.idleSteps +
      " 步不改变访问记录。途中重置后再观察 " +
      data.journey.resetSteps +
      " 步，未继续旧路线。",
    "",
    "每段旅程先走 " +
      data.journey.walkTicks +
      " 步，再用 " +
      data.journey.bloomTicks +
      " 步让颜色展开。到达后才计入已探访地点。这里量的是模拟步数，不代表浏览器响应延迟。",
    "",
    "规则检查无法确认整张地图的颜色变化、动作自然度或玩家感受。独立试玩时先请对方自由选色，观察能否发现角色、环境与远景之间的联动，再询问最想停留在哪一处及原因。",
    "",
    "## 苔灯夜渡 · 走错以后多久才会卡住",
    "",
    "|关卡|通关路线|死路|走错后还能继续的死路|最坏额外选择|逐步撤销上限|一次定位正确岔路|",
    "|---|---|---|---|---|---|---|",
    ...data.pond.map(
      (p) =>
        "|" +
        [
          p.level,
          p.solutions.length,
          p.deadEnds,
          p.delayedDeadEnds,
          p.worst?.extraChoices ?? 0,
          p.worst?.undoToViable ?? 0,
          p.recovered + "/" + p.deadEnds,
        ].join("|") +
        "|",
    ),
    "",
    "沿全部合法路线穷举，水流自动连跳算一次决策。第一次从有解走到无解后，记录到再无合法动作时还能做的选择数。撤销按每次恢复一个历史决策计算，未计重开、主动求助或自动回溯。逐条对照 solvableFork 的回退下标与从完整搜索独立得出的最后有解位置。此处只验证规则函数，不计按钮操作或人类反应。",
    "",
    ...data.pond.map((p) => {
      const w = p.worst;
      return w
        ? "第 " +
            p.level +
            " 关的最长反例（从左上角 0 到右下角 15，按行编号）为 " +
            w.path.join(" → ") +
            "。第 " +
            w.lostAt +
            " 次选择 " +
            w.path[w.lostAt - 1] +
            " 就已无解，当时改选 " +
            (w.alternative ?? "无可用路线") +
            " 可保持解法。"
        : "第 " + p.level + " 关未找到死路。";
    }),
    "",
    "建议在独立试玩中比较“只允许退一步”和“可退回最近有解岔路”。记录玩家在哪一手察觉问题、选择何种恢复方式以及是否主动重试。路径数不等于玩家分布。",
    "",
    ...(delta
      ? [
          "## 与上一份规则记录对照",
          "",
          "参照指纹 `" +
            delta.previous +
            "`。若指纹一致，只能说明同版复测。机制改变可能是设计目标，需结合创作意图审阅。",
          "",
          ...delta.changes,
          "",
        ]
      : []),
    "## 尚待独立观察",
    "",
    "不要向试玩者展示解法。路线谜题和蓄力游戏可询问第一步的预期代价。自由探索时，用开放问题了解玩家发现了什么、还想去哪。分别填写匿名试玩记录和创作记录，未观察到的项目留空。",
    "",
    "本报告没有发起模型调用、浏览器测试、听感评审或真人试玩。完整模型对照仍按 evals/README.md 的 Protocol 2 独立执行。",
    "",
  ];
  return lines.join("\n");
}
