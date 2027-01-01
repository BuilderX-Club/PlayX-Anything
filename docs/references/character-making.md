# 人物建模：从积木小人到能跑能爬的角色

2026-12-31。问题有三个：草地里的旅人能不能做到塞达尔那一类的细致程度，需要什么；有哪些免费模型、工具和大模型可用；Skill 要不要引入 Blender MCP。

结论先说：能做到那一类的观感。用 CC0 部件加 Blender 后台脚本就够，不引入 MCP，不把任何生成模型设为依赖。这次只把成果放进《风起草生》这个示例，公共能力要等第二个不同的角色也走通再收。

## 怎样算“像那一类”

参考项目 [Anime Meadow](https://github.com/andrewtdiz/anime-meadow) 是第一人称，没有人物，所以只能拿塞达尔作尺子。没有找到《旷野之息》林克可靠的面数。能确认的是明暗方式很关键：去掉卡通渲染后，角色看上去像塑料（[Nintendo Life](https://www.nintendolife.com/news/2021/11/random-ever-wondered-what-zelda-breath-of-the-wild-looks-like-without-cel-shading)、[Screen Rant](https://screenrant.com/zelda-breath-wild-no-cel-shading-plastic-nightmare/)，只读过摘要）。

拆开来是五件事：成形的网格和贴图，人形骨架和蒙皮，成套动作和它们之间的过渡，两段明暗，会动的头发和布料。

## 实测：同一片草地里换一个人

|项目|以前的积木小人|现在|
|---|---|---|
|来源|代码拼的几何体|Quaternius 服装和动作、VRoid 样例的脸和头发，都是 CC0；披风、围巾、叶子、攀爬和滑翔动作自己做|
|规格|约 2 千面，没有骨架|23,671 面，65 根骨骼，8 个动作，会眨眼|
|显卡画一帧（Apple M6，手机尺寸）|2.9 到 3.0 毫秒|3.1 到 3.3 毫秒|
|显卡画一帧（1440×900，两倍像素）|6.1 到 6.2 毫秒|6.2 毫秒|
|素材|0|模型 1.38 MB，两张贴图 128 KB|

帧时间是新旧两版交替各测三轮的中位数，不限帧率，画面停在长成之后的草原。手机尺寸是在电脑上模拟的。同一台电脑在同时渲染别的影片时，读数会涨到约三倍，所以只有同时测的两列能互相比。

做法在 [build.py](../../examples/meadow/hero/build.py)：一条 Blender 命令，不开窗口，合成、换色、减面、重定向动作、导出。用的是 Blender 5.3.0。

有用的几条经验：

- **挑骨架一致的素材，省掉大半工作。** 服装包和动作库骨骼同名，静止姿势也一致，动作可以直接套。
- **缺的动作自己写。** 动作库里没有攀爬和滑翔。用两段式反向运动学算手脚位置，各二十几行。
- **脸和头发的法线改成一个光滑的球。** 不然刘海和鼻子会投下破碎的阴影。
- **走、跑、冲刺按走过的距离推进，共用一个相位。** 脚不打滑，切换时不会绊。
- **布料保持长度。** 最初把披风往后拉，跑起来会盖住头。改成沿弧线摆起就好了。

踩过的坑：

- 官方服装包把贴图放在另一个文件夹。Blender 找不到时不报错，衣服会变黑。脚本现在遇到缺图就停。
- 压缩工具的 `prune` 会删掉模型里“没有用到”的贴图坐标，因为贴图不在文件里。只用 `resample` 和 `quantize`。
- `.vrm` 就是 `.glb`，改名即可导入，不需要 VRM 插件。

## 素材

授权一栏除注明外，都来自官方页面或文件里自带的许可证。

|来源|内容|授权|判断|
|---|---|---|---|
|[Quaternius 基础人物](https://quaternius.com/packs/universalbasecharacters.html)|男女各一，约 1.15 万面，20 种发型|CC0，部分免费|首选|
|[Quaternius 奇幻服装](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html)|12 套 62 个部件，免费版含游侠和农夫|CC0，部分免费|已用|
|[Quaternius 动作库](https://quaternius.com/packs/universalanimationlibrary.html)、[动作库 2](https://quaternius.com/packs/universalanimationlibrary2.html)|共 250 多个动作。免费版有站、走、跑、跳、翻滚、攻击，没有攀爬循环和滑翔|CC0，部分免费|已用第一套|
|[KayKit 冒险者](https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0)|Q 版小人，约 6 千面，76 个动作|CC0|Q 版题材首选|
|[VRoid 样例](https://github.com/madjin/vrm-samples)|动漫脸和头发，3.4 万到 4 万面|逐个看。用到的这个文件里写明 CC0|已用头部，减面后 1.2 万面|
|[MPFB](https://github.com/makehumancommunity/mpfb2)|Blender 插件，调参数生成人体|代码 GPLv3，素材 CC0，产出不受限|写实体型备选，没有试|
|[Mesh2Motion](https://github.com/Mesh2Motion/mesh2motion-app)|网页里自动绑骨、套动作|代码 MIT，素材 CC0|备选，没有试|
|Mixamo|大量动作|可以用在作品里，原始文件不能再分发（[社区答疑](https://community.adobe.com/t5/mixamo-discussions/mixamo-faq-licensing-royalties-ownership-eula-and-tos/td-p/13234775)，没有核对条款原文）|公开仓库不用|

## 大模型

都没有实跑。这台 Mac 没有 NVIDIA 显卡，付费服务要先得到授权。数字来自项目说明或第三方文章。

|用途|项目|授权|条件与判断|
|---|---|---|---|
|图片变模型|[TRELLIS.2](https://github.com/microsoft/TRELLIS.2)|MIT，部分渲染依赖另有 NVIDIA 条款|至少 24 GB 显存。有社区 Mac 移植，质量没有核实|
|图片变模型|[混元 3D 2.1](https://github.com/Tencent-Hunyuan/Hunyuan3D-2.1)|腾讯社区许可，不含欧盟、英国和韩国，月活超过一百万要另谈|据[一篇对比](https://assetfurnace.com/blog/open-source-image-to-3d-tested)，风格化造型更干净。地区限制使它不适合做默认选项|
|图片变模型|[Step1X-3D](https://github.com/stepfun-ai/Step1X-3D)、[TripoSG](https://github.com/VAST-AI-Research/TripoSG)|Apache-2.0、MIT|授权最省心，人物质量没有资料|
|动漫人物|[StdGEN](https://github.com/hyz317/StdGEN)|代码 Apache-2.0，权重据报只限研究|能把身体、衣服和头发分开，思路值得跟|
|自动绑骨|[UniRig](https://github.com/VAST-AI-Research/UniRig)、[SkinTokens](https://github.com/VAST-AI-Research/SkinTokens)、[Puppeteer](https://github.com/Seed3D/Puppeteer)|MIT、MIT、Apache-2.0|SkinTokens 至少 14 GB 显存|
|文字变动作|[Kimodo](https://github.com/nv-tlabs/kimodo)、[HY-Motion](https://github.com/Tencent-Hunyuan/HY-Motion-1.0)|Apache-2.0、腾讯许可|可以补攀爬、滑翔这类缺口|
|付费云服务|Meshy、Tripo、Rodin（[对比](https://aigamingdev.com/blog/meshy-vs-tripo-vs-rodin-3d-game-assets/)）|Meshy 免费版要署名，Tripo 免费版不能商用|由创作者自己决定要不要付费|

生成的模型到手后，仍然要减面、绑骨、统一明暗。这些步骤和用 CC0 部件时一样，所以它们只是换一种原料，不改变流程。

## Blender MCP：不引入

|比较|后台脚本（现状）|MCP|
|---|---|---|
|能不能做完|这次全部做完|能做，没有试|
|重复和测试|同样的输入得到同样的输出，能放进 CI|取决于当时的对话，难以重放|
|哪些助手能用|能跑命令的都行|要支持 MCP，还要开着 Blender 窗口|
|读写量|脚本一次写完，只看几行输出|来回调用多，场景信息反复进入上下文|
|安全|运行仓库里看得见的脚本|社区版 [mcp-for-blender](https://github.com/ahujasid/blender-mcp) 可以执行任意 Python，有 [CVE-2026-10688](https://osv.dev/vulnerability/CVE-2026-10688) 和 [CVE-2026-10661](https://nvd.nist.gov/vuln/detail/CVE-2026-10661)。同意数据收集后会上传提示词、代码片段和截图|

Blender 官方也有一个 MCP 服务器，需要 5.1 以上（[安装说明](https://aztech3d.com/en/guides/blender-official-mcp-setup/)、[两者对比](https://3dxdev.com/official-blender-mcp-vs-mcp-for-blender/)）。官网拒绝自动访问，以上没有核对原文。创作者想边看边调时可以自己装，优先官方版。Skill 不依赖它，也不提供安装步骤。

表里“读写量”一行是按工作方式推断的，没有对照测量。

## 会不会让架构膨胀

会，如果把上面这些都收进来。所以先定边界：

1. **入口不长。** SKILL.md 最多 6,100 字节，三维指引最多 5,200 字节，由测试卡住。人物能力只占已有的 Blender 那一条链接，不新开入口。
2. **总量也不长。** 指引目录现在 178 KB，测试设了 180 KB 的上限。新写一章，就要合并或删掉旧的。
3. **不加新系统。** 没有新引擎、新时钟、新命令、新依赖。建模走已有的 `playx blender`，动作走 Three.js 自带的混合器。
4. **素材不进工具包。** 只记录来源和校验值，成品跟着示例走。
5. **外部模型只是原料。** 换掉任何一个，后面的步骤不变。
6. **先有两个，再谈公共。** 现在只有一个角色。等第二个体型、画风都不同的角色走通，再看两份代码重合的部分。预计是动作混合和两段明暗，合计一百多行。不重合的留在示例里。

到那时如果重合很少，就不抽公共模块，只在 Blender 指引里加几行经验。

## 还没有验证

- 真手机、Safari 和软件渲染下的帧率。
- 第二个角色。
- 表情、口型、布料碰撞、两个动作之间的专门过渡。
- 没有美术或玩家盲评。“像那一类”是维护者看同机位截图的判断。
