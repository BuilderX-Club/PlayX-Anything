# Changelog / 版本记录

## 0.1.1

2027-01-02. Works on Windows and without Chrome. / 能在 Windows 上用，也不再必须装 Chrome。

- **Windows:** 0.1.0 could not build any TypeScript game there. `build`, `verify` and `release` stopped with `.playx-contract.ts not found`. Fixed. / 0.1.0 在 Windows 上做不了任何 TypeScript 游戏，构建、检查和导出都会报错，已修好。
- **Edge:** `verify`, `release` and `doctor` needed Google Chrome. They now use Chrome, then Edge, then a downloaded Chromium. / 检查和导出以前只认 Chrome，现在依次用 Chrome、Edge 或下载的 Chromium。
- **Dark 3D games:** a browser without graphics acceleration showed an empty page. The game now says what to turn on. Rebuild an earlier 3D game to get this. / 浏览器没开图形加速时，三维游戏只有一片黑，现在会告诉玩家打开什么。之前做的三维游戏要重新构建才有。
- **Checked:** the games in this repository, 52 of them, play through their recorded input in the engines of Safari and Firefox on macOS. The six templates build, pass and open in Edge on Windows. Real iPhones and Android phones are still untested. / 仓库里的 52 款游戏在 macOS 上用 Safari 和 Firefox 的内核跑完了各自的操作回放，六个模板在 Windows 的 Edge 上构建、检查和打开都正常。真手机还没有测。

To update, run `npx skills add BuilderX-Club/PlayX-Anything` again. / 更新方法：再运行一次 `npx skills add BuilderX-Club/PlayX-Anything`。

## 0.1.0

2027-01-01. The first public version. / 第一个公开版本。

Before this, `npx skills add` installed the Skill, but the `playx` tools it asks for had no public download. Now the Skill fetches the matching tools itself.

在这之前，`npx skills add` 只能装上 Skill，它要用的 `playx` 工具没有公开下载。现在 Skill 会自己下载同版本的工具。

**What you can do / 能做什么**

- Describe an idea to your coding agent and get a playable game: 2D with Phaser 4, 3D with Three.js, or a light Canvas toy. / 把想法告诉编程 Agent，得到能玩的游戏。二维用 Phaser 4，三维用 Three.js，小玩具用 Canvas。
- Start from six templates: blank, blank-3d, moonbloom, cloud-post, pond-lights and a Canvas one. / 六个起步模板。
- Replay real input in Chrome, then export one offline HTML file, a ZIP, editable source, screenshots, share cards and, with FFmpeg, a trailer. / 在 Chrome 里回放真实操作，再导出单文件离线游戏、ZIP、可编辑源码、截图和分享图。装了 FFmpeg 还有预告片。
- Make a breakdown film that shows how a game was built. / 做一条讲解游戏怎么做出来的拆解片。

**Install / 安装**

```sh
npx skills add BuilderX-Club/PlayX-Anything
```

Needs Node.js 22.20+, npm and Google Chrome. The first game downloads about 40 MB of tools plus npm packages into `.playx/tools` of your project, about 210 MB on disk. [Details](docs/install.md#tools).

需要 Node.js 22.20 以上、npm 和 Google Chrome。第一次做游戏会下载约 40 MB 工具和 npm 依赖，放在项目的 `.playx/tools`，装好后约占 210 MB。[说明](docs/install.md#tools)。

**Known limits / 已知限制**

- Tested on macOS (Apple silicon) and Linux with desktop Chrome. Nobody has tried the package on Windows. Building PlayX from source on Windows is reported to fail. / 只在 macOS（Apple 芯片）和 Linux 的桌面 Chrome 上测过。没有人在 Windows 上试过安装包，有人反馈在 Windows 上从源码构建会失败。
- No tests on real phones, Safari or Firefox, and no independent players yet. / 还没有在真手机、Safari、Firefox 上测过，也没有独立玩家试玩。
- Two tasks with and without the Skill passed the same basic checks. The Skill cost about 1.2 times as much. All six of its games sealed for offline play, none of the six without it did. Whether its games are more fun has not been judged. [Results](evals/abc/results.md). / 对照实验里基本验收持平，用 Skill 的费用约为 1.2 倍，离线封包从 0/6 提高到 6/6。好不好玩还没有盲评。
- Earlier internal candidates were numbered 0.8.0-rc.1 to rc.8 and were never released. Delete an old `.playx/tools/cli-0.8.0-rc.*` folder if you have one. / 之前的内部候选版编号是 0.8.0-rc.1 到 rc.8，没有发布过。如果项目里有旧的 `.playx/tools/cli-0.8.0-rc.*` 目录，可以删掉。

**Going back / 回退**

Delete `.playx/tools/cli-0.1.0` and remove the Skill with the installer you used. Games you exported keep working, they need nothing from PlayX. / 删掉 `.playx/tools/cli-0.1.0`，再用原来的安装器移除 Skill。已导出的游戏不依赖 PlayX，可以继续玩。
