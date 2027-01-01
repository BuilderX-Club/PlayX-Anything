<div align="center">

[English](guide.md) · [简体中文](guide.zh-CN.md)

<img src="images/mark.svg" alt="PlayX" width="84">

# PlayX-Anything · 创作指南

[Apache-2.0](../LICENSE) · [作品权益与第三方声明](../NOTICE.md)

BuilderX 社区共建

**让万物皆可成游戏。**

你选创意、玩法和画风。编程 Agent 负责建模、实现、试玩和打包。

[**下载工作台**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html)　·　[**下载试玩馆 · 13 款游戏**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html)　·　[**下载美术风格库**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/stylebook.html)　·　[安装教程](install.md)　·　[创作流程](../skills/playx-anything/SKILL.md)　·　[测试结果](https://github.com/BuilderX-Club/PlayX-Anything/actions/workflows/verify.yml)

[八方潮灯 · 交互模型](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.html)　·　[社区路线图](../ROADMAP.md)　·　[认领任务](../ROADMAP.md#tasks)　·　[贡献指南](../CONTRIBUTING.md)　·　[模型评测](../ROADMAP.md#models)

</div>

下载后在浏览器打开 `arcade.html`，点击封面试玩或单独保存游戏。全部收在一个文件里，无需安装开发工具。

## 嘉陵夜驰 · 重庆雨后竞速

**冲上千厮门大桥，还是留点氮气给洪崖洞前的急弯？** 从江北出发，和四辆对手车争夺 2.88 公里封闭赛道的第一名。沿江段能看见吊脚楼的灯火映在路面上，出隧道后还有一组连续弯。

[![嘉陵夜驰实机回放，跨桥、过弯和穿越隧道](images/jialing.gif)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/jialing/index.html)

[**下载单文件游戏**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/jialing/index.html) · [赛道与源码](../examples/jialing/) · [全程输入回放](../tests/jialing.js) · [地理数据](../examples/jialing/geo.json)

用支持 WebGL 2 的浏览器打开。按 **W / S** 加速和制动，**A / D** 转向，转向时按 **空格** 漂移蓄能，出弯按 **Shift** 加速。**V** 切换三个机位。手机横屏自动给油。道路和建筑参考 [OpenStreetMap](https://www.openstreetmap.org/copyright)，匝道、高差和部分弯道为玩法改编。

### 画面优化从玩家要看清的东西开始

在雨夜赛道上，玩家要分清尾灯、倒影和车道边界。在像素肉鸽里，玩家需要从粒子中认出敌弹。Skill 会先定位视觉问题，再选材质、接地、景深层次或动作反馈，并检查低画质下是否仍能判断。

[画面诊断与调校方法](visual-polish.md) · [Skill 英文指南](../skills/playx-anything/references/visual-polish.md)

用 `node cli.js compare before.png after.png review.html --lang zh` 生成离线对照页。拖动分隔线，切到灰度或 320 像素宽度检查。完整比赛回放会在同一位置冻结模拟，采集三个画质档位，方便复核倒影与提示是否冲突。

## 雾海织星 · 像素肉鸽

**如果敌人学会了你最强的法术，你还敢再放一次吗？** 连续施放同一招六次，抄咒者就能用它反击，并抵抗这套法术。你可以提早换咒，也可以等它现身后，再用另一套法术击破它。

[![雾海织星实机演示，打开织星台、编织雷扇与换咒](images/mistweaver.gif)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/mistweaver/index.html)

[**下载单文件游戏**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/mistweaver/index.html) · [玩法与源码](../examples/mistweaver/) · [离线验收步骤](../examples/mistweaver/offline.json)

- **编织**　四种元素 × 四种形态 × 四种附咒，共 64 种组合。按 E 编织，Q 切换两套法术。试试先用霜减速，再用炎击碎冰层。
- **守夜**　WASD 移动、空格闪避，手机拖动并点按屏幕按钮。清场后从三件遗物中选一件，每五潮迎战首领。
- **署名**　首次发现记入本机星谱。把星码发给朋友，对方导入后就能看到你的署名。

## 从试玩馆再挑一款

<table>
<tr>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="日冕滑板 · 孔版漫画" src="images/grind.gif"></a><br>
<b>日冕滑板 · 孔版漫画</b><br>
读路标，跳路障，滑过招牌。落地前能否再翻一次板？<br>
<a href="../examples/grind.js">查看源码 ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="星际餐厅 · 卡通 3D" src="images/diner.gif"></a><br>
<b>星际餐厅 · 卡通 3D</b><br>
外星客人只吃订单最左边那道菜。安排出菜顺序，用一盘满足多人。<br>
<a href="../examples/diner.js">查看源码 ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="山城搬运工 · 单色网点" src="images/cable.gif"></a><br>
<b>山城搬运工 · 单色网点</b><br>
看准吊钩惯性，顶着江风把货物放上移动驳船。<br>
<a href="../examples/cable.js">查看源码 ↗</a>
</td>
</tr>
</table>

**通关后再试一局。** 滑板路线、餐厅订单、江风和落点都会变化。遇到点单失误，结算时点左边可退到仍有解的那一步。新关卡用固定种子复验。[对照改进记录](visuals.md#second-review--04)

## 美术风格库与制作工具

同一款《雾海织星》，林地用明亮的菱形草地衬出敌弹，夜港用低对比石砖突出法术光芯。把两张实机图放在一起，就能看出换场景后哪些细节需要调整。

[![PlayX 游戏美术风格库，可按空间、镜头和媒介筛选实机风格](images/stylebook.png)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/stylebook.html)

[**下载离线风格库**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/stylebook.html) · [美术分类和实机对照](art-direction.md) · [贡献风格数据](../skills/playx-anything/assets/styles.json)

**24 种美术方向**可按空间、镜头、媒介和关键词筛选。打开《万物邮局》，任选一站试玩，再点「选用当前风格」。16 个新方向都支持导出制作说明和可编辑的 JS 起步文件。Studio 会保留当前作品，将你的选择写入项目和 Agent 任务单。[查看复用方法](art-direction.md)

[《Token 大胃王》](../examples/token-feast.md)把额度重置的梗做成了单键节奏游戏。跟着角色表情判断何时连按、何时停手，再抓住双倍投喂的机会。

| 创作任务 | PlayX 0.7 能做什么 |
|---|---|
| 让关节跟随目标 | 用 Rigby2D 编辑骨骼，再把 IK 姿态和纯色网格形变带进游戏。试试工作台里的「悬灯」动作。 |
| 为施法选音效 | 用 Earshot 生成短音效，测量响度与削波，或用本地模型对照文字描述试听。 |
| 让 Agent 接手 | 可选的本地 MCP 能查风格、读取已保存项目的事件摘要、预览音量变化。试玩和导出无需 MCP。 |

[制作工具与可选服务配置](../studio/README.md#connections) · [查看悬灯源文件](../studio/lantern.json)

## PlayX Studio · 从试玩到改编

[保存工作台 HTML](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html)，用浏览器打开即可。选《Solar Grind》《Orbit Diner》或《换乘潮》，动手改一个参数，切换画风，和原作做对照。

[![PlayX Studio 本地改编工作台](images/studio.png)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html)

**保存项目**可以带走草稿，**导出 Agent 任务单**可以交给编程助手继续创作，**导出游戏**得到可单独游玩的 HTML。备注不会写入玩家文件。首版支持三款模板的参数改编，无需登录。自由生成和超出模板的规则修改交给编程 Agent。

**动作与音效**　试试给《Solar Grind》的起跳加上机械风筝和掠过声，再给通过障碍加上气泡声。在 Studio 可以导入 Rigby2D 骨骼动作和本地 WAV，也可以让 Agent 调用 Earshot 生成音效。导出的玩家文件离线运行。[用自己的主角做游戏](../studio/README.md#media) · [风筝信使源码](../examples/kite.js)

[项目格式与新增模板](../studio/README.md) · [认领 Studio 任务](../ROADMAP.md#studio)

### 用中文创作，也能交付英文游戏

在 Studio 用中文写交互说明，把**游戏语言**选成 English，再导出 HTML。切换编辑器语言会保留草稿、配色和素材。试玩馆将界面语言传给作品，风格库用「林地」或 `forest` 都能找到同一张风格卡。

[命令行](install.md)默认英文。试试 `node cli.js styles forest --lang zh`，再用 `node cli.js styles 林地 --lang en` 比较同一方向。项目名、玩家署名和自定义文案保持原文。

## 安装到你的项目

在打算做游戏的工作区打开终端，使用 Node.js 22.20 以上版本和 npm。下面的命令从 GitHub 获取当前主分支并在该工作区安装。

```sh
npx skills add BuilderX-Club/PlayX-Anything
```

重新打开工作区。Codex 可以输入 `$playx-anything`，Claude Code 输入 `/playx-anything`。也可以让 Agent 直接读取 [SKILL.md](../skills/playx-anything/SKILL.md)。先试下面任意一句。

> 把「来都来了」做成一个能在手机上玩的梗。给我三种有不同操作的方向，我先选。

> 把我的行程规划器改成游戏，保留错过末班车的风险。你决定玩法，交付一个断网也能打开的 HTML。

> 给蘑菇森林做一位机械萤火虫邮差。想先看两种不同的轮廓，选好再导出给 Blender。

[单独安装某个 Agent、工作区路径、升级、卸载和故障排查](install.md) · [安装器源码](../src/hosts.js)

## 一个梗怎么变成一局游戏

<table><tr>
<td width="33%"><img src="images/stamps.png" alt="来都来了"></td>
<td width="33%"><img src="images/revision.png" alt="再改最后一版"></td>
<td width="33%"><img src="images/nap.png" alt="就眯五分钟"></td>
</tr><tr>
<td valign="top"><b>来都来了</b><br>按住黄旗，顺路多盖几枚章。绕路越多，登顶时的反转越明显。<br><a href="../examples/stamps.js">看路线规则</a></td>
<td valign="top"><b>再改最后一版</b><br>月亮要大，星星要露，油墨还得省。试试改变月亮的印法。<br><a href="../examples/revision.js">看设计谜题</a></td>
<td valign="top"><b>就眯五分钟</b><br>按住睡觉，站牌消失，时间加速。松手睁眼，别睡过站。<br><a href="../examples/nap.js">看时机判定</a></td>
</tr></table>

**画面本身也能教玩法。**《山城搬运工》用朱红标出货箱和交付区。《日冕滑板》让玩家从身体轮廓分辨起跳和滑铲。《星际餐厅》的订单跟着角色移动，一盘送对几个人，看他们的反应就知道。三款均有中英文切换。[阅读美术实现](visuals.md#three-in-game-art-studies)。

| 你决定 | Agent 交付 |
|---|---|
| 哪个瞬间值得玩 | 三个行动和后果不同的提案。方向明确可以直接开做 |
| 玩家如何做选择 | 一局可玩的原型，能亲手试出两个不同结果 |
| 画面和角色 | 同一场景的实机对比、能调整的模型和材质 |
| 哪一版值得留下 | 离线游戏、编辑源文件、测试结果和已知限制 |

[创意探索](../skills/playx-anything/references/explore.md) · [其他赛道项目改编](../skills/playx-anything/references/project.md) · [玩法验证](../skills/playx-anything/references/play.md) · [决策记录和回退](../skills/playx-anything/references/session.md)

## 美术与建模

![同一任务，三套场景](images/board.png)

同一张地图可以换建筑、光线、道具和提示色。选稿台支持从当前方案直接导出游戏。要换造型时，切到模型视图，旋转、拆开、编辑部件，再保存 JSON 或导出 GLB。

![机械萤火虫邮差的两套造型](images/firefly.png)

[《换乘潮》](../examples/rush.js)让你预判客流，[《日蚀之前》](../examples/field.js)让你在第一人称任务中选择交战或绕行。[末班渡轮](../examples/harbor)把一份行程表做成四种画风的路线游戏。[Sunbeam](../examples/flight)让高度决定你能否穿过飞行环。《风的图鉴》复用第一人称控制器，用观察和取景完成任务。

### 八方潮灯 · 从可旋转模型到 Blender

灯芯在正面看得清，转到背面却被立柱挡住。把八根立柱改成四根错位立柱，灯芯就能从柱间露出来。再检查底座的最低点，修掉穿过地面的部件。

<table>
<tr><td width="65%"><a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.html"><img width="100%" alt="PlayX 实机录屏：拖动八方潮灯，拆开部件，旋转并重新组装" src="images/tide-lantern.gif"></a></td><td width="35%"><img width="100%" alt="同一配方在 Blender 中的 Cycles 试渲" src="images/tide.png"></td></tr>
<tr><td>PlayX 模型查看器实录 · 拖动、拆解、复位</td><td>Blender 5.1.2 · Cycles 试渲</td></tr>
</table>

[**下载交互模型**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.html) · [共享网格 GLB](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/tide-lantern.glb) · [可编辑配方](../examples/tide-lantern.json) · [审查配置](../examples/tide-review.json) · [改稿前后对照](blender-workflow.zh-CN.md)

打开 HTML，在支持 WebGL 2 的浏览器里拖动旋转、滚轮缩放，点「拆开部件」查看屋檐和吊饰。查看器可以离线运行。需要在 Blender 中继续编辑时，下载上方 GLB，或在仓库里运行下列命令。

```sh
node cli.js model examples/tide-lantern.json linked.glb lantern copper --instances
node cli.js blender linked.glb tide-review examples/tide-review.json --lang zh
```

本机 Blender 会生成可编辑副本、三个视角的预览、80 像素缩略图和预算报告。此配方的 **97 个可见物体共享 23 份网格**，两种导出均为 2,652 个三角面。GLB 从 257,800 字节减至 134,296 字节，**缩小 47.9%**。帧率与内存收益需要单独测量。

## 从源码复现

```sh
git clone https://github.com/BuilderX-Club/PlayX-Anything.git
cd PlayX-Anything
npm ci
npm run build
npm test
npm run smoke
npm run verify
npm run verify:jialing
```

浏览器测试需要 Chrome，立体场景需要 WebGL 2。构建后打开 `examples/arcade.html`。在 `out/` 找到单款游戏、模型和选稿页。

| 想做什么 | 在仓库根目录运行 |
|---|---|
| 生成重庆小游戏 | `node cli.js canvas examples/cable.js city.html paper` |
| 比较两种印刷样稿 | `node cli.js canvas examples/cable.js compare.html --proofs` |
| 做一个 3D 道具 | `node cli.js model examples/firefly.json courier.glb 邮差 bell` |
| 打开可编辑的建模方案 | `node cli.js review examples/firefly.json courier.html 邮差` |
| 生成第一人称场景 | `node cli.js play out/drift.json mission.html violet` |
| 运行离线验收 | `node cli.js release out/cable.html city-release examples/cable-offline.json` |

输出请用新文件名。对不熟悉的作品先看源码。`check` 只做静态检查，`pack` 生成本地草稿，`release` 在断网 Chrome 测试真实 ZIP。测试结论限定在已执行的路径。8 MB 是本地检查规则，声明为可走动三维场景的作品上限为 24 MB。哆米游接口仍只预留草稿。

[工具说明](../skills/playx-anything/references/build.md) · [评测与贡献](../evals/README.md) · [参考研究](research.md) · [第三方说明与许可状态](../NOTICE.md)

## 游戏宣发和 Cloudflare 上线

运行 `release` 后，在验收目录的 `promo/` 中查看实机截图、横版分享图、竖版海报和发布文案。安装 FFmpeg 后，使用固定时钟的试玩计划会根据操作和验收结果自动剪出最多三段无声实机画面，合成一条预告片。无法生成实机片段且有多张截图时，会尝试输出单独标明的轮播视频。[山城搬运工](../examples/cable-offline.json)指定交付瞬间，[Token 大胃王](../examples/token-feast-offline.json)自动取帧。计划中的 `promo.lang` 也会设置浏览器语言。

拆解片讲作品是怎么做出来的。每个镜头把一个部分单独放在素底上，旁边是带文件名和行号的真实源码，只点亮一个数字，数字一变画面就跟着变。在 `game.ts` 旁放 `breakdown.ts` 和 `breakdown.json`，可以参考[苔灯夜渡](../examples/pond-lights/breakdown.json)。先运行 `node cli.js breakdown examples/pond-lights/game.ts film --quick`，看一遍 `film/sheet.png`。再换一个新目录名、去掉 `--quick`，每种语言各出一条 1080×1920 的成片。代码每次都从源文件读取，每个数值都会重新构建这一部分。这两个文件不会进入试玩包、ZIP 或源码包。全部字段见 `PLAYX_LANG=zh playx breakdown --help`，游戏需要导出什么见[制作说明](../skills/playx-anything/references/production.md#breakdown-film)。

按[上线与恢复指南](cloudflare.zh-CN.md)安装官方 cf 后，运行 `node cli.js cloudflare city-release playx-cable --dry-run`。用 `--remote-check` 核对目标，经授权后用 `--publish --url https://playx-cable.YOUR-SUFFIX.workers.dev` 一条命令上线。


从仓库运行 `npm run build` 后，执行 `npm run release:example -- token-feast out/feast-release`。命令根据[游戏清单](../examples/catalog.json)找到游戏和操作计划，生成离线包与配套物料。结果目录须为新路径。查看 `promo/manifest.json` 可追溯截图、剪辑时间点和游戏包摘要。实机剪辑使用受控动画帧，不能用来评估设备性能。
