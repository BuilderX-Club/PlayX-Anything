# PlayX 按场景选引擎与 Phaser 4.3 专题

2026-12-31 · 本地候选 0.8.0-rc.8。范围为开发知识、选型建议、只读代码检查与隔离实验。没有切换作品引擎，也没有新增生产依赖。

## 当前决策与上下文预算

主引擎保留两个。Phaser 4.3 负责新建二维，Three.js 负责真实空间与模型。Canvas Stage 是单手势玩具的轻量实现，不单设一条引擎学习路径。已有作品沿用原栈。普通创作不安装候选、不做横评、不生成选型文件、不要求创作者选框架。技术约束确定且能在现有路径满足时，直接实现。

[第一轮通用样例](engine-field-trials.md)和[第二轮经营与探索](engine-round2.md)支持把 Eva.js 与 melonJS 保留为隔离候选。前者仅在有明确 Pixi 组件复用收益时试验，后者优先验证实际地图编辑与碰撞需求。PixiJS 原生长期跟踪。场景出现粒子、地图或大量角色，本身不足以重新选型。先复现默认实现的具体限制。创作者明确指定其他引擎时保留其意图并说明适配范围。升级为主路径需有不同题材的增益证据、可维护适配、安装、编辑、实机和统一交付验证。单个样例启动更快不够。

普通新建二维的首次阅读仅需 SKILL.md 与 references/start.md。此前起步内容是 references/build.md 中的 TypeScript starter 小节。以 o200k_base 对 UTF-8 文本分段计数，入口从 2,824 降到 1,159 tokens，启动小节 512，合计 1,671。[#2](https://github.com/BuilderX-Club/PlayX-Anything/issues/2) 首批改动把示例说明移出启动小节，入口为 1,185，启动小节 307，合计 1,492，目标不超过 1,500。[干净会话对照](../../evals/abc/results.md)显示会话会整篇读 build.md，按小节计数低估了实际阅读量，所以起步内容现为独立的 references/start.md，命令细节移到 `playx <command> --help`。Node 测试以入口 6,100 字节和两个文件合计 7,400 字节作体积预警门禁，字节不能精确换算 token。改动文档后用同一编码器复测。2026-12-31 三维路线也照此拆出 references/three.md，不再指向 build.md：二维入口仍为 1,500，三维首次阅读从 6,185 降到 2,533 tokens，由 5,200 字节的同类门禁看守。已有 Phaser 专题库保留在本地，仅在遇到具体 API 问题时读匹配段落。宣发与验收在交付阶段按需读取。

这组数据仅衡量指引文本。若要衡量整局成本，在同一模型、同一任务和同一验收条件下，另记首次可玩与最终交付的未缓存输入、缓存输入、输出、工具返回、图像用量、返工次数和通过情况。避免将已计入输入的工具返回重复相加。无宿主计量时标为未测。用 [eval:cost](../../evals/README.md#creation-cost--创作成本) 分阶段汇总。不得为省上下文跳过真实输入、对照结果、重置和离线交付验证。

## 决策顺序

先看已有作品和创作者已经确认的约束，再看玩家必须完成的动作、目标设备和交付方式。一般二维游戏默认 Phaser，独立轻交互可选 Canvas，真三维保留 Three.js。已存在的 Pixi 项目优先沿用。先从已有需求判断玩家可观察到的差异。创作者说想要更漂亮的光晕时，先比较预绘效果和 WebGL 滤镜。要求复用一个具体 Pixi 插件时，才需要验证 Pixi 版本和接入成本。

|场景|基线选择|什么情况值得重新决定|
|---|---|---|
|平台跳跃、碰撞、镜头跟随|Phaser Arcade|必须旋转的多边形刚体、约束链，或无法达到目标性能|
|动态插画、棋盘、回合经营|新游戏默认 Phaser|设计强依赖 Pixi 插件、目标设备大量对象达不到帧预算|
|编辑器或独立视觉预览|可单独实验 Pixi，试玩仍以实际游戏为准|同一套资源、视口、坐标和动作在两个视图不一致|
|城市漫游、骨骼生物、真实三维深度|Three.js|是否需要真正绕到物体背后，还是用插画层次便可完成|
|已有游戏的角色返修|保留已有引擎、规则与机位|仅在原能力无法达到用户明确要求时讨论迁移|

只有影响玩法、设备覆盖、成本或编辑能力且尚未授权取舍时，给用户一条推荐和一个可比较的备选。日常以项目入口和锁定依赖为准，仅在交接时补记例外约束。一个作品默认只有一个主时钟、输入所有者、物理系统和渲染器。多框架共存先用不同作品边界验证。

可选的事实检查见 [engines.md](../../skills/playx-anything/references/engines.md)。该工具只使用 Agent 经核对后提供的事实，不自动读取需求或授权迁移。它给出保留、常规路径、实验、待核实或需权衡。用户委托决策时先检查默认实现是否满足需求。仅评审时不修改作品。

## 33 项知识如何进入 PlayX

[官方 4.3.0 发布说明](https://phaser.io/download/release/v4.3.0/changelog) · [官方 Skills](https://github.com/phaserjs/skills) · [随包来源](https://github.com/phaserjs/phaser/tree/v4.3.0/skills) · [MIT 许可](../../skills/playx-anything/references/phaser/LICENSE.txt)

从锁定的 Phaser npm 包抽取 33 份正文和自定义渲染附表，移除宿主发现元数据，改写内部链接。PlayX 仍只有一个 SKILL.md。各主题给出适配建议、核验动作与上游来源。官方原例包含外部加载、Matter 与 World3D 等用法，须先读 [本地构建规则](../../skills/playx-anything/references/phaser.md)。

|分类|数量|使用方式|
|---|---:|---|
|core|18|基础规则与常规 2D 能力。具体效果仍须检查渲染后端|
|adapt|7|资源导入、输入、音频、计时、动画、字体等按离线环境适配|
|webgl|4|光照、滤镜、遮罩、自定义渲染需识别后端并处理降级|
|reference|2|用于版本迁移和新特性查询|
|excluded|2|Matter 与 World3D 只作上游参考，现有离线构建不含这两个子系统|

用下列命令在仓库或配套 CLI 中查询。独立安装只需把 playx phaser 替换为 node "$S/scripts/phaser.mjs" 即可离线列举、路由和阅读。audit 需要完整 CLI。

```sh
playx phaser list
playx phaser route "长按蓄力跳起 镜头跟随 发光 没有WebGL也能玩"
playx phaser read physics-arcade "Platformer patterns"
playx phaser read filters-and-postfx Padding
playx phaser audit examples/cloud-post/game.ts
playx quality engine facts.json
```

audit 只读取 TypeScript 引用关系和类型。实际类型属于 Phaser 才提示。排除项或类型错误时返回非零，普通提醒只供复核。无法覆盖动态调用、所有配置组合和真实设备。它不代替原来的静态扫描、封包、浏览器回放或玩家试玩。四份源码抽查中，云层邮差、苔灯夜渡未触发已知问题；借秒大盗与雨巷面馆均有 Tween 时钟提醒，含公共辅助模块。提醒与已确认缺陷分开处理。

维护时先检查引擎版本、许可、裁剪项和各主题变化。修改 topics.tsv 后运行 npm run phaser:sync，复核差异。npm run phaser:check 也已接入 build:tools，检查版本、完整性、来源、链接和附表。不要直接编辑派生的官方正文。开发资料不写入玩家 HTML。

## Forge 的实际做法

- [Agent Game Forge 生成约定](https://github.com/0x0funky/agent-game-forge/blob/96c8e15e450fc6fa4c96c60d1ddef41b0df43276/apps/daemon/src/templates/conventions/runtime-patterns.md#L5-L30) 要求 Web 模板用原生 JS 与 Canvas 2D。[场景模型](https://github.com/0x0funky/agent-game-forge/blob/96c8e15e450fc6fa4c96c60d1ddef41b0df43276/packages/contracts/src/scene.ts#L204-L249) 供编辑器和 Agent 共用。[路线图](https://github.com/0x0funky/agent-game-forge/blob/96c8e15e450fc6fa4c96c60d1ddef41b0df43276/docs/roadmap.md#L29-L51) 谈到 Phaser 3 的验证计划，[架构文档](https://github.com/0x0funky/agent-game-forge/blob/96c8e15e450fc6fa4c96c60d1ddef41b0df43276/docs/architecture.md#L118-L133) 提及后续引擎适配。没有证据表明这份模板同时运行 Phaser 和 Pixi。项目 Apache-2.0。本轮借鉴[按任务选取约定](https://github.com/0x0funky/agent-game-forge/blob/96c8e15e450fc6fa4c96c60d1ddef41b0df43276/apps/daemon/src/templates/conventions.ts#L19-L62)。
- Agent Sprite Forge 1.2.1 的[横版渲染](https://github.com/0x0funky/agent-sprite-forge/blob/b04eff2879d7197150dc0cc62ced638d3f0ddeb8/skills/generate2dmap/assets/side-page/draw.js)与[俯视模板](https://github.com/0x0funky/agent-sprite-forge/blob/b04eff2879d7197150dc0cc62ced638d3f0ddeb8/skills/generate2dmap/assets/top-page/draw.js#L45-L90) 直接使用 WebGL2 和专门的着色器。它的[素材导出约定](https://github.com/0x0funky/agent-sprite-forge/blob/b04eff2879d7197150dc0cc62ced638d3f0ddeb8/skills/generate2dsprite/references/engine-export.md#L75-L105)把锚点映射到 Phaser 的 setOrigin 和 Pixi 的 anchor.set，文首说明尚未实测引擎导入。继续沿用[现有 MIT 时间轴](../../runtime/README.md)，重用动作数据无需双引擎。

## 备选与适用条件

|候选|看中的能力|限制与取舍|
|---|---|---|
|[Eva.js](https://github.com/eva-engine/eva.js) · MIT|ECS、场景、交互和插件。[2.0.2 适配器](https://registry.npmjs.org/@eva/plugin-renderer/2.0.2) 接受 Pixi ^8.17.0|已在隔离目录解析到同一份 Pixi 8.24.0。相机等插件要逐项核稳定版本，不把 beta 功能算进稳定包|
|[Dill Pixel](https://docs.dillpixel.io/guides/introduction/) · MIT|[多种物理方案](https://docs.dillpixel.io/fundamentals/physics/overview/)、场景和输入，功能组合接近 Phaser|[6.2.3](https://registry.npmjs.org/dill-pixel/6.2.3) 精确固定 Pixi 8.10.2，构建及升级耦合较强|
|[CanvasEngine](https://github.com/RSamaium/CanvasEngine) · MIT|响应式交互和经营类界面|[2.7.1](https://registry.npmjs.org/canvasengine/2.7.1) 支持 Pixi ^8.19.0，要评估 .ce 与 Vite 的成本|
|[Pixi 创建模板](https://github.com/pixijs/create-pixi) 与 [Open Games](https://github.com/pixijs/open-games)|学习游戏入口、视图导航与资源组织|案例和脚手架无法直接替代全部游戏子系统|
|[WhiskerWeb](https://github.com/Slynchy/whiskerweb/blob/1a7b05c98a8b64f1bc5c225d2644431a395f5107/build/trim.js) · MIT|按构建裁剪项提示 API 误用|借鉴检查思路，不增加引擎或 beta 3D 依赖|
|[mwg](https://github.com/datamoc/mwg/blob/6d2fe85cb5b2d14812b324906bfb741d05902131/tools/emit-page.mjs) · MPL-2.0|离线整页交付与格子规则|保留 PlayX 现有 CSP，不照搬外部默认值|
|[Gamelabs.js](https://github.com/gamebyte-ai/gamelabs.js/tree/baf124ffa176650c223d087dc1097eb4bf15cec5) · MIT|控制器与显示分离，Three 世界与 Pixi HUD|评估已有 Three.js 版本与 peer 依赖差异|
|[melonJS](https://github.com/melonjs/melonJS) · MIT|[20.25.1](https://registry.npmjs.org/melonjs/20.25.1) 包含 28 个 Agent Skills，支持 WebGPU、WebGL2、Canvas、物理、地图、GPU 实例化|独立渲染器，未证明兼容 Pixi 插件。渲染上限需同素材同设备对照|
|[PlayCanvas](https://developer.playcanvas.com/user-manual/graphics/)、[Babylon.js](https://www.babylonjs.com/specifications/)、[Cocos](https://github.com/cocos/cocos-engine)、[Godot Web](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html)|大型三维、材质和编辑器能力|与现有 Three.js 重叠或需多文件、独立工具链。没有同负载实测，不能说整体优于 Pixi|

## 两种实验的证据边界

1. 之前《雨巷面馆》采用相同规则和素材的实验，Phaser、适配后的 Pixi 和双 Canvas 版各通过 54 步离线回放。混合版使用两个上下文，需同步缩放和输入。官方提供 [Phaser Extern](https://phaser.io/oss/docs/phaser/concepts/gameobjects/extern) 及 [Pixi 与其他库共享上下文的说明](https://pixijs.com/8.x/guides/third-party/mixing-three-and-pixi)，两个引擎共享 WebGL 在这里没有实测。
2. 本轮仅在隔离目录用 esbuild 0.25.12 打包浏览器 IIFE，保留全部导出、minify、目标 ES2021、空画布壳，再用未修改的 src/core.js inspect。Eva 2.0.2 加 renderer 2.0.2、Pixi 8.24.0、melonJS 20.25.1 的常规包均未通过该静态检查。前两者命中 fetch、Worker 与 location，后者命中 XHR、open 和 fetch。静态命中包含潜在误报，不等于实际联网，也不能用包体比较画质与帧率。未运行这些候选的完整游戏或真机性能评测。
3. 生产接入须先通过无外部请求、同刻度动作、移动端恢复、源码重建、许可证与设备预算。先比较一个能说明差异的片段，再决定是否扩大维护范围。

## 组件复用清单

[20 个游戏开发项目与动效短指令](game-components-motion.md)按沿用、隔离试验、自研和跟踪分组。普通游戏不读取研究清单。
