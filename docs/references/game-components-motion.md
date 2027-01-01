# 游戏组件与动效制作取舍

2026-12-31 · [路遥的组件与竞速提示](https://x.com/JamesDa55049936/status/2138417351460864376)、[Carrera 的单文件案例](https://x.com/0xCarrera/status/2138022361802702867) 所链的 GitHub 地址去重后完全相同。原参考库专题正文中按仓库 URL 命中 Three.js，另有 Babylon.js、PlayCanvas 的官方文档，未形成完整清单。第三条 [wood 的动效指南](https://x.com/woodxbt/status/2135151437453631831) 讨论制作方法。作者的星数、模型宣传和效果比较不作为选型证据。

各项的最后结论见[试接结果](#试接结果)。

## 20 个上游项目

逐项核对上游仓库元数据及 README 相关段落，未逐个安装实测。下列许可是检索线索，批准引入前仍需固定版本，核查依赖、素材和分发范围。试验指可在真实需求出现时隔离验证，不是新增默认依赖。自研只取方法，用自有代码与资产独立实现。既有技术决策见[渲染与引擎](renderer-decisions.md)。

|项目|许可线索|决策|可验证的取舍|
|---|---|---|---|
|[pmndrs/postprocessing](https://github.com/pmndrs/postprocessing)|Zlib|试验|Three.js 隔离试单个辉光通道，和预烘焙素材同机对比。检查低端关闭效果后仍能辨认目标。|
|[patriciogonzalezvivo/lygia](https://github.com/patriciogonzalezvivo/lygia)|Prosperity / Patron|跟踪|着色器按功能分块的思路值得学习。存在双许可，未确认具体分发授权前不带入代码。|
|[00vchannel/00GameDevs-VFX-Library](https://github.com/00vchannel/00GameDevs-VFX-Library)|MIT|试验|只试一个命中或水花效果，接游戏时钟。检查材质释放、缩减动效与着色器兼容，避免全库加载。|
|[PavelDoGreat/WebGL-Fluid-Simulation](https://github.com/PavelDoGreat/WebGL-Fluid-Simulation)|MIT|自研|学习速度场与拖尾的关系。先用低分辨率扰动和粒子实现局部反馈，对比触控延迟和降级开销。|
|[mxgmn/WaveFunctionCollapse](https://github.com/mxgmn/WaveFunctionCollapse)|MIT 仅代码|自研|从自有瓦片提取邻接约束，固定随机种子，生成后求解可达性。失败有重试上限与保底地图。样图和瓦片不随代码授权。|
|[dgreenheck/ez-tree](https://github.com/dgreenheck/ez-tree)|MIT|试验|制作期按种子生成树木再烘焙。单独核查树叶纹理来源、三角面和透明覆盖，避免把生成器装进玩家包。|
|[ZyFou/ProceduralTerrains](https://github.com/ZyFou/ProceduralTerrains)|MIT|自研|学习分块与远近细节切换，先试一段漫游路线，检查边界裂缝和镜头转向时的卡顿。|
|[sparkjsdev/spark](https://github.com/sparkjsdev/spark)|MIT|跟踪|高斯泼溅只在有授权的实景重建需求时评估。设备、数据量和离线资源是前置条件。|
|[mrdoob/three.js](https://github.com/mrdoob/three.js)|MIT|沿用|维持真实三维生产路径，一个场景时钟、一套模型导入与许可。独立 Skill 不承诺自带完整建模工具链。|
|[BabylonJS/Babylon.js](https://github.com/BabylonJS/Babylon.js)|Apache-2.0|跟踪|对照材质、调试与编辑器体验。已有 Three.js 路线，不引入另一套引擎。|
|[playcanvas/engine](https://github.com/playcanvas/engine)|MIT|跟踪|学习可视化编辑和资源组织。先验证有无无法通过现有 Studio 解决的需求。|
|[KilledByAPixel/LittleJS](https://github.com/KilledByAPixel/LittleJS)|MIT|自研|研究小型示例的启动路径、按需模块与调试隔离，减少新游戏空模板成本，不替换 Phaser。|
|[phoboslab/q1k3](https://github.com/phoboslab/q1k3)|MIT|自研|研究极小包的程序化表现与空间音效取舍，使用原创素材和关卡验证体积。不得复用作品关卡或受保护资产。|
|[dimforge/rapier](https://github.com/dimforge/rapier)|Apache-2.0|跟踪|已有 Arcade 无法表达旋转刚体或关节时再试。另核对 JS 绑定、WASM 打包、首帧和确定性，禁止双物理世界。|
|[yomotsu/camera-controls](https://github.com/yomotsu/camera-controls)|MIT|试验|对照现有 Three.js 镜头，实测环绕、阻尼、边界与触控取消。只允许一个输入所有者。|
|[KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX)|MIT|试验|先用现有 Soundscape 复现。缺口明确时隔离比较单个合成音效，核对音量、首触解锁、静音和导出。|
|[juliangarnier/anime](https://github.com/juliangarnier/anime)|MIT|自研|学习交错与缓动编排，转换成既有时间轴上的动作事件。禁止另启独立动画时钟。|
|[yoannmoinet/nipplejs](https://github.com/yoannmoinet/nipplejs)|MIT|自研|复用现有输入层，实现死区、触点归属和取消回中。检查双指、旋转、失焦与重新开始。|
|[dmotz/trystero](https://github.com/dmotz/trystero)|MIT|跟踪|联机涉及信令和网络，单独在线产品再评估。不可改变默认离线包的网络策略。|
|[richardtallent/vite-plugin-singlefile](https://github.com/richardtallent/vite-plugin-singlefile)|MIT|自研|借鉴资源内联和构建产物检查，扩展现有 esbuild 封包回归。覆盖字体、音频、动态路径，不新增构建器。|

[LYGIA 授权说明](https://lygia.xyz/license)需单独核查。[WFC 的许可](https://github.com/mxgmn/WaveFunctionCollapse/blob/master/LICENSE)末尾排除示例图与瓦片。Trystero 涉及网络信令。不能据帖子中的免费或无服务器宣传批准离线分发。

## 提示词与制作方式

[七个按需短指令](../../skills/playx-anything/references/production-prompts.md)以原创措辞提炼，不自动启动多个 Agent，不把 20 项清单塞进普通游戏上下文。

- 路遥给出了“场景、效果、设备、自测、交付”的组合。改为先用现有能力做一段关键动作，实测不足才隔离验证一个库。水上竞速示例可先验证转弯时水花、计时和镜头是否可读，再决定是否需要刚体。
- Carrera 的一句话创意与单 HTML 交付适合作为起点。保留可编辑源码。分享离线文件不要求在线联机。
- wood 的导演、动画、建模、摄影灯光、声音、剪辑、复核是七种职责。把目标与转折写成一句话，让动作、镜头、音效和宣发共用事件。角色动作看预备、接触、恢复三帧，建模看同机位对照。预告先看最早出现的有效动作，再检查转折和最后一帧。停顿、循环和静音按意图判断。固定焦距、节奏和弹性参数仅适用于个别作品。
- 内部试运行时，蓝晒拼图用相同的落印事件触发反馈，取三个真实回放时刻剪片。检查小屏发现按钮被裁，修正后复测。短片无声，不能据此认定玩家听感已验证。没有额外接入上述候选库。

## 试接结果

2027-01-01 · [Issue #2](https://github.com/BuilderX-Club/PlayX-Anything/issues/2) 的 P1。五个候选都在仓库外试，一次一项，用同一画面或同一输入和现有实现对照。Three.js 固定为 0.172.0，Mac（Apple M6）上的 Chrome。**五项都不引入**，没有新增依赖。

|候选与版本|对照|结果|为什么不用|
|---|---|---|---|
|postprocessing 6.39.7，单个辉光|《月下开花》原画面|每帧显卡 2.1 → 4.2 毫秒，成品多 62 KB|月亮多一圈很淡的光，月面纹理变白。自己写颜色的着色器都要改，否则整片天空发白。现有光晕画在天空着色器里|
|00GameDevs-VFX-Library `43f679e`，翻浪|自写约 25 行着色器的水花|一个特效打包后 512 KB。按默认参数，接触 0.3 秒后还看不见，0.6 秒时才出现|库里没有单次水花，最接近的是翻浪。官方要求 Three.js ≥0.186。自写的当帧就有水珠和波纹，同一 tick 画面也一致|
|ez-tree 1.1.0|《碧野》的树，源码共 21 KB|一棵橡树 6,800–13,800 面，导出 2.2–2.7 MB。生成器本身 4 MB|树叶贴图[来源未说明](https://github.com/dgreenheck/ez-tree/issues/30)，其中一张疑似来自商品页。需要写实树木时，可在制作期只用它的枝干，树叶换成自有贴图|
|camera-controls 3.1.2|`playx/walk` 的输入|打包 45 KB，后者整个模块 5 KB|系统取消触摸后，镜头还会自己转约 30°，现有实现当场停住。两者同时监听画布，一次拖动转了两个镜头。遇墙缩短镜头这一点，两部三维作品都已有|
|ZzFX 1.4.0|`playx/soundscape`|打包 1.7 KB，后者 2.3 KB|金币和跳跃两种音效用现有模块也能写出同样的音高走向。它默认随机变调，载入时就建音频上下文，没有静音、暂停和收尾|

听感没有由人比较，声音只比了时长、响度和过零次数。没有在手机上测。

八个只学方法的项目，逐项核对现有实现：

|项目|方法|现状|
|---|---|---|
|nipplejs|死区、触点归属、取消回中|已有。`playx/walk` 和 `playx/feel`，真实触摸测试覆盖双指、滑出、取消、失焦和按住时转屏|
|Anime.js|错峰与缓动编排|已有。`playx/feel` 用一个事件带动画面、镜头和声音，跟主时钟|
|vite-plugin-singlefile|资源内联|补了缺口。以前不能导入字体和 mp3，现在与图片、WAV 一样打进成品。写成文字的路径会在验收时报错|
|LittleJS|轻启动|已有。空白工程 686 tokens|
|Q1K3|程序化表现|已有。Canvas 作品《日冕滑板》整包 48 KB|
|ProceduralTerrains|分块与远近细节|已有同类做法。《碧野》的草只有两小片，跟着镜头移动。场景上限 24 MB，还没有作品需要分块地形|
|WaveFunctionCollapse|约束与可达性|没有缺口。目前的关卡都是手工设计，《苔灯夜渡》的求解器保证每步都有解。等有作品需要随机地图再做|
|WebGL-Fluid-Simulation|拖尾|没有缺口。没有作品需要流体|

只跟踪的六项（Babylon.js、PlayCanvas、spark、rapier、trystero、LYGIA）都没有进入依赖。LYGIA 的双许可和 WFC 示例素材的例外见上文。
