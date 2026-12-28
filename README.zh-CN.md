<div align="center">

[English](README.md) · [简体中文](README.zh-CN.md)

<img src="docs/images/mark.svg" alt="PlayX" width="84">

# PlayX-Anything

[Apache-2.0](LICENSE) · [作品权益与第三方声明](NOTICE.md)

BuilderX 社区共建的 AI 原生游戏制作平台

**把一个梗、一件小事、一个项目，变成能玩的游戏。**

你选创意、玩法和画风。编程 Agent 负责建模、实现、试玩和打包。

[**下载工作台**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html)　·　[**下载试玩馆 · 11 款游戏**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html)　·　[安装教程](docs/install.md)　·　[创作流程](skills/playx-anything/SKILL.md)　·　[测试结果](https://github.com/BuilderX-Club/PlayX-Anything/actions/workflows/verify.yml)

[社区路线图](ROADMAP.md)　·　[认领任务](ROADMAP.md#tasks)　·　[贡献指南](CONTRIBUTING.md)　·　[模型评测](ROADMAP.md#models)

</div>

下载后在浏览器打开 `arcade.html`，点击封面试玩或单独保存游戏。全部收在一个文件里，无需安装开发工具。

<table>
<tr>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="日冕滑板 · 孔版漫画" src="docs/images/grind.gif"></a><br>
<b>日冕滑板 · 孔版漫画</b><br>
读路标，跳路障，滑过招牌。落地前能否再翻一次板？<br>
<a href="examples/grind.js">查看源码 ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="星际餐厅 · 卡通 3D" src="docs/images/diner.gif"></a><br>
<b>星际餐厅 · 卡通 3D</b><br>
外星客人只吃订单最左边那道菜。安排出菜顺序，用一盘满足多人。<br>
<a href="examples/diner.js">查看源码 ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="山城搬运工 · 单色网点" src="docs/images/cable.gif"></a><br>
<b>山城搬运工 · 单色网点</b><br>
看准吊钩惯性，顶着江风把货物放上移动驳船。<br>
<a href="examples/cable.js">查看源码 ↗</a>
</td>
</tr>
</table>

**通关后再试一局。** 滑板路线、餐厅订单、江风和落点都会变化。遇到点单失误，结算时点左边可退到仍有解的那一步。新关卡用固定种子复验。[对照改进记录](docs/visuals.md#second-review--04)

## 美术风格库与制作工具

[美术分类与实机样张](docs/art-direction.md) · [Rigby2D、Earshot 与本地 MCP](studio/README.md#connections)

在仓库运行 `node cli.js stylebook looks.html` 可生成离线图库。按空间、视角、媒介和关键词筛选七个方向，下载制作说明。把选定的风格写入 Studio 任务单，再由 Agent 修改游戏。当前游戏画面保留原样，方便做前后对照。

## PlayX Studio · 从试玩到改编

[保存工作台 HTML](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html)，用浏览器打开即可。选《Solar Grind》《Orbit Diner》或《换乘潮》，动手改一个参数，切换画风，和原作做对照。

[![PlayX Studio 本地改编工作台](docs/images/studio.png)](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/studio/index.html)

**保存项目**可以带走草稿，**导出 Agent 任务单**可以交给编程助手继续创作，**导出游戏**得到可单独游玩的 HTML。备注不会写入玩家文件。首版支持三款模板的参数改编，无需登录。自由生成和超出模板的规则修改交给编程 Agent。

**动作与音效**　试试给《Solar Grind》的起跳加上机械风筝和掠过声，再给通过障碍加上气泡声。在 Studio 可以导入 Rigby2D 骨骼动作和本地 WAV，也可以让 Agent 调用 Earshot 生成音效。导出的玩家文件离线运行。[用自己的主角做游戏](studio/README.md#media) · [风筝信使源码](examples/kite.js)

[项目格式与新增模板](studio/README.md) · [认领 Studio 任务](ROADMAP.md#studio)

## 安装到你的项目

在打算做游戏的工作区打开终端，使用 Node.js 22 以上版本和 npm。下面的命令从 GitHub 获取当前主分支并在该工作区安装。

```sh
npx --yes --package=https://github.com/BuilderX-Club/PlayX-Anything/archive/refs/heads/main.tar.gz playx init --all
```

重新打开工作区。Codex 可以输入 `$playx-anything`，Claude Code 输入 `/playx-anything`。也可以让 Agent 直接读取 [SKILL.md](skills/playx-anything/SKILL.md)。先试下面任意一句。

> 把「来都来了」做成一个能在手机上玩的梗。给我三种有不同操作的方向，我先选。

> 把我的行程规划器改成游戏，保留错过末班车的风险。你决定玩法，交付一个断网也能打开的 HTML。

> 给蘑菇森林做一位机械萤火虫邮差。想先看两种不同的轮廓，选好再导出给 Blender。

[单独安装某个 Agent、工作区路径、升级、卸载和故障排查](docs/install.md) · [安装器源码](src/hosts.js)

## 一个梗怎么变成一局游戏

<table><tr>
<td width="33%"><img src="docs/images/stamps.png" alt="来都来了"></td>
<td width="33%"><img src="docs/images/revision.png" alt="再改最后一版"></td>
<td width="33%"><img src="docs/images/nap.png" alt="就眯五分钟"></td>
</tr><tr>
<td valign="top"><b>来都来了</b><br>按住黄旗，顺路多盖几枚章。绕路越多，登顶时的反转越明显。<br><a href="examples/stamps.js">看路线规则</a></td>
<td valign="top"><b>再改最后一版</b><br>月亮要大，星星要露，油墨还得省。试试改变月亮的印法。<br><a href="examples/revision.js">看设计谜题</a></td>
<td valign="top"><b>就眯五分钟</b><br>按住睡觉，站牌消失，时间加速。松手睁眼，别睡过站。<br><a href="examples/nap.js">看时机判定</a></td>
</tr></table>

**画面本身也能教玩法。**《山城搬运工》用朱红标出货箱和交付区。《日冕滑板》让玩家从身体轮廓分辨起跳和滑铲。《星际餐厅》的订单跟着角色移动，一盘送对几个人，看他们的反应就知道。三款均有中英文切换。[阅读美术实现](docs/visuals.md#three-in-game-art-studies)。

| 你决定 | Agent 交付 |
|---|---|
| 哪个瞬间值得玩 | 三个行动和后果不同的提案。方向明确可以直接开做 |
| 玩家如何做选择 | 一局可玩的原型，能亲手试出两个不同结果 |
| 画面和角色 | 同一场景的实机对比、能调整的模型和材质 |
| 哪一版值得留下 | 离线游戏、编辑源文件、测试结果和已知限制 |

[创意探索](skills/playx-anything/references/explore.md) · [其他赛道项目改编](skills/playx-anything/references/project.md) · [玩法验证](skills/playx-anything/references/play.md) · [决策记录和回退](skills/playx-anything/references/session.md)

## 美术与建模

![同一任务，三套场景](docs/images/board.png)

同一张地图可以换建筑、光线、道具和提示色。选稿台支持从当前方案直接导出游戏。要换造型时，切到模型视图，旋转、拆开、编辑部件，再保存 JSON 或导出 GLB。

![机械萤火虫邮差的两套造型](docs/images/firefly.png)

[《换乘潮》](examples/rush.js)让你预判客流，[《日蚀之前》](examples/field.js)让你在第一人称任务中选择交战或绕行。[末班渡轮](examples/harbor)把一份行程表做成四种画风的路线游戏。[Sunbeam](examples/flight)让高度决定你能否穿过飞行环。《风的图鉴》复用第一人称控制器，用观察和取景完成任务。

## 从源码复现

```sh
git clone https://github.com/BuilderX-Club/PlayX-Anything.git
cd PlayX-Anything
npm ci
npm run build
npm test
npm run smoke
npm run verify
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

输出请用新文件名。对不熟悉的作品先看源码。`check` 只做静态检查，`pack` 生成本地草稿，`release` 在断网 Chrome 测试真实 ZIP。测试结论限定在已执行的路径。8 MB 是本地检查规则，哆米游接口仍只预留草稿。

[工具说明](skills/playx-anything/references/build.md) · [评测与贡献](evals/README.md) · [参考研究](docs/research.md) · [第三方说明与许可状态](NOTICE.md)
