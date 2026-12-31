# 第二轮引擎验证 · 双客经营与瓦片探索

2026-12-31，PlayX 0.8.0-rc.8。承接[第一轮对照](engine-field-trials.md)。本轮两个题材各做一个候选实现和一个 Phaser 对照，共四份成品。所有引擎依赖和适配均在独立实验工程 PlayX-Engine-Trials/round2。正式 Skill 依赖保持不变。

## 给 Agent 的选型建议

- 一般 2D 继续沿用 Phaser 4.3.0。已有项目优先继承原引擎。新项目使用 TypeScript、ESM，一个输入入口、一个渲染器、一份玩法状态、一个主时钟。
- 存在明确的 Pixi 插件复用需求，或多种行为组件需要独立组合时，先做 Eva.js 2.0.2 + PixiJS 8.24.0 小样。先核验插件能否离线加载、销毁重建是否干净。仅有很多精灵不足以触发换引擎。
- 有地图数据导入、碰撞形状或相机特殊需求时，可试 melonJS 20.25.1。规则网格两版均可完成。若要扩大支持，先以创作者实际使用的 Tiled 地图验证对象层、非矩形碰撞和移动中的相机。不要将网格通关外推成连续物理已经验证。
- 仅在设备、视觉、编辑方式或成本受影响时请创作者取舍。未验证的配置先隔离。推广前仍须通过独立安装、可编辑交接、真机、离线回放、宣发与授权发布演练。

## 开源设计如何落地

[Eva 组件及系统](https://github.com/eva-engine/eva.js/blob/v2/CLAUDE.md) 和 [Pixi Open Games](https://github.com/pixijs/open-games/blob/main/puzzling-potions/src/main.ts) 提供了两种职责划分。面馆共用菜谱和计分逻辑。Eva 的 GuestSystem、Service、Plating 分别管理顾客、变换、显示，RendererSystem 承载 Pixi 精灵。Phaser 走场景和显示列表。两版各有两位同时在场的客人，三批六碗，71 个显示对象。额外 500 个只做动画，不执行顾客决策。

[melonJS 渲染接口](https://github.com/melonjs/melonJS/wiki/Rendering-API) 与 [Phaser 瓦片地图](https://phaser.io/oss/docs/phaser/concepts/tilemaps) 用于同一张 21 × 15 地图。前者创建 TileLayer，将墙合并为静态矩形，queryAABB 检测目标，viewport.moveTo 控制边界内跟随。后者使用原生瓦片层、[Arcade](https://phaser.io/oss/docs/phaser/concepts/physics/arcade) 探针过滤可碰撞格，startFollow 跟随。均按 120 ms 插值行走。没有测试外部地图文件加载。

沿用 [Agent Game Forge](https://github.com/0x0funky/agent-game-forge/blob/96c8e15e450fc6fa4c96c60d1ddef41b0df43276/apps/daemon/src/templates/conventions/runtime-patterns.md) 的运行约定和 [Agent Sprite Forge](https://github.com/0x0funky/agent-sprite-forge/blob/b04eff2879d7197150dc0cc62ced638d3f0ddeb8/skills/generate2dsprite/references/engine-export.md) 的资源映射思路。共享素材、锚点和输入，保留各引擎的原生实现。未引入这两个项目的运行依赖。引擎许可随 HTML 内嵌。离线构建适配依赖固定版本，限制网络加载，升级需复查。npm ci 显示 Eva 通过 sprite-timeline 和 babel-runtime 间接安装已弃用的 core-js 2.6.12。本次 esbuild 输入清单未包含它。

## 本机观测

macOS arm64，Chrome 159 无头离线，1200 × 800。每项预热一轮，计五轮，每轮新建上下文，舍弃开始的 12 个间隔，再采 102 个。地图修正后单独重测两版。就绪从导航到 ready 后两个 RAF。回调耗时为页面 RAF 内的累计墙钟时间，不含完整 GPU 成本。帧间隔按 510 个样本统计。单位为毫秒。后端不同，短窗口不代表低端手机或持续运行表现。

|场景|后端|就绪中位|帧间隔 P95|回调中位|回调 P95|超过 25 ms|ZIP 字节|
|---|---|---:|---:|---:|---:|---:|---:|
|cafe-eva|webgl2|243.5|16.8|0.2|0.4|0|1257883|
|cafe-phaser|webgl|328|16.8|0.2|0.3|0|1457118|
|cafe-eva+|webgl2|290.1|16.7|0.6|0.9|0|1257883|
|cafe-phaser+|webgl|310.4|16.8|0.3|0.4|0|1457118|
|explore-melon|webgl2|129.6|16.7|0.3|1.6|0|381712|
|explore-phaser|webgl|167.4|16.8|0.3|1.4|1|390839|

## 验收与复查

- PlayX 封包后面馆两版各 65 步，含错误、撤回与 46 枚结算。共用规则枚举显示，第二或第三批续茶能拿 46 枚，不续茶最高 44 枚。遗迹两版各 114 步，含撞墙、收集、重开。按坐标和已收集集合做广度优先搜索，最短 39 步。独立搜索复用同一份地图和菜谱，不能排除原始设计自身的错误。
- 四个 ZIP 追加纯触控通关，390 × 844 → 844 × 390 → 390 × 844。面馆两版均 44 枚保留一次茶，遗迹两版均 39 步零碰撞。Canvas 降级只复验开局、操作、重置和布局。所有发布回放网络尝试均为零。重新安装缓存依赖后四个 HTML、ZIP 字节一致。物料哈希与报告一致。Eva 和 melonJS 配实机录制片段，两个对照版配截图轮播。
- 截图用 pixelmatch 0.1 阈值比较全画面。面馆五帧差异最高 0.021%，遗迹六帧最高 0.397%。遗迹撞墙帧原为 7.901%，共享层的 Web Animations 震屏独立计时。改成按各引擎更新步长推进后降到 0.360%。建议 Skill 验收时把震屏、闪白、镜头等反馈也交给主时钟。至少保留动作前、中、恢复截图，发现差异先查时钟、坐标、裁剪和采样。占比低也要目检角色局部。
- 面馆加号组仅测额外 500 个对象。Eva 回调 P95 从 0.4 升到 0.9 ms，Phaser 从 0.3 升到 0.4 ms。在所测负载下没有足够证据为吞吐量引入另一个引擎。四份作品均为工程验证样本，未作真机续航、长期稳定、独立玩家盲测或真实云端发布。
