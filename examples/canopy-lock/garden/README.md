# 翠冠捕风 · 茶色岛

点茶杯或按 1 到 4 变色。途中可再选下一杯。查看全岛后拖动或按方向键旋转，点岛上的茶杯也能选择目标。M 切换镜头，R 重新开始。四种颜色都探访过后还能继续玩。

本页为旧版独立实验，当前作品见[尾巴画个圈](../loop/README.md)。在仓库根目录运行 `npm ci --ignore-scripts`、`node examples/canopy-lock/garden/build.mjs`。默认近景和全岛都使用程序化三维模型。玩家包完全离线，需支持 WebGL 2。旧探险版保留为独立的历史回归用例，运行 `npm run verify:classic`，不进入当前游戏。

## 本地参考版本

可选近景使用创作者提供的静帧、遮罩、步行动作图集与杯子位置。片元着色器按鳞片位置变色，远景使用实时三维模型和独立的场景着色器。参考素材不随源码分发。将自备 plate.json 放在 out/local/ 下，按宿主的浏览器启动约定执行验收命令。构建和交付都需指定新路径。

```sh
node examples/canopy-lock/garden/build.mjs out/local/plate.json out/local/tea.html
node tests/tea-garden.js out/local/tea.html
node cli.js release out/local/tea.html out/local/zh examples/canopy-lock/offline.json
PLAYX_PLAYER_LANG=en node cli.js release out/local/tea.html out/local/en examples/canopy-lock/offline.json
```

media.mjs 只处理指定结构的本地切换器文件及相配的 still.webp 和 motion.mp4。它使用 FFmpeg 生成 plate.json，不联网。素材、截图、短片和含该近景的游戏仅供本地审阅。
