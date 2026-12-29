# 铜色山口 · 2026-12-29

杉林、霞湾和雪线三段虚构封闭赛道，限时逐段结算。空格发车，按住左右键转向，上下键切换提速和制动，再点同键或按空格恢复巡航。触屏可按住底部方向键，轻触速度键切换。P 暂停，L 切换语言，R 从第一段重新开始。

|来源|方法|采用情况|
|---|---|---|
|[Jake Gordon · Curves](https://jakesgordon.com/writing/javascript-racer-v2-curves/)|按道路段累积横向偏移，投影出弯道。|用里程查询曲率，按远近投影梯形带。路缘、警示牌和松林共用投影点。|
|[JavaScript Racer](https://github.com/jakesgordon/javascript-racer)|浏览器街机赛车的分阶段实现。|仅作思路参考。轨迹、车辆绘图、地形和操控模型独立实现，未引入代码、地图、精灵或音频。|

曲率随弯道首尾八米渐变。弯道外推量随速度平方增长，转向受路面抓地力影响。撞栏会反弹并降速，每次有效碰撞增加 2.5 秒，接下来 0.95 秒内不重复计罚。初版全程直行提速仍能撞过第一关，调整罚时后加入三关直行失败的回归测试。

[测试](../../tests/slalom.test.js) 验证各段零碰撞通关、前后直道短时提速收益、侧滑与制动差异、暂停、重试与重置。[离线操作序列](../../examples/slalom-offline.json) 用触屏发车与提速，用按键保持转向。场景采用纯 Canvas 透视投影，参数只用于游戏，不模拟真实车辆。入口为独立的[游戏源码](../../examples/slalom.js)，与《嘉陵夜驰》的 WebGL 实现无依赖。

## 第二轮对标与试验

[Game-Anything 清单](https://raw.githubusercontent.com/HKUDS/Game-Anything/e6ae89180eda4937193448948601775b6346e087/games/sunset-run/ga.json) 学习竞速与路线取舍，采用原创山口限时穿门。G 或发车前顶部绿按钮切换穿门赛，按弯道长度的 65% 设置判定线。车中心过线时须处于提示侧，距中心至少 0.35 个横向单位，计时与撞栏仍独立结算。参考 [SuperTuxKart CheckLine](https://github.com/supertuxkart/stk-code/blob/master/src/tracks/check_line.hpp) 的线段事件，按前后两帧里程判定，避免高速穿过漏判。候选为自动用弯道数据派生位置目标，未实现对手车辆或实车漂移。

## 第三轮画面与动作

参考 [Pixel Rush](https://github.com/Joestarjordy/Pixel-Rush) 对车身侧滑时轮廓变化的说明。前版只把车尾平面绕视线转动，现按偏航角分别投影车身、尾翼、前后轮、后窗和头盔。车轮转动与里程关联，擦碰带来短促车身弹动，减速点亮制动灯。日落远景缓慢横移，护栏使用道路自身的透视投影。未引入第三方精灵、音效或竞速逻辑。

## 整姿绘制与实机复核

复古街机赛车。相同追尾镜头分别绘制直线、制动和两侧转向及漂移。车轮接地点对齐路面，尾管坐标随角度切换。护栏碰撞先触发制动再恢复，保留原悬架震动、车速和罚时。转向分档，不是实时三维车模。

参考 [Forge 多方位的朝向定义](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/eight_ways.py#L266-L271) 和 [Unity 按主体切分](https://docs.unity3d.com/cn/2023.2/Manual/sprite-automatic-slicing.html)。以车身而非伸出的后视镜定参考中心，碰撞恢复独立计时。 只读参考方法，未引入第三方源码和资产。

[六幅透明整姿](../../skills/playx-anything/assets/landscapes/slalom-cast.webp) 来自内置图像生成工具的一张独立图。用 alpha 通道确定可见边界，再复核各格和锚点。原始 PNG 为 1254 × 1254，全透明像素 649201 个。用 cwebp 以颜色质量 84、透明度质量 85 编码。浏览器检查中英文横竖画幅和动作截帧，并沿用原来的离线步骤。整姿之间不做图像变形，不能据此推断已经支持任意角度或连续关节动画。

### 生成提示原文

```text
Make an original production 2D game animation sprite atlas, 6 distinct complete drawings of the SAME subject on transparent alpha. EXACTLY TWO columns and THREE rows of equal imaginary cells on a square canvas. Six isolated full subjects. Top row two, middle row two, bottom row two. Keep ALL parts of each subject inside its own cell, with at least 8 percent clear padding on all sides. Align the same subject origin at each cell center, identical scale, consistent camera, same design, same colours. No labels, NO text, no frames, no grid, no separate floating parts, NO scenery, no floors, no cast shadows, no watermarks, no background, no stickers or white border.
A single original retro 1980s wedge-shaped orange rally supercar in sunlit copper-orange, dark navy vents, broad red trapezoidal rear lights, low cream double racing stripe, black spoiler, fat black tyres, polished chrome dual exhausts. Hand painted racing arcade key art with cel highlights, reflected pink sunset on windows, indigo shadows, no grain. Low chase camera: viewer BEHIND car, always seeing its REAR END, broad rear bumper, spoiler and rear window, rear wheels and a little roof. NEVER FRONT. Full body of car in each cell. Each camera identical height and distance. No road, no driver visible, blank small charcoal license plate with NO writing. TOP LEFT perfect symmetrical rear view cruising on straight, tail lights dim. TOP RIGHT symmetrical rear braking hard, tail lights brilliant red. MIDDLE LEFT REAR VIEW steering slightly left nose yaw 12 degrees left, see a sliver of driver's side. MIDDLE RIGHT rear view steering slightly right nose yaw 12 degrees right. BOTTOM LEFT rear view drifting harder to left, rear of car slides right and outside tyres compress. BOTTOM RIGHT rear view drifting harder to right, rear swings left. No effects, smoke or dust.
```
