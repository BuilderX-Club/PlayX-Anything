# 选型实验 · 鲸落拾光与月檐飞信

2026-12-31 · PlayX 0.8.0-rc.8。两个独立题材分别用三种引擎构建，共六份单文件。实验工程单独保存于 PlayX-Engine-Trials，未引入正式运行时。以下为实测与工程判断，未宣称跨设备性能排名。

## 推荐

保留 Phaser 的通用制作路径。将 Eva 与 melonJS 保留为可复现的实验配置。若项目必须复用 PixiJS 插件或对象天然适合独立组件，优先用 Eva 做代表性场景。若确有 GPU 后端、地图、物理整合诉求，用 melonJS 做从地图到碰撞的第二次专项验证。不能因为两个小游戏启动快几十毫秒就迁移现有游戏。

## 从开源项目的长期选择推导实验

|上游证据|本次如何应用|何时重新选择|
|---|---|---|
|[Phaser Scene Systems](https://github.com/phaserjs/phaser/blob/v4.3.0/src/scene/Systems.js) 由引擎组织生命周期。[4.3 升级说明](https://phaser.io/download/release/v4.3.0/changelog) 与版本配套的 Skills 降低迁移歧义|两份基线沿用 PlayX 已有 4.3.0 Arcade 离线产物，以 Scene.update 驱动。精灵走原生显示列表|需要原生碰撞、相机和地图时优先沿用。升级时同时检查类型声明、知识和离线补丁|
|[Eva.js 仓库结构](https://github.com/eva-engine/eva.js/blob/v2/CLAUDE.md) 将系统、组件与渲染插件分开。[插件契约](https://registry.npmjs.org/@eva/plugin-renderer/2.0.2) 允许 Pixi 8.24.0|用 Game、GameObject、Transform、System 和 RendererSystem 接入 Pixi Sprite。共享图集绕开通用 URL 资源管理，保留一个 RAF 时间来源|要维护核心、渲染适配器、插件和 Pixi 的版本组合。升级先验证生命周期、Ticker、坐标变换及离线资源|
|[melonJS 渲染 API](https://github.com/melonjs/melonJS/wiki/Rendering-API) 和[迁移说明](https://github.com/melonjs/melonJS/wiki/Upgrade-Guide) 指出不同后端的能力界限与异步启动要求|20.25.1 先等 Application.init，使用 World、Sprite 和引擎更新事件。有 WebGL 2 时使用它，缺失时用 Canvas。更新坐标保留 z 并排好绘制次序|未来若要验证 WebGPU、地图和内置物理，须另外测试它们。本轮只测二维显示层和调度|
|[Pixi Open Games](https://github.com/pixijs/open-games/blob/main/puzzling-potions/src/main.ts) 将导航、资源预热、声音和场景组合在应用层|用同一套输入和资源、音效、回放复用游戏逻辑。每个交付文件只启动一个引擎|既有 Pixi 作品或插件需求明确时，先算接入成本，避免为通用 2D 额外运行第二个引擎|
|[Agent Game Forge 约定](https://github.com/0x0funky/agent-game-forge/blob/96c8e15e450fc6fa4c96c60d1ddef41b0df43276/apps/daemon/src/templates/conventions/runtime-patterns.md) 约束生成环境。[Agent Sprite Forge 导出](https://github.com/0x0funky/agent-sprite-forge/blob/b04eff2879d7197150dc0cc62ced638d3f0ddeb8/skills/generate2dsprite/references/engine-export.md) 单独处理锚点及引擎映射|保持一个权威状态。只切换显示对象和引擎驱动，同一题材均使用同一组角色图集、输入计划和收集判定|效果处理优先改局部素材和表现。不要把路线图当成已验证功能|
|[WhiskerWeb 裁剪逻辑](https://github.com/Slynchy/whiskerweb/blob/1a7b05c98a8b64f1bc5c225d2644431a395f5107/build/trim.js) 将功能裁剪放进构建流程|适配集中在 tools/offline.mjs、tools/pixi.mjs 和 Phaser 预构建物。锁定版本，源文本未命中时停止构建|不能复现构建、需要降低 CSP 限制或无法完成封包验收时撤回实验路径|

## 实测

每款依次为 Eva.js、melonJS、Phaser。HTML 与 ZIP 单位为十进制 MB，时间单位毫秒。

|作品|方案|HTML|ZIP|就绪中位数|范围|RAF P95|
|---|---|---:|---:|---:|---:|---:|
|鲸落拾光|Eva.js|1.592|0.935|275.3|265.4–306.9|16.7|
|鲸落拾光|melonJS|2.128|1.125|259.3|243.2–279.4|16.8|
|鲸落拾光|Phaser|2.405|1.134|300.8|294.8–314.0|16.7|
|月檐飞信|Eva.js|2.449|1.597|325.6|313.5–345.3|16.8|
|月檐飞信|melonJS|2.985|1.786|319.5|295.5–339.7|16.7|
|月檐飞信|Phaser|3.261|1.795|354.6|336.3–381.8|16.8|

本机 macOS arm64，Chrome 159 无头，1200 × 790，逻辑画面 1000 × 562。每种构建预热一次，交错六轮，每次新开离线上下文。就绪定义为导航起点至首次 ready 且完成初始化标记后两个 RAF。每轮前 8 个间隔不计，取接下来的 65 个，6 轮共 390 个。不能据此推断 GPU 用时、功耗和大型场景。Phaser AUTO 记录为 WebGL，另两种记录为 WebGL2，后端不同。降级试验用独立 Chrome 禁用 WebGL，确认六个画布均为 2D 且进入运行。没有测 WebGPU 或实体华为手机。

封包后每个版本执行相同题材的 111 步三关满收集和 7 步失败恢复，正式报告各记录 111 步及零网络尝试。三种移动端尺寸在暂停中切换后再以键盘接管。先前 melonJS 在更新二维坐标时 z 被重置，引发背景盖住角色，说明成功计分不能代替查看实机画面。另一次触屏后按空格会重复触发暂停，已处理焦点并复验。六个版本经干净安装重建，HTML 中间文件与封包后 ZIP 均逐字节匹配。

## 后续准入

两套参试引擎均为手工适配。Eva 核心与渲染插件 2.0.2、PixiJS 8.24.0、melonJS 20.25.1 和 Phaser 4.3.0 的主包均为 MIT，依赖按各自许可保留。Eva 去除外部 Assets、统一时间来源，并沿用已有 Pixi 离线适配和 CSP 静态同步。melonJS 删除 XHR 读取及两处外部加载分支。两条实验路径未加入正式 typed starter、引擎知识检查和源码自动归档流程。当前兼容性来自本地实验，未代替版本升级复测。

复现时解压源码包，按 README.md 执行。完整验收使用配套 PlayX 工作区，游戏单独游玩无需开发环境。长期实验建议用同一款有原生碰撞和镜头的关卡测试平台能力，同时用大量实体和滤镜负载评估真实设备预算。保留单游戏单引擎的默认约束。
