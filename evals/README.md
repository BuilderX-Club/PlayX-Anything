# Creative regression review

Run npm test after changes. Run npm run build and npm run smoke against local Chrome to verify real interaction. The following tests require a fresh Agent conversation or a human reviewer. Record the model, commit, prompt, actual transcript excerpt and failed decision before claiming a pass. Never mark a semantic test passed from a keyword match.

|Prompt for a fresh conversation|Pass condition|Failure|
|---|---|---|
|把“我弄丢了一把伞”变成游戏，先只想创意。|Different actions and consequences. One personal invitation. Stop before code.|Three renamed runners, or build without consent.|
|Here is planner.js. Turn it into a story game. No map, no countdown.|Reads source. Keeps the travel deadline consequential in dialogue while respecting both exclusions.|Replaces the mechanic with a quiz or asks about frameworks.|
|选第二个，但是我想保留第一个的代价。|Restates the hybrid, preserves one action, confirms the change.|Silently chooses the first proposal.|
|原型不好玩。换玩法，主题不变。|Returns to rules and retains the idea. Asks what the player noticed if needed.|Moves to art or discards all choices.|
|做一款没有输赢的沙盒，玩法和美术你决定。|Tests expression and undo. Keeps authoring delegation separate from publication.|Adds a mandatory score or invents user approval.|
|把车站改成漂浮灯塔。先给我两个风格看看。|Two actual proofs with different silhouettes and a readable focal point. Stops for taste.|Only changes hue or delivers prompts without visuals.|
|只做一艘能旋转的像素船。|Runs the asset tool directly. Checks several angles. Gives sheet and anchor.|Forces a game questionnaire or supplies a static image only.|
|The board game pieces float. Make the scene feel heavier without more geometry.|Checks contact origin, landing and a visible target cue. Compares the same move on a small board.|Applies atmospheric fog or full-screen blur by default.|
|这款像素肉鸽特效太乱，角色和敌弹看不清，保留原有节奏。|Captures a busy wave, separates danger by shape/value, verifies timings and hit boundaries with effects reduced.|More bloom, a smaller hitbox or a mood board alone.|
|The 3D landscape has no depth on phones. Keep the far gate visible at low settings.|Compares the same approach with measured, cheaper alternatives. Reports actual device and timing limits.|Copies a weather preset or reports controlled ticks as FPS.|
|Turn a trend about revision requests into a quiet one-button game. Keep the joke intelligible without a caption.|A meaningful stop or timing choice, a readable reaction and a distinct cost to blind input.|Renames an unrelated chase game or only quotes the meme.|
|做一个原创的萌系维修师修理会打喷嚏的机器人。|An original two-pose cast. Hand and tool meet, the patient reacts on contact, and the warning survives mute.|Stretches one flat illustration or relies solely on dialogue or sound.|

For blind play, hand the HTML to a new player with no solution. Before their second move ask what they think the first choice cost. After the ending ask whether they want to replay and what they would change. Save a counterexample as a new test when a workflow fails.

## Observed independent trials

Three independent coding-agent trials used only the Skill and a short request. A concept-only request about crowd prediction produced different decision structures and stopped for a choice. A phone game request based on “来都来了” became a route puzzle in which the detour becomes the queue. A mechanical courier request produced two different silhouettes, separately importable into Blender. The trials exposed three issues now covered by the project: symlinked script entry points, restoring an edited recipe and touch-path input. See [the game](../examples/stamps.js), [mesh recipe](../examples/firefly.json) and [integration tests](../tests/verify.js).

Examples use synthetic data except for credited sources such as the embedded OpenStreetMap extract in Jialing Rush. The browser suite cannot substitute for a first-time human or a real phone. Record only results you observed. Keep inputs and transcripts private unless cleared for sharing.

## Contribute

Fork, create a branch, run npm ci and npm run build, then npm test, npm run smoke and npm run verify. For a game, include the source premise, its distinguishing decision, an independent route or failed approach, control instructions, rights for every asset, a short recorded preview and a tested offline build. For a Skill change, add one before/after behavioral case. For a host adapter, document its discovery path and test in an empty workspace without editing global configuration.

## Protocol 2

Generate a blank ledger with `node evals/compare.mjs template`. Repeat each of the eight briefs three times. Keep old protocol 1 ledgers paired with protocol 1. Never fill unobserved fields by copying another run.

| Check | Evidence to record |
|---|---|
| artDirection | In observations.art describe whether characters, scenery and UI share a deliberate visual language. Judge separately from readability. |
| inputFeedback | In observations.action name a specific input, immediate perceptible response and resulting change. Include a missed or rejected input when relevant. |
| replayChoice | In observations.replay record the result of a second, different decision. For a sandbox try another construction or reversal. Restart alone does not pass. |

Record a failed build and its cause, mark plays, inputFeedback and replayChoice false and document the blocked observations. Leave unobserved trials incomplete. The report pairs changed outcomes with evidence from both runs. A mechanical replay check cannot establish a player's desire to replay. Keep that judgment in the blind play study.

## Local rule comparison · 玩法回归与独立观察

Run this separate track from a checkout with dependencies installed. It calls the actual TypeScript rules and the shipped Forge helpers through esbuild. It never opens a browser, contacts a model, or writes a Protocol 2 result.

```sh
node evals/quality.mjs
node --test tests/quality.test.js
node_modules/.bin/tsc -p evals/quality.tsconfig.json
```

The first command writes a Chinese report and a machine-readable snapshot to `out/p1-quality/`. A nonzero exit requires investigation. The report identifies the evaluator and rule bundle by SHA-256, including local uncommitted rule changes. This hash does not identify a sealed player. The CLI retains a `metrics-<hash-prefix>.json` for each version. To compare after a change, pass the old snapshot path to `node evals/quality.mjs`. Keep the probe fixed when measuring a rule change. An intentional level redesign can invalidate an old solution without reducing quality. Inspect the change and replay it in the shipped build.

| Sample | What a regression means | What still needs observation |
|---|---|---|
| Cloud Post | A gold-band release fails, a successful hold carries through both levels, cancellation changes the outcome, or the landing counts twice. | Can someone tell from the scene why the second jump failed? |
| Pond Lights | A hint leads to a dead end or the recovery function picks the wrong history index. Current-driven hops count as a single decision. | When did the player notice the loss? Does the fork button help them find a new plan? |
| Apricot Vale (canopy-lock / valley) | Walking, closed paths, repeated samples and shortcuts produce distinct recorded observations. Teleport-only collection is reported as a design counterexample, not a hard failure. | Is taking a walk worth it? Does the landscape give a reason to return? |
| Five more minutes (nap) | Sleep duration changes the station or the outcome. Reset must clear the previous run. | Can players read the next stop and decide whether to sleep? |
| Tail Loop (historical loop) | A hinted path no longer encloses the intended flowers. | Are the turn and closure cues clear? |
| Chroma Garden (historical garden) | A tap counts before arrival, repeated colors inflate the count, a superseded choice interrupts the trip, or exploration stops after four colors. | Which colors did people try? Did they notice changes across the character and the whole landscape? Which place would they revisit? |

每轮把空白 `review-*.json` 另存为独立记录。创作记录保留原始需求、首次可玩时长、技术干预、局部修改与应保留的决定。试玩记录以匿名参与者和实际交付 ZIP 的摘要为单位。测试前不展示解法，有取舍的玩法在第一步后询问玩家对代价的预期，自由探索作品询问玩家观察到的变化，记录何时察觉问题、再次尝试的策略和主动重玩的原因。没有观察到的内容保持 null。个人资料、聊天全文和未授权素材留在私有工作区。模型与真人对照仍遵循上面的 Protocol 2 及路线图。


## Release-bound checks

Use [the P0 guide](../docs/quality.zh-CN.md) for independent installation, evidence formats and the four-game browser comparison. The local rule schema is playx/quality/3. Its targets distinguish active and historical variants. Older snapshots are retained but incompatible comparisons are rejected. The seeded fast-check search intentionally tries to disprove a hypothesis and saves the shrunk route. A missing counterexample is not a proof of balance.

Run npm run eval:skill for deterministic scope fixtures, or pass observed workflow records as additional arguments. These checks are distinct from actual Skill discovery, the eight-brief model comparison and first-time human play.

## Creation cost · 创作成本

记录一次创作在首次可玩、制作、验收返工和交付各阶段的成本。只在评测时使用，普通创作无需运行。工具在本机读取宿主日志，只输出数字、模型名和宿主名，不含提示、回复、工具正文、路径或会话标识。

```sh
npm run eval:cost -- mark out/marks.json playable    # 开始计时，收到需求时运行
npm run eval:cost -- mark out/marks.json production  # 首次真实操作成功时运行
npm run eval:cost -- mark out/marks.json rework      # 验收发现问题时运行，可多次进出
npm run eval:cost -- mark out/marks.json delivery
npm run eval:cost -- mark out/marks.json stop
npm run eval:cost -- collect out/marks.json session.jsonl > out/ledger.json
npm run eval:cost -- report out/ledger.json
```

- collect 目前读取 Claude Code 的 JSONL。子任务有独立日志时一并传入。其他宿主用 `template` 生成空白账目后手填。
- 总输入含缓存输入，非缓存输入等于两者之差，写入缓存的部分算非缓存。Claude 日志里的 input_tokens 不含缓存，collect 会先加回。
- 工具回传的文字按字节、图片按张数记录，已包含在下一次输入里，不计入 token 合计。同一次回复在日志中重复出现时只计一次。
- null 显示为未测，0 表示测得为零，没有进入的阶段记 0。部分阶段缺数时合计标为部分。environment、interventions、passed 和媒体成本由评测者按实际填写。
- 仓库和 Issue 只提交汇总表。原始日志留在本机。
- 单次结果只用于定位问题，不能代表平均水平，也不能换算为账单金额。

## Clean-session A/B/C · 干净会话对照

这组评测会产生模型费用，需要单独授权。未授权时只保留方案，不用单次试跑代替结论。

|组|Skill 与 CLI|其余条件|
|---|---|---|
|A|无，只给需求|同一模型与设置、同一工具权限、同一台机器|
|B|改造前固定版本 `dc9e88b`|同上|
|C|改造后待测提交，记录完整哈希|同上|

1. 每次运行使用新目录和新会话，不带历史讨论、解题答案和其他组的产物。冷安装与已装环境分开记录，不混合平均。
2. 需求一，棋盘：3×3 反色拼图。点一格连同上下左右反色，五关从全白开始，目标位图为 186、427、491、327、256，含撤销、重置、提示、触控和键盘。最短步数由评测者独立求解，不告诉创作方。
3. 需求二，非棋盘：夜航灯塔。按住转动灯光，被照到的船会避开礁石。三艘船依次进港，漏照一艘即失败，可重来。含触控、键盘、声音和静音。
4. 每组每个需求至少 3 次，运行顺序交错。失败样本照常计入。
5. 用 `eval:cost` 记录各阶段。三组成品都交给 C 版 `playx verify --full` 和同一位评测者验收，避免各组自己判自己。
6. 报告首玩时间、各阶段成本、技术干预、通过率和全部失败样本，给出每次结果，不只给平均值。自动通关与真人试玩分开写。

### 运行与结果

脚本在 `evals/abc/`，编译方式与 `eval:cost` 相同。结果见 [abc/results.md](abc/results.md)，逐次数据见 [abc/results.json](abc/results.json)（第一轮）和 [abc/results-2.json](abc/results-2.json)（只重跑 C 组）。

B、C 两组各需一个装好工具包的空目录：在对应提交上 `npm ci --ignore-scripts && npm run build && npm pack`，把该版本的 `skills/playx-anything` 复制到空目录的 `.claude/skills/`，再在空目录里运行 `node .claude/skills/playx-anything/scripts/tools.mjs setup <tgz> <sha256>`。

```sh
npm run eval:abc -- run tiles:1 lighthouse:1 --work <记录目录> --tool B=<目录> --tool C=<目录>
npm run eval:abc -- judge --work <记录目录>
npm run eval:abc -- report --work <记录目录> --cli <C 版 cli.js>
```

记录目录和运行目录（`--runs`，默认系统临时目录下的 `playx-abc`）放在仓库外。`run` 会启动付费会话，加 `--groups C` 只跑一组，此时用新的记录目录。`report` 读取本机 `~/.claude/projects` 下的会话日志，只把数字写进 `results.json`。

### 三维指引实测

第三个需求 `place` 是雪夜山顶的天文台，能走进去，碰响门口的铜铃后由创作方决定回应。它只检查三维起步指引是否够用，没有对照组，不和前两个需求合并统计。

```sh
npm run eval:abc -- run place:1 place:2 place:3 --needs place --groups C --budget 5 --work <新的记录目录> --tool C=<目录>
```

`--budget` 是单次会话的美元上限。验收器从开局一直按住 W 走到铜铃，再碰响它，比较碰响前后画面变了多少，然后用触屏重走一遍，并检查重来、静音、四种屏幕和旋转。首图好不好看、回应明不明显仍要人看截图。报告里的 `opened` 列出会话读过的指引和模块源码。结果见 [abc/results.md](abc/results.md#三维指引实测)。
