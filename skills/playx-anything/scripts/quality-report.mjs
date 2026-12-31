// A portable local review. Do not copy author material into the player.
const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function reportPage(items, lang = "en") {
  const zh = lang === "zh";
  const title = zh ? "游戏验收记录" : "Game evidence";
  const names = zh
    ? {
        engineering: "工程",
        promo: "宣发",
        gameplay: "玩法假设",
        journey: "输入与布局",
        art: "美术来源",
        design: "关卡分析",
        motion: "动作接触",
        visual: "画面",
        players: "独立试玩",
        creator: "创作者确认",
      }
    : {
        engineering: "Build",
        promo: "Promotion",
        gameplay: "Play hypothesis",
        journey: "Input and layout",
        art: "Art sources",
        design: "Level analysis",
        motion: "Contact",
        visual: "Visuals",
        players: "Players",
        creator: "Creator",
      };
  const states = zh
    ? {
        "tested-path": "已测路径",
        bound: "已核对版本",
        counterexample: "有反例",
        supported: "已测路径支持",
        unmeasured: "未测",
        reported: "人工记录",
        measured: "已有测量",
        observed: "仅测量",
        incomplete: "证据不足",
        "review-required": "待人工复核",
      }
    : {};
  const badge = (status) =>
    '<span class="' +
    escape(status) +
    '">' +
    escape(states[status] ?? status) +
    "</span>";
  const table = (cols, rows) =>
    '<div class="scroll"><table><thead><tr>' +
    cols.map((k) => "<th>" + k + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (row) =>
          "<tr>" + row.map((c) => "<td>" + c + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</tbody></table></div>";
  const deck = items
    .map((item) => {
      const c = item.checks,
        p = c.gameplay,
        m = c.motion,
        v = c.visual;
      const facts = Object.entries(names)
        .map(
          ([k, label]) =>
            "<li>" + label + badge(c[k]?.status ?? "unmeasured") + "</li>",
        )
        .join("");
      const detail = (p, m, v) => {
        const result = p.results
          ? "<h3>" +
            escape(p.claim) +
            "</h3>" +
            table(
              zh
                ? ["策略", "观察结果", "判定"]
                : ["Policy", "Observed", "Finding"],
              p.results.map((row) => [
                escape(row.id),
                escape(row.observed),
                badge(row.status),
              ]),
            )
          : "";
        const contacts = m.findings
          ? "<details><summary>" +
            (zh ? "接触测量" : "Contact samples") +
            " · " +
            escape(m.unit) +
            " · " +
            (m.action
              ? escape(
                  [
                    m.action.subject,
                    m.action.trigger,
                    m.action.phase,
                    m.action.anchor,
                  ].join(" / "),
                )
              : zh
                ? "仅坐标，未验证角色动作"
                : "Coordinates only. Character motion unverified.") +
            "</summary>" +
            table(
              zh
                ? ["对象", "连续接触间隔数", "最大偏差", "最大逐帧漂移", "判定"]
                : ["Track", "Intervals", "Offset", "Max drift", "Finding"],
              m.findings.map((row) => [
                escape(row.name),
                row.edges,
                row.maxOffset.toFixed(3),
                row.maxDrift.toFixed(3),
                badge(row.status),
              ]),
            ) +
            "</details>"
          : "";
        const visual = v.shot
          ? "<p>" +
            escape(v.shot) +
            " · tick " +
            Number(v.tick) +
            " · " +
            (zh
              ? "已核对回放条件，需人工判断机位、焦点与风格"
              : "Check framing, subject and style manually") +
            "</p>"
          : "";
        return result + visual + contacts;
      };
      const list = (x) => x?.runs ?? (x ? [x] : []);
      const details =
        list(p)
          .map((r) => detail(r, {}, {}))
          .join("") +
        list(v)
          .map((r) => detail({}, {}, r))
          .join("") +
        list(m)
          .map((r) => detail({}, r, {}))
          .join("");
      const journeys = list(c.journey)
        .map((r) =>
          !r.results
            ? ""
            : "<h3>" +
              escape(r.claim) +
              "</h3>" +
              table(
                zh
                  ? [
                      "场景",
                      "视口与输入",
                      "观察结果",
                      "布局检查",
                      "动作待评审",
                      "结果",
                    ]
                  : [
                      "Case",
                      "Viewport / input",
                      "Observed",
                      "Layout",
                      "Action to review",
                      "Status",
                    ],
                r.results.map((t) => [
                  escape(t.id),
                  escape(
                    t.size.join(" × ") +
                      (t.mobile ? " · touch" : "") +
                      (t.reducedMotion ? " · reduced" : ""),
                  ),
                  escape(t.observed) +
                    (t.checkpoints?.length
                      ? "<details><summary>" +
                        t.checkpoints.length +
                        (zh ? " 个已执行断言" : " assertions") +
                        "</summary>" +
                        t.checkpoints
                          .map((x) =>
                            escape(
                              x.step + " · " + x.selector + " · " + x.text,
                            ),
                          )
                          .join("<br>") +
                        "</details>"
                      : "") +
                    "<small>" +
                    escape(t.inputs?.join(" / ") ?? "") +
                    "</small>",
                  t.layouts
                    .map((l) =>
                      escape(
                        l.size.width +
                          " × " +
                          l.size.height +
                          " " +
                          l.selectors.join(", ") +
                          " " +
                          (l.faults.join(", ") || "✓"),
                      ),
                    )
                    .join("<br>"),
                  t.action
                    ? escape(
                        [t.action.subject, t.action.trigger, t.action.cue].join(
                          " · ",
                        ),
                      )
                    : "—",
                  badge(t.status),
                ]),
              ),
        )
        .join("");
      const levels = list(c.design)
        .map((r) =>
          !r.levels
            ? ""
            : "<h3>" +
              escape(r.claim) +
              "</h3>" +
              table(
                zh
                  ? [
                      "关卡",
                      "可达状态",
                      "最短步数",
                      "最短解数",
                      "无胜路状态",
                      "可恢复 / 最多撤回",
                      "捷径",
                      "判定",
                    ]
                  : [
                      "Level",
                      "Reachable",
                      "Shortest",
                      "Shortest paths",
                      "No win",
                      "Recoverable / max cost",
                      "Shortcut",
                      "Finding",
                    ],
                r.levels.map((l) => [
                  escape(l.id),
                  l.states,
                  l.distance ?? "—",
                  escape(l.paths),
                  l.trapped,
                  l.recovery
                    ? escape(l.recovery.recoverable + " / " + l.recovery.worst)
                    : "—",
                  escape(l.shortcut ?? "—"),
                  badge(l.status),
                ]),
              ),
        )
        .join("");
      const learning = list(c.design)
        .flatMap((row) =>
          (row.levels ?? [])
            .filter((l) => l.lesson)
            .map(
              (l) =>
                "<details><summary>" +
                escape(l.id) +
                " · " +
                escape(l.lesson.learn) +
                "</summary>" +
                escape(
                  [l.lesson.signal, l.lesson.mistake, l.lesson.recovery].join(
                    " / ",
                  ),
                ) +
                "</details>",
            ),
        )
        .join("");
      const cov = item.coverage;
      const coverage =
        "<h3>" +
        (zh ? "验收覆盖" : "Coverage") +
        "</h3><p>" +
        (cov?.total
          ? cov.passed.length +
            " / " +
            cov.total +
            " · " +
            (cov.missing.length
              ? escape(cov.missing.join(", "))
              : zh
                ? "计划内检查均通过"
                : "All planned checks passed")
          : zh
            ? "未声明覆盖目标"
            : "No coverage target") +
        "</p><p>" +
        escape(cov?.passed.join(" · ") ?? "") +
        "</p>";
      const settings = c.engineering.settings;
      return (
        "<article><h2>" +
        escape(item.title || item.id) +
        " <small>/ " +
        escape(item.variant) +
        "</small></h2><p>" +
        escape(settings.size.join(" × ")) +
        " · " +
        escape(settings.lang ?? "default") +
        " · " +
        escape(settings.clock) +
        " · Chrome " +
        escape(settings.browser) +
        "</p><ul>" +
        facts +
        "</ul>" +
        coverage +
        learning +
        details +
        journeys +
        levels +
        "<details><summary>" +
        (zh ? "版本与证据摘要" : "Evidence digests") +
        "</summary><pre>" +
        escape(JSON.stringify(item, null, 2)) +
        "</pre></details></article>"
      );
    })
    .join("");
  return `<!doctype html><html lang="${zh ? "zh-CN" : "en"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><title>PlayX · ${title}</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f4f5ee;color:#1a3730;font:15px/1.6 system-ui,sans-serif}header{background:#11372e;color:#f2ffe0;padding:35px 5vw}main,header div{max-width:1020px;margin:auto}h1,h2,h3{line-height:1.32;margin:10px 0}h1{font-size:clamp(28px,4vw,45px)}small{font-weight:500;color:#779288}header small{color:#ceed8a;letter-spacing:.17em}p{margin:9px 0;font-size:14px}article{margin:24px auto;background:white;padding:20px 3vw;border-radius:12px;border:1px solid #d1dbd5}main{padding:0 16px}ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));list-style:none;padding:0;gap:12px}li{display:flex;justify-content:space-between;border-bottom:1px solid #eee;padding:8px 0}span{border-radius:5px;font-size:13px;padding:1px 6px;background:#d9f3dc}.unmeasured,.observed{background:#eee;color:#626866}.counterexample,.incomplete{background:#ffe0d0;color:#97270c}.review-required{background:#fff3c6;color:#76530d}summary{cursor:pointer}details{margin-top:16px}pre,.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;padding:8px;border-bottom:1px solid #eee}th{background:#f4f5ee}td:last-child{white-space:nowrap}td{overflow-wrap:anywhere}h3{font-size:16px;margin-top:23px}</style><header><div><small>PLAYX / LOCAL REVIEW</small><h1>${title}</h1><p>${zh ? "反例针对所写的假设，测量值没有默认及格线。玩家体验和审美判断单独记录。" : "Counterexamples challenge the stated hypothesis. Measurements have no default pass mark. Review player experience and art separately."}</p></div></header><main>${deck}</main></html>`;
}
