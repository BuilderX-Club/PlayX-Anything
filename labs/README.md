# PlayX 创作与引擎实验

这里保留可编辑源码、必要的图集和回放。实验不进默认 Skill、CLI 安装包或试玩馆。无须在普通游戏中安装候选引擎。独立评测时记录模型、环境和验收范围，避免把已有题解或参考作品当作从零创作的输入。

## 游戏

在仓库根目录使用 Node 22.23 或兼容的 22.x 版本。先安装并构建主仓工具。

```sh
npm ci --ignore-scripts
npm run build:tools
mkdir -p out
node cli.js build labs/games/tidepress/game.ts out/tidepress.html
```

按宿主的浏览器存储规则运行下列交付与回归命令。需要 Chrome 和 FFmpeg，交付目录须为新目录。测试脚本使用当前目录下的 release/index.html。

```sh
cd labs/games/tidepress
node ../../../cli.js release game.ts release
node verify.mjs
```

- tidepress《潮印工坊》是 [#2](https://github.com/BuilderX-Club/PlayX-Anything/issues/2) 的成本回归样本。3×3 棋盘点击十字反色，五关最短解从 1 到 5 步。包含实际输入、撤销、重置、错误提示和布局回归。对照创作时请在独立会话中只给需求。
- rain-lane《雨巷面馆》验证图集、出餐、客人耐心和动作反馈。
- vault、nocturne、moonrise 是《借秒大盗》基础版和两个迭代版本。比较时分别使用自身的 offline.json，避免新旧资源混用。最新美术版从 moonrise 开始。

## 三引擎对照

根目录执行 `sh labs/engines/build.sh`，在两个独立目录使用各自锁文件，复制主仓生成的 Phaser 离线构建和许可，完成类型检查、构建及十份离线封包。实验用 esbuild 插件依赖固定版本，不要将其复制到主 Skill。Eva 间接安装已弃用的 core-js 2，升级前复核最终输入清单。

- [第一轮](../docs/references/engine-field-trials.md)用两个题材分别对照三引擎。
- [第二轮](../docs/references/engine-round2.md)分别验证双客经营、瓦片与镜头。只比较同一题材的实现。

如需生成完整实验页，先构建并设置环境变量 R 为仓库根目录，进入对应的 round1 或 round2。按宿主规则为所有浏览器命令使用专用启动器。性能测量期间独占测试环境。首次运行使用干净的交付目录。

```sh
# round1
sh tools/release.sh
node tools/audit.mjs tide tideP tideM lantern lanternP lanternE > reports/final.log
node tools/bench.mjs
node tools/fallback.mjs
node tools/stats.mjs
node tools/validate.mjs
node tools/page.mjs
node tools/ui.mjs
```

```sh
# round2
set -- cafe-eva cafe-phaser explore-melon explore-phaser
sh tools/release.sh "$@"
sh tools/recheck.sh "$@"
node tools/bench.mjs
node tools/bench.mjs --canvas
node tools/summary.mjs
node tools/proof.mjs
python3 tools/page.py
node tools/verify-page.mjs
```
