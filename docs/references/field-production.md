# 从实际作品回看游戏创作工具

2026-12-31 · PlayX 0.8.0-rc.5 本地候选版。保留了《借秒大盗》rc.4 交付包作为外部回归样本，未导入玩家数据或游戏源码。下表记录本轮实际读到的源文件或技术材料。未执行竞品仓库，未引入新依赖。许可证按具体文件与版本判断，历史记录见 [前次研究](playx-skill-quality-review.md) 和 [现有代码许可](../../NOTICE.md)。仅借鉴方法不能推断资源、模型或服务条款。

[按仓库找项目](projects.md) · [全部来源](README.md) · [早期研究](../research.md) · [本轮验收说明](../quality.zh-CN.md)

## 这轮具体学了什么

|项目和读到的材料|能解释的失败|PlayX 采用方式与验证|保留的界限|
|---|---|---|---|
|A7s Builder [多语言契约](https://github.com/A7s-AI/a7s-builder/blob/88de6702858e4d7497622851ee4fbb059d715b75/scripts/check-i18n-contracts.mjs) · [发布前检查](https://github.com/A7s-AI/a7s-builder/blob/88de6702858e4d7497622851ee4fbb059d715b75/template/scripts/deploy.mjs)|文案正确、文件名相同也可能错用另一版成品|沿用语言键与变量对称检查，在 check --entry 额外逐字节比对实际独立 HTML 与 ZIP 入口。见 tests/installed.js|不引入后端模板和付费服务，不用本地预检代替云端验证|
|OpenGame [导出器](https://github.com/nexu-io/opengame/blob/5c7fb6ef8a6aa390de4b54ed5c7a8c72c53ac2a3/studio/src/super-agent/gamePublish/gamePackage.ts) · [分级验收](https://github.com/nexu-io/opengame/blob/8b497f8fa76efedcfa763bd20bb793b12366e5a9/skills/openmotion-game/references/game-gates.md)|导出前预览与玩家拿到的文件不同，复杂任务需要更多观测点|journey 解包实际 game.zip。选择与风险相符的输入和设备，验证错误分支，沿用 [现有适配记录](../../runtime/README.md)|不用远程导出、调试写接口或资源数量硬阈值|
|Agent Sprite Forge [动作规划](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/animation-planning.md) · [验证记录](https://github.com/0x0funky/agent-sprite-forge/blob/b04eff2879d7197150dc0cc62ced638d3f0ddeb8/docs/validation-2026-12-27.md)|单张静止脚标不反映动作|声明动作主体、触发、提示，保存动作前、响应、恢复三帧。用青蛙起跳和邮差落地验证。保留静态坐标的测量范围|不规定所有项目固定帧数，不把像素变化当表演质量|
|Game-Anything [Game-Anything](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/integrations/skills/ga-domain/workflow.md) · [机制样例](https://github.com/HKUDS/Game-Anything/blob/5480b6f9c67433d12b86ebfa988332752b3763cc/harness/cli/lib/creation/mechanics.mjs) · [商店营销](https://github.com/HKUDS/Game-Anything/blob/main/integrations/roles/roles/store-marketing.md)|玩家决策和实际后果可能被题材文字代替|同一起点比较不同路线，把关键输入和可见结果关联。既有 promo 使用真实回放帧。见 evals/probes.mjs 和 evals/journeys.mjs|不复制题材和角色，不自动上传商店|
|[ohmygame](https://github.com/WhiteTowerAI/ohmygame/blob/bca5b5eb990106d64c559097904ae5123c73276c/sdk/game-sdk/src/playtest.ts) · 试玩桥接|给调试器的状态不等于玩家反馈|保留简短只读状态，同时单独核验视口控件和截图|不向成品注入外部控制桥|
|[Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios/blob/abc0de79d6ceb0b5d7aa693945849b3937afbe6a/.claude/skills/prototype/SKILL.md) · 原型工作流|完整场景做好才讨论风格，成本过高|一次原型回答一个设计问题，quality directions 可以在打包前比较两个关键瞬间|不让已委托的创作卡在多次确认|
|[agentic-gamedev-skills](https://github.com/abagames/agentic-gamedev-skills/blob/85d072d6237d8b4531fcdb31ca6fe3d413d11200/.agents/skills/exploring-game-design-space/references/search-guards.md) · 搜索约束|唯一解、捷径、无解容易混为一谈|design 分离最短路径数量、绕过必要动作、盲操作和撤回成本。见 tests/field.test.js|依赖提供的规则图。沙盒用表达差异，不强加通关指标|
|[awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/07bce98d05ba2a91b191a1e5fc543d9ea53dc6d1/skills/web-engines/web-game-playtest/scripts/playtest.mjs) · 浏览器脚本|手写浏览器路径无法移植|复用现有 Chrome 和 Playwright Core，在隔离上下文执行 JSON 路线，留存布局失败截图|受控时钟只描述输入顺序，不能推断真机帧率|
|[Claude Game Playtest Skills](https://github.com/jrejaud/claude-game-playtest-skills) · 项目说明|单次点击遗漏按住、中断和设备切换|用 touchCancel 后紧接键盘发射，横竖屏选择不同的目标控件|不在 Skill 目录下载浏览器，不采集真人录屏|
|[douyin-station-game](https://github.com/Starry-cz/douyin-station-game/blob/93800d6bd8dfec44e9c17d8e8bd8160466c18a71/skills/douyin-station-game/references/workflow.md) · 关卡与制作流程|只描述最后的成功，缺少失误后的恢复|记录初期与后期选择、撤回或重开数量。玩家看不懂时追溯最后一步可行选择|不绑定特定平台、推荐流或时长|
|[yandex-games-skill](https://github.com/Ayubjon/yandex-games-skill/blob/e3fcd6c57b37d0bde53636a43f202119fca2d4db/scripts/check_release.py) · 发包预检|调试构件可能混入下载物|保留离线扫描和许可检查，工具记录只在本地 .playx 中，验证最终入口|不增加第三方 SDK 或渠道假设|
|[GameFactory-3A · GameBench 技术报告](https://github.com/OpenDCAI/GameFactory-3A/blob/b185ac5bc627fb5ebd0d4588a3d39b9c056bd8c5/docs/papers/GameFactory3A-GameBench.md)|白盒能过、资产漂亮、合成后体验好是不同问题|分看机制、视觉草稿、交付后操作。允许多次同类证据并保留反例|没有跑外部基准、模型评分或真人打分|

## 旧材料与复查入口

OpenGame 早期讨论曾引用 [项目入口](https://github.com/nexu-io/opengame/blob/eeb8410d720399c8096c479cefb84cf4923357a7/README.md)、[主 Skill](https://github.com/nexu-io/opengame/blob/eeb8410d720399c8096c479cefb84cf4923357a7/skills/opengame/SKILL.md)、[制作模块](https://github.com/nexu-io/opengame/tree/eeb8410d720399c8096c479cefb84cf4923357a7/skills/openmotion-game)、[发布包](https://github.com/nexu-io/opengame/blob/eeb8410d720399c8096c479cefb84cf4923357a7/studio/src/super-agent/gamePublish/gamePackage.ts) 和 [渠道说明](https://github.com/nexu-io/opengame/blob/eeb8410d720399c8096c479cefb84cf4923357a7/skills/openmotion-game/references/taptap-h5-publish.md)。补录这些旧版本便于追溯，当前代码沿革以具体文件和提交为准。

动作与关卡的复现入口是 npm run eval:journeys。两款游戏均用原始规则计算出图，关卡图由维护者代码生成，浏览器用独立输入复核具体路线。邮差按 0 到 60 拍的每种蓄力作为独立选择。荷塘以路径前缀为状态，单步撤回作为恢复边，未把快速返回分叉点的快捷键计入撤回成本。原先假设云层邮差切换横屏后仍有竖屏按钮，实测失败。依据 shell.html 的响应式规则，横屏改查画布、语言和音效，保留竖屏按住和重开检查。

## 未来采用规则

对新的外部项目先记录可复现链接、许可证、适用问题、未采用部分与维护成本。只有经本地验证并在另一种作品上复用的方法才升级为默认路径。模型调用、设备运行和真人观察单独说明。按项目收录不代表推荐安装或已验证最新版本。
