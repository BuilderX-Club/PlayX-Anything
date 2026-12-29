# 风鲸航线 · 2026-12-29

[玩法源码](../../examples/lift.js) · [试飞步骤](../../examples/lift-offline.json) · [数值测试](../../tests/lift.test.js)

|参考|方法|取舍|
|---|---|---|
|[FAA · Glider Flying Handbook](https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/glider_handbook/faa-h-8083-13a.pdf#page=77)|滑翔极曲线刻画空速与下沉的关系。顶风会改变同一高度下能到达的地面距离。|采用虚构极曲线，将低速失速简化为连续超时判定。|
|[XCSoar · PolarStore](https://github.com/XCSoar/XCSoar/blob/master/src/Polar/PolarStore.hpp) 和[手册](https://download.xcsoar.org/releases/7.7/XCSoar-manual.pdf#page=164)|实机软件用机型极曲线数据描述速度与下沉。|只借鉴分离空气性能和航路状态的方式。未引入第三方代码和真实机型数据。|

左、右键改变目标速度，空格起飞或进入盘旋。空速逐渐趋近目标值。水平航程跟随空速和逆风，盘旋时水平位移简化为零；纵向由位置、高度相关的连续热升流减去背风下沉区和速度损耗决定。前两关可以感受飞得太快或过慢的代价，第三关需要安排气流中停留的时长。游戏用虚构速度、高度与时间尺度，不提供飞行训练或实际导航能力。

## 对照与迁移

[Glide Home](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/glider/ga.json) 侧重热气流与速度选择。风鲸采用侧视海岸飞行，以 B 键或水载按钮在起飞前选择配重、途中一次性卸水。参考 [剑桥大学滑翔俱乐部关于极曲线与水载的说明](https://wiki.cugc.org.uk/wiki/Polar%2C_Performance%2C_and_Water_Ballast)，游戏将极曲线两个轴按 1.2 同比例放大，失速门槛也同步提高，不代表实际性能。头盔、手臂、机翼、飘带与卸水尾迹分别响应飞行。未模拟真实转弯半径和水箱流量。可迁移的是出发前选择配置、中途只能卸载的不可逆决策。

## 美术与表演复核

Glide Home 清单偏向低多边形追尾镜头。PlayX 保留侧视高度与热气流标尺，改用原创暮色海上云层，前后两片鳍、尾柄和鲸尾分别绕根部摆动，爬升盘旋时鲸改变俯仰。飞行员随垂直速度低头、伸腿，手握操纵架，卸水从吊袋落下。参考 [Godot 视差分层说明](https://docs.godotengine.org/en/latest/tutorials/2d/2d_parallax.html)，按前景、中景、远景区分更新幅度，不将背景偏移计入实际航程。

## 整姿绘制与实机复核

手绘星鲸。各格以眼睛附近为参考点，不用尾鳍包围盒中心对齐。摆尾和胸鳍按不同曝光时间往返，盘旋时加快，失速时减慢，抵达时昂首。飞行员保留独立的操纵架、卸水动作和轨迹。鲸是领航意象，不提供额外升力。

[Forge 的完整动作轮廓原则](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/animation-planning.md#L49-L66) 和 [Unity 按可见主体切分](https://docs.unity3d.com/cn/2023.2/Manual/sprite-automatic-slicing.html) 解释为什么画格边界与对齐点要分开。逐格量眼睛位置可以减少游动中的头部跳动。 只读参考方法，未引入第三方源码和资产。

[六幅透明整姿](../../skills/playx-anything/assets/landscapes/lift-cast.webp) 来自内置图像生成工具的一张独立图。用 alpha 通道确定可见边界，再复核各格和锚点。原始 PNG 为 1254 × 1254，全透明像素 1064047 个。用 cwebp 以颜色质量 84、透明度质量 85 编码。浏览器检查中英文横竖画幅和动作截帧，并沿用原来的离线步骤。整姿之间不做图像变形，不能据此推断已经支持任意角度或连续关节动画。

### 生成提示原文

```text
Make an original production 2D game animation sprite atlas, 6 distinct complete drawings of the SAME subject on transparent alpha. EXACTLY TWO columns and THREE rows of equal imaginary cells on a square canvas. Six isolated full subjects. Top row two, middle row two, bottom row two. Keep ALL parts of each subject inside its own cell, with at least 8 percent clear padding on all sides. Align the same subject origin at each cell center, identical scale, consistent camera, same design, same colours. No labels, NO text, no frames, no grid, no separate floating parts, NO scenery, no floors, no cast shadows, no watermarks, no background, no stickers or white border.
The subject is a spectacular celestial humpback WHALE floating through sunset clouds. ONLY THE WHALE, no clouds. Lyrical hand-painted fantasy gouache with brush texture. Anatomically convincing long streamlined deep indigo back with peach reflected light on top, scattered bright turquoise constellations like tiny luminous freckles along the back, ivory-coral pleated belly, warm intelligent visible eye, long white-edged curved pectoral fins. Entire animal strictly SIDE VIEW facing RIGHT, complete flowing forked flukes to LEFT, no horn. Keep head shape and markings consistent. NO water, no spray. Animate a graceful undulating swim via six DISTINCT poses, SAME head position in each cell. TOP LEFT relaxed horizontal long body fins back, flukes level; TOP RIGHT arched spine, flukes lifted and near side fin sweeping down. MIDDLE LEFT flukes raised high and fin pointing forward; MIDDLE RIGHT curving spine bending down with flukes lowered and fins swept back; BOTTOM LEFT strong downstroke with tail curved below, near fin sweeping behind; BOTTOM RIGHT whale inclines slightly nose up, smiling eye closed, flukes straight out and fins out in a celebratory glide. Each fluke and nose has generous transparent margin. No birds or fish.
```
