![Duo-Anything · 从一份行程表到可玩的游戏](docs/images/cover.png)

[English](README.md) · [主 Skill](skills/duo-anything/SKILL.md) · [参考项目](docs/research.md)

# Duo-Anything

**你决定创意、玩法和审美，AI 负责提出方案、实现和验证。**

把一句话、一幅画，或者黑客松其他赛道的项目交给你的编程 Agent。它会先帮你找到玩家值得做的选择，做出能试的一局，再按你的反馈继续。

## 选择空间与画风

<p>
  <img src="docs/images/ink.png" width="32%" alt="Canvas illustration">
  <img src="docs/images/iso.png" width="32%" alt="Orthographic diorama">
  <img src="docs/images/start3d.png" width="32%" alt="Perspective view">
</p>

[《末班渡轮》](examples/harbor/index.html) 可在 2D 剪纸插画、2.5D 微缩沙盘、3D 环视和像素画面之间切换，保留当前进度。3D 支持拖动环视和滚轮缩放。

<img src="docs/images/free.png" width="50%" alt="Sunbeam">

[《Sunbeam》](examples/flight/index.html) 让维度直接改变玩法。用方向键或拖动驾驶，2.5D 只需左右对准圆环，3D 还要掌握飞行高度。空间模式需要 WebGL 2。[视觉创作指南](skills/duo-anything/references/visuals.md) · [调研记录](docs/visuals.md)

## 从一份行程表到《末班渡轮》

[下载可离线玩的 Last Light](https://github.com/BuilderX-Club/Duo-Anything/raw/refs/heads/main/examples/harbor/index.html)，用浏览器打开即可。游戏界面为英文。

你要走过四站，只有 14 分钟可以绕路。每次选 Direct 直接走，或选 Scenic 绕路看风景。18:30 还赶得上，18:31 就要留在岛上。你愿意为了眼前的风景，放弃下一站的机会吗？

这个示例从一个[虚构行程规划器](examples/harbor/planner.js)出发。我们试着把它设计成[三种游戏](examples/harbor/ideas.json)，分别让玩家当旅客选路线、当调度员排队、当船长决定答应谁。最终示例采用第一种，游戏和规划器用同一份代码计算是否赶得上船。

## 开始创作

克隆仓库后，在项目根目录使用 Node.js 22 或更高版本运行以下命令。

```sh
npm ci
npm run build
npm test
```

让编程 Agent 读取 [SKILL.md](skills/duo-anything/SKILL.md)。下面三种请求可以分别试。创作由你使用的 Agent 完成，命令行提供本地工具。

> 读取 skills/duo-anything/SKILL.md。我的伞丢了，它记得城市里的每一条街。给我三种玩法，先不要写代码。

> 把 examples/harbor/planner.js 做成乘客视角的互动故事。保留末班船的时间限制，不要地图。

> 帮我做一座可以旋转的像素灯塔。先给我看两种轮廓，再做完整素材。

|你决定|Agent 给你看什么|
|---|---|
|创意|不同的角色、操作和后果，以及推荐理由|
|玩法|同一时刻做两个不同选择，会发生什么|
|原型|能亲手试的一局，和这局还没验证的问题|
|审美|同一场景下可以直接比较的视觉样稿|
|成品|可玩的文件、测试记录、仍有的限制|

已经决定的内容不用重新选。改主意时，[本地记录工具](skills/duo-anything/references/session.md)可以回到需要修改的阶段，保留之前仍然有效的选择。

## 在本地制作游戏素材

![两种渡轮美术方案](docs/images/proofs.png)

AI 设计形状和颜色，程序负责生成。立体像素道具使用 [ply2d](https://github.com/danielwh2/ply2d) 渲染。也可以输入四张透明正交视图、分层 PNG、逐帧像素图或等尺寸 PNG 序列。[查看输入格式](skills/duo-anything/references/art.md)。

```sh
npm run art -- examples/harbor/boat.json boat-review
npm run art -- examples/harbor/glint.json glint-review
```

打开新目录里的 preview.html，拖动进度条检查每一帧。sheet.png 是透明精灵图，sprite.json 记录帧尺寸、时长、锚点和边界。渡轮还会生成可重新导入的 slices.png。

## 检查和打包

```sh
node cli.js check examples/harbor/index.html
node cli.js pack examples/harbor/index.html ferry-export
npm run smoke
```

输入可以是可信的 HTML、ZIP 或已构建的目录。指定新的输出目录，得到游戏包、检查报告和本地交接草稿。浏览器测试需要 Chrome，覆盖示例的手机触控、桌面操作、结算、重开和素材预览。

游戏设计可跨品类使用。首版检查工具面向离线 Canvas 游戏，[本地规则](src/profile.js)暂按压缩前后均不超过 8,000,000 字节处理。静态检查不能覆盖所有动态代码，也不能证明游戏好玩。[哆米游接口](platforms/domiyou/draft.js)仅预留草稿，不登录、不上传。

## 继续探索

[创意探索](skills/duo-anything/references/explore.md) · [项目游戏化](skills/duo-anything/references/project.md) · [玩法设计](skills/duo-anything/references/play.md) · [Agent 评测题](evals/README.md) · [素材工具与参考实现](docs/research.md)
