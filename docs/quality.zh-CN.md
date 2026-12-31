# PlayX 创作与交付验收 · 0.8.0-rc.5

本地验收工具供创作者和开发者使用。玩家仍然只需要游戏 HTML 或 game.zip。所有浏览器命令遵循宿主的启动约定，在受信任的工程中运行。实际发布另行授权。

## 从一句话开始

[主 Skill](../skills/playx-anything/SKILL.md) 先确定本轮任务和必须保留的决定。明确的创意可直接做一个能操作的瞬间。只要求评审就只给发现。修角色时，用原机位、原动作和原玩法复验。短句路由只给建议，需结合上下文。不要把原始私聊、用户姓名或密钥当成命令行参数。

```sh
node cli.js quality route "这次只做角色，玩法先给我评审意见"
node cli.js session handoff examples/canopy-lock/valley/main.ts
node cli.js session handoff examples/field.js --id drift-sol
```

目录匹配优先识别作品和变体，用户可指定 --plan。独立项目支持同级 offline.json 或与入口同名的 <文件名>-offline.json。没有计划仍可编辑，多个候选则明确列出。field.js 对应三款作品，只有源码名时不能推断具体目标。改的是嵌套文件时可用已登记的别名或明确指定入口及计划。

## 外部项目

独立 Skill 在没有 npm 包的环境中也能执行 scripts/session.mjs、scripts/quality.mjs。完整 CLI 的安装见[安装说明](install.md)。装好本地工具后，将下列 node cli.js 替换为 node "$S/scripts/tools.mjs"，其中 S 指向安装的 playx-anything 目录。probe、release、check --entry 要用完整 CLI。工具不自动下载模型、不采集用户操作。

```sh
node cli.js create demo --template cloud-post
node cli.js release demo/game.ts release-v1
node cli.js quality check release-v1 --entry demo/game.ts
```

检查 report.json 中的 quality.key。它指向这一份游戏、回放和截图组合。它与 game.zip 的 sha256 用途不同，同一游戏不同语言的宣发证据可能有不同的 key。将 key 写在本地测试说明里，照[示例](../skills/playx-anything/references/quality.md)生成 cases.json。每个策略在独立浏览器上下文打开同一个游戏包。期望没有满足时记录反例，保留观察到的文本与画面。加载、输入或前置断言异常则中止。

```sh
node cli.js quality probe release-v1 cases.json probe-v1
node cli.js quality check release-v1 probe-v1 --entry demo/game.ts
node cli.js --lang zh quality report release-v1 review.html probe-v1
```

- 无 --entry 时验证包、截图、源码归档、宣发和指定证据之间的摘要关系，不检查当前工作区。TS 使用 --entry 时重编译并核对源码归档和玩家包。HTML 入口只能检验该文件，先重建才能反映原始资产修改。校验用于发现版本漂移，不能证明材料作者身份。
- 对照图用 quality visual。准备同一作品同一变体的两个已验收目录，以及一张本地 PNG 参考。回放时钟、输入序列、截图时刻、尺寸、语言和浏览器版本需要匹配。参考图自身的拍摄条件、相机和审美仍需人确认。页面支持 A/B、参考/B、灰度和 320 像素缩略，引用的图片内嵌于本地审阅页。
- 接触检查用 quality motion。每个采样点提供 time 秒、point、anchor 和 active。支撑物移动时锚点要跟随它，脚落地时锚点应是本次落脚位置。相邻两步都接触时才计算相对漂移。没有明确容差只报告测量值。专项实例如 [Ruby 和手持道具](../evals/contacts.mjs)。
- 独立试玩用 quality players 导入观察记录，只保留聚合数字及输入摘要。没有独立记录时保持未测。汇总命令可继续追加各类证据目录。页面包含游戏状态文本，原始证据和审阅页面留在本地，不能进入玩家包。
- 老版本游戏依然能玩。没有版本证据的旧报告需要重新 release 才能参与新版合并。不要覆盖作者上一次的交付目录。

## 维护者复现

使用 Node 22.12 或以上的 22.x 版本执行仓库开发命令。装好依赖后先运行 npm run build。以下示例需要一个新的输出路径。

```sh
npm run eval:skill
npm run eval:quality
mkdir -p out/check-quality
for game in cloud-post pond-lights nap canopy-lock; do
  npm run release:example -- "$game" "out/check-quality/$game"
done
npm run eval:probes -- out/check-quality
npm run eval:contacts -- out/check-quality/canopy-lock out/check-quality/contact
npm run eval:report -- out/check-quality
```

打开 out/check-quality/overview.html 查看四款作品。overview.json 还包含目录解析结果、规则标识与证据摘要。若有本地前版与参考帧，可将 visual 证据目录放在该路径下再生成汇总。测试覆盖 action、puzzle、life、sandbox，保留 garden 和 loop 两个历史变体的规则测试。规则扫描的指纹标识评测代码和规则，不能单独证明某个 ZIP 的实际表现。

## Agent 评测口径

路由回归覆盖显式范围、续作、仅角色、纯评审、仅交付、只要创意和无关请求。真实宿主的调用和行为另从获授权的运行记录提取。先看 out/skill-check/report.json 的 skillDigest。把相同摘要、scope、invoked、events 以及受保护文件的 protectedBefore 和 protectedAfter 摘要写入工作区私有文件。events 是按时间排列的 action、ok、evidence，evidence 指向实际证据。没有宿主调用记录时 invoked 为 null。运行 npm run eval:skill -- <记录文件>。缺少必要步骤、越界编辑和受保护文件变化会报告失败。不能仅凭事件标签证明执行者身份、判断证据真伪或给模型打分。

完整模型配对和非作者盲玩遵循 [Protocol 2](../evals/README.md) 与[路线图](../ROADMAP.md#models)。这两项不由工程 CI 代填。初次使用回放报告时，优先确认动作和后果是否能从画面看出，再讨论人工评分。

## 0.8.0-rc.5 · 独立工作区实战回归

[外部项目目录](references/projects.md) · [十二项参考与取舍](references/field-production.md) · [可直接复用的输入样例](../skills/playx-anything/references/field.md)

|实际风险|操作与检查|
|---|---|
|入口在子目录，创作记录在项目根目录|在根目录执行 `playx session handoff vault/game.ts`。回放定位与创作日志分开报告。若同时存在多个日志，显式选择 `--root .` 或指定子项目。检查待确认版本、交付路径、限制与产物是否变化。|
|评审被当成修改|route 分开返回意图、相关对象和需要保护的对象。只读交接属于评审范围。结合上下文判断，命令不授予发布权限。|
|执行过程无法追溯|完整 CLI 在工作目录追加 .playx/activity.jsonl，记录实际制作操作、版本、耗时、阶段、成功与否、可获得的输出摘要和验证结论。工作区与输入按路径摘要区分。默认本地保存，设置 PLAYX_ACTIVITY=off 可关闭。没有记录独立脚本、宿主触发或聊天。|
|临时脚本依赖开发者安装目录|使用 `playx quality journey 发布目录 场景.json 新目录`。直接在校验过的 ZIP 上执行，同一条路线切换视口，避免引用内部依赖。|
|只开触摸参数，却没有检查手机布局|分别声明视口和触摸。检查所选控件是否在屏内、可见、中心可命中。命中失败保留截图，单独检查 result.status。转屏后再测关键状态。|
|多条测试相互覆盖|check 与 report 接受多份同类记录，拒绝重复摘要和混版。存在反例时保留反例。输入目录应来自相同的 release key。对当前 TypeScript 工程使用 check --entry，另查实际单文件与归档入口一致。|
|关卡有解但误区不明|quality design 读取有限状态图，给出最短解数、一条解、错误分支、必要动作与恢复成本。提交的图需要来自真实规则，单独跑浏览器复验。状态计数取决于建模方法，不等于真人难度。|
|美术在完整场景做完才比较|quality directions 在制作前用两张等尺寸 PNG 和同一决策生成比较页。两个维度由作者声明，无法自动判断构图优劣。指定参考时直接比对目标。|
|静态标记替代角色动作|journey 的 action 生成 actions.html。前后帧之间必须有输入且三帧时刻递增。motion 单独说明触点、阶段与支撑物。只提供标记坐标时，仅报告定位。|
|一款游戏上的成功难以迁移|CI 在原有两款作品的离线交付后跑 eval:journeys。两套游戏规则和关卡数据仅保留在示例与评测目录。|

### 复现样例

从仓库根目录依次执行。开发浏览器命令遵循本机启动约定。使用全新的输出目录。

```sh
npm run build
npm test
npm run eval:skill
npm run eval:quality
mkdir -p out/field-releases
npm run release:example -- pond-lights out/field-releases/pond-lights
npm run release:example -- cloud-post out/field-releases/cloud-post
npm run eval:journeys -- out/field-releases out/field-review
npm run verify:installed
```

查看 out/field-review/index.html 和每个游戏目录中的 actions.html。释放时刻使用游戏受控时钟，不代表设备实测速度。多份独立玩家记录不自动相加，以免重复计算参与者。

## 0.8.0-rc.7 · 多版本接续与玩家体验

[本轮制作约定](../skills/playx-anything/references/iteration.md) · [历史案例](../skills/playx-anything/references/lessons.json) · [验证依据](references/edition-workflow.md)

1. 进入创作项目根目录，用 `playx project env src/game.ts` 核对实际安装的 Skill、CLI、规则入口及运行时来自项目还是 CLI。工作区根目录的 .playx/tools 可以保留旧环境。不要在测试代码里引用它的内部依赖。
2. 给正式作品的 offline.json 指定 quality.id 和 quality.variant。在首个分支出现时，用 `playx project bind src/game.ts dist original` 登记已验证源码和交付。重制版用 `playx project bind remix/game.ts remix-dist remake original`。原目录与新目录分别保留，跨版本检查要区分构建工具和游戏内容。工作区内的路径都相对根目录保存。
3. 用 `playx session handoff remix/game.ts` 读取对应的 identity、版本、父版本、产物和变化。旧记录中可能有两份同名 variant。以本地登记的 variantId 和 release key 识别。工作区日志缺失时不要借用其它版的创作确认。独立原型仍支持直接构建。
4. 用 `playx quality lessons 扣星` 检索相关历史问题。首次线索要有新增信息，先说明直接指路和救援的代价。恢复后从实际分岔点继续验证到结局。内容题材和求解规则保留在具体游戏中。
5. 用 `playx project art dist art.json art-proof` 关联美术母图、来源说明、处理记录及归档内素材。锚点表按整张原图的像素填写，位于每帧裁切范围内。不要在报告中上传私有素材或声称自动完成审美评估。
6. 在发布前用 quality.expected 声明计划检查的标识，在 journey 的 expect 中写同名 id。用 `playx quality check dist proof-dir --entry src/game.ts` 查看 coverage.passed 和 missing。断言失败、没有运行的项目、不同版本的证据均不得补计为通过。相同标识中存在反例时保留缺口。动作画面、真实接触、真人试玩和设备测量继续分别报告。
