<div align="center">

[English](README.md) · [简体中文](README.zh-CN.md)

<img src="docs/images/mark.svg" alt="PlayX" width="84">

# PlayX-Anything

**把一个梗、一件小事、一个项目，变成能玩的游戏。**

你选创意、玩法和画风。编程 Agent 负责建模、实现、试玩和打包。

[**下载试玩馆 · 9 款游戏**](https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html)　·　[安装教程](docs/install.md)　·　[创作流程](skills/playx-anything/SKILL.md)　·　[测试结果](https://github.com/BuilderX-Club/PlayX-Anything/actions/workflows/verify.yml)

</div>

下载后在浏览器打开 `arcade.html`，点击封面试玩或单独保存游戏。全部收在一个文件里，无需安装开发工具。

<table>
<tr>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="重庆 → 一楼见！" src="docs/images/chongqing.gif"></a><br>
<b>重庆 → 一楼见！</b><br>
朋友也在一楼，为什么还要坐电梯？穿楼换乘，最后一关拿到毛肚只有三步。<br>
<a href="examples/chongqing.js">查看源码 ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="客流预报 → 换乘潮" src="docs/images/rush.gif"></a><br>
<b>客流预报 → 换乘潮</b><br>
开哪边的闸？换向会损失一轮运力。看后两波客流，别总追着最长的队跑。<br>
<a href="examples/rush.js">查看源码 ↗</a>
</td>
<td width="33%" valign="top">
<a href="https://github.com/BuilderX-Club/PlayX-Anything/raw/refs/heads/main/examples/arcade.html"><img width="100%" alt="第一人称任务 → 日蚀之前" src="docs/images/drift.gif"></a><br>
<b>倒计时般的压力 → 日蚀之前</b><br>
躲开巡游机，顶着压力为棱镜充能，再找到传送门。全程可以不开一枪。<br>
<a href="examples/field.js">查看源码 ↗</a>
</td>
</tr>
</table>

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

**以《一楼见！》为例**，两个人都说自己在一楼。玩家走过一条水平连廊，眼看着楼层数字变了，才体验到山城的高差。四关依次考察高度、取物、折返和取货顺序。游戏会按当前位置和已拿到的物品重新计算下一步提示。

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

试玩馆还有三款可比较的作品。[末班渡轮](examples/harbor)把一份行程表做成四种画风的路线游戏。[Sunbeam](examples/flight)让高度决定你能否穿过飞行环。《风的图鉴》复用第一人称控制器，用观察和取景完成任务。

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
| 生成重庆小游戏 | `node cli.js canvas examples/chongqing.js city.html river` |
| 比较昼夜样稿 | `node cli.js canvas examples/chongqing.js compare.html --proofs` |
| 做一个 3D 道具 | `node cli.js model examples/firefly.json courier.glb 邮差 bell` |
| 打开可编辑的建模方案 | `node cli.js review examples/firefly.json courier.html 邮差` |
| 生成第一人称场景 | `node cli.js play out/drift.json mission.html violet` |
| 运行离线验收 | `node cli.js release out/chongqing.html city-release examples/chongqing-offline.json` |

输出请用新文件名。对不熟悉的作品先看源码。`check` 只做静态检查，`pack` 生成本地草稿，`release` 在断网 Chrome 测试真实 ZIP。测试结论限定在已执行的路径。8 MB 是本地检查规则，哆米游接口仍只预留草稿。

[工具说明](skills/playx-anything/references/build.md) · [评测与贡献](evals/README.md) · [参考研究](docs/research.md) · [第三方说明与许可状态](NOTICE.md)
