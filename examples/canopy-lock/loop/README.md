# 尾巴画个圈 · Tail Loop

按方向键或 WASD 在岛上自由行走。点击地面走过去，按住拖动可连续画出路径。绕过花朵，走回自己的彩色足迹，花心落在圈内就算围住。第二关要求两朵花同圈，第三关要把中央的刺球留在圈外。完成后还可继续。H 查看或关闭路线提示，C 擦掉足迹，R 重来。M 进入模型近景，横向拖动可转身。再按 M 返回。

## 模型与构建

Ruby III 由 Blender 建模。model.py 用参考侧影重建从吻端、颈肩到尾尖的连续网格，肩胛、髋部和四肢通过共享顶点接入躯干，眼盘和颊鳞单独塑形，使用 creature_rig.py 计算双骨反向运动学和蒙皮权重。Idle 负责站立、呼吸和眼球扫视，ChameleonWalk 负责行走，Reach 负责抬手。参考没有给出背面、完整深度与关节位置，这些部分是三维设计推断。场景和近景都读取这个 GLB。默认构建不读参考视频、图片或 Blender。

从仓库根目录运行以下命令。建模可选，使用 Blender 5.1 并将输出放在新的本地目录中。

```sh
blender -b --factory-startup --python-exit-code 1 -P examples/canopy-lock/loop/model.py -- out/ruby-review
node cli.js blender examples/canopy-lock/loop/Ruby.glb out/ruby-check examples/canopy-lock/loop/review.json
node examples/canopy-lock/loop/build.mjs
node --test tests/tail-loop.test.js tests/ruby.test.js
node tests/tail-loop.js
node cli.js release out/Tail-Loop.html out/loop-release examples/canopy-lock/loop/offline.json
```

检查新模型的 Idle.png、Reach.png、audit.json、三段动作与完整旋转效果后，再用 Ruby.glb 更新本目录。游戏内按行走距离推进步态。关卡逻辑在 rules.ts，方向、触屏和镜头输入在 main.ts，模型、足迹、色彩扩散和岛屿在 world.ts。浏览器启动遵循宿主配置。

## Ruby III 近景检查

- 两侧肩胛各有独立骨骼。四个关节开口和躯干共享 144 个边界顶点，生成时检查每个连接边。腕部沿用前臂网格继续生成趾垫。
- 每足五趾，各趾独立蒙皮，内外趾组分别弯曲和展开。用 tests/ruby.test.js 逐足测量平地上站立、离地与再次接触。坡上使用角色整体法线对齐，尚未对每根脚趾做独立地形适配。
- Blender 工程保留内嵌的色彩图和法线图。游戏以 JPEG 质量 94 导出 GLB。近景检查时注意肩窝纹理是否被拉长、脚趾是否并成一块，暗色背景中轮廓是否仍清楚。
