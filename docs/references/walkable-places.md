# 可走进的场景：从 Anime Meadow 学到什么

2026-12-30 · 只做了研究和仓库外的移植探针。没有新增依赖。下文“建议”中只采用了第 5 条，其余未动。

## 来源与许可

- [andrewtdiz/anime-meadow](https://github.com/andrewtdiz/anime-meadow/tree/2b8ebe1bd25abede1ca88bc25ca9e80ad8ca8ce7)，MIT © 2026 Andrew DiZenzo。单次提交，约 6,400 行 TypeScript 与 GLSL，另有 Python、Go 贴图与音效脚本。复用代码或素材须保留版权与许可声明。
- 运行环境是 [Clay Engine](https://clayengine.com)。[条款](https://clayengine.com/terms)为专有 EULA，可随作品分发其运行时，但引擎不开源。[构建文档](https://docs.clayengine.com/publish/build.html)列出桌面与移动原生目标，未提到网页导出。

## 这种表达是什么

地方本身就是作品。没有分数和胜负，玩家走动、环视，世界给出回应。

1. **一次转变。** 灰盒场地被一道波变成草地。所有部件都只问“波经过这里多久了”，一个时钟驱动揭幕（`src/reveal.ts`、`src/field/wave.ts`）。
2. **一套光。** 太阳方向、亮部色、暗部色和雾写在一处，草、树、石、山共用（`src/field/air.ts`）。
3. **画面由代码生成。** 一个部件一个文件，种树位置、树冠球体、颜色都是可改的数字，随机数固定种子。
4. **离线制作昂贵部分。** 石头模型由公式烘焙后提交，约五分钟一次。
5. **用画面验收。** 固定机位截图，揭幕过程逐帧截图（`tests/look.ts`、`tests/reveal.ts`）。其中的瞬移函数属于调试接口，PlayX 成品不能带。

本项目的[杏霞漫游](../../examples/canopy-lock/valley/README.md)是同类作品：Three.js、无胜负漫游、变色波。两者题材不同，可作为抽取公共能力的两个对照样本。

## 移植探针

用约一百行垫片代替 `clay`，打包为单个离线 HTML。需要补的差异：灰盒场地模型（Clay 构建时生成，未提交）、`lights: true` 材质的光照参数、阴影着色片段、GLSL 保留字 `cast`、顶点色声明。反向深度在固定的 Three.js 0.172 上画面全空，改回普通深度。

|项目|实测|
|---|---|
|单文件 HTML|18.5 MB：素材 17.7 MB，代码 0.84 MB。超过当时的读取上限 16 MB 和成品上限 8 MB|
|只做重新编码|贴图 6.39 → 3.37 MB（无损 WebP），音频 2.15 → 0.28 MB（AAC 64k），模型 4.70 MB（gzip 后 3.30）。转 base64 后估计仍约 12 MB|
|Apple M6 无头 Chrome，Metal|1280×720 与 390×844@3x 均为 16.7 ms 中位数，受垂直同步封顶|
|软件渲染 SwiftShader，390×844|加载 26 秒，每帧 838 ms|
|竖屏|可运行，构图失效：按横屏摆的前景和树框丢失|
|触屏|原作只能拖动环视，手机上走不了|

遗留：空地中央多出一块石头，推测是模型载入差异，未查。手机视口是在桌面显卡上模拟的，没有真机数据，也没有真人试玩。

## 现状缺口

- `playx build` 只认 Phaser 场景和 Canvas 入口。导入 `three` 的 TypeScript 入口报 `TS2307`。
- Three.js 打包脚本在 `scripts/three-offline.mjs`，不随 Skill 分发。每个三维示例各写一套构建、相机、输入和天空。
- 静态检查只认页面里的 `<canvas>` 或 `createElement("canvas")`。Three.js 默认在运行时另行创建画布，会被误报“未检测到 Canvas”。目前要在页面里自己放画布，再传给渲染器。
- 验收步骤支持按住按键与触控轨迹，但没有机位、构图、帧时间的检查。软件渲染下逐帧回放代价很高。

## 建议

整体结构不必重做。一个 Skill、按需读取、公共模块放 `runtime/`、封包检查不分引擎，都仍然适用。缺的是与 Phaser 同级的三维场景路径。

1. **构建。** 同一套 `playx build/release` 编译 Three.js 入口，版本与许可固定，支持 `.glb`、压缩音频和可选的烘焙步骤。
2. **公共模块。** 从两个样本抽取：行走视角（键盘、拖动、触屏摇杆、地形高度碰撞）、单一时钟与“波龄”、绘画式光照与雾、固定种子散布与实例化、画质档位。规则、布局、美术留在示例。
3. **场景验收。** 计划里声明机位，横竖屏各截一组；用真实输入走过去；转变过程取帧；检查体积、显卡帧时间和竖屏构图。受控时钟下只在取帧时绘制。
4. **Skill。** 只在走场景路线时读一份专门指引，入口保持在 [#2](https://github.com/BuilderX-Club/PlayX-Anything/issues/2) 的 1,500 tokens 以内。首个可玩切片定义为：一个成立的构图、能走动、世界有一个回应。
5. **体积（2026-12-31 已定）。** 放宽。`index.html` 里写 `<meta name="playx:kind" content="scene">` 的场景上限为 24 MB，读取上限从 16 MB 提到 32 MB，其他作品仍为 8 MB（`src/profile.js`）。24 MB 低于 [Cloudflare 静态文件单个 25 MiB 的上限](https://developers.cloudflare.com/workers/platform/limits/#static-assets)（2026-12-31 查阅）。这是本地规则，其他平台可能另有限制。上文 18.5 MB 的移植版加上声明后，通过了封包和断网 Chrome 回放，ZIP 为 12.7 MB（桌面显卡，未测手机）。先重新编码素材仍然值得：体积直接决定手机上多久能走第一步。

不引入 Clay：专有许可、没有网页产物，现有的离线封包检查无法覆盖。
