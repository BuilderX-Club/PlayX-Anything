# 雾岭试车局 · 2026-12-29

[独立源码](../../examples/span.js) · [离线试车](../../examples/span-offline.json) · [平衡校验](../../tests/span.test.js)

|资料|方法|取舍|
|---|---|---|
|[Colin Caprani · Matrix Stiffness Method，第 38 页](https://www.colincaprani.com/files/notes/SAIV/4%20-%20Matrix%20Stiffness%20Method.pdf#page=38)|从杆件长度与方向余弦组装刚度矩阵。|游戏以无量纲数值独立实现平面铰接杆模型。|
|[Engineering Statics · Trusses](https://engineeringstatics.org/pdf/statics.pdf#page=206)|用节点平衡检验杆件的轴力。|单测独立重算自由节点合力及支座反力。|
|[anaStruct](https://github.com/anastruct/anaStruct)|二维杆件、节点载荷、位移和轴力的建模分工。|未引入其 Python 运行环境及源码，只学习数据组织。|

左右支承分别为固定铰与滚动铰。把车厢的点载荷按位置分配到相邻的桥面节点。逐杆计算拉压，压杆容量按长度平方的倒数衰减。强度与下挠分别判定。即使没有杆件过载，第三关也可能因过软而失败。相邻载荷点跨过节点之间，力和位移分段线性，因此每个跨节点时刻都加入检查，避免高速前进穿过极值。

这是虚构教学游戏，画面形变放大，数值不对应真实材料。忽略自重、连接、冲击与非线性效应。超限停下代表试验失败，没有模拟屈曲后的倒塌。不可用于工程设计或安全判断。

实测命令需遵循项目浏览器启动规范。打开后点编号在普通杆与钢梁间切换，拖动滑轨检查其他车位。键盘使用 1 至 9、A 至 J 选择杆件，方向键移动车位，空格试车，L 切语言，R 还原。

## 对照与迁移

[Truss Me!](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/bridge/ga.json) 强调逐杆拉压与材料选取。PlayX 保留既定拓扑，新增 T 或底栏改变整座桥的桁高，保留加固方案后重新组装刚度、长度和荷载，观察失稳位置转移。未做自由搭建与单向索。车轮偏心销联动连杆，轨边信号随试车状态变化。参考 [LibreTexts 移动荷载影响线](https://eng.libretexts.org/Bookshelves/Civil_Engineering/Structural_Analysis_%28Udoeyo%29/01%3A_Chapters/1.09%3A_Influence_Lines_for_Statically_Determinate_Structures)。可迁移候选为同一荷载下保留玩家方案对比两种几何，须用另一类结构复验。

补充对读 [OpenSees 基础桁架示例](https://opensees.github.io/OpenSeesDocumentation/user/examples/basicExamples/basicTruss.html)，将几何、约束与材料分开定义。游戏仅用平面杆件的小位移分析。

## 美术与表演复核

对读 Truss Me! 的固定等距像素峡谷和构件放置案例。旧版三角松树与桥梁斜杆争抢轮廓，这版用原创晚霞山谷绘画承接远景，前景放粗石桥墩。机车以车轮中心为接地点沿桥面斜率转动，锅炉、车厢与司机有不同振幅，司机的手和制动手柄共用同一坐标。参考 [Godot 剪纸骨架与运动链](https://docs.godotengine.org/en/latest/tutorials/animation/cutout_animation.html)，将道具接触点先于肘部确定，未移植引擎。

## 整姿绘制与实机复核

老式印刷旅行画。车厢和司机同格，轮底贴到偏转后的局部轨面。静候、操作拉杆、迎风加速、惊停和挥手分帧，货厢独立使用第六格。用行进距离选择拉杆状态。过关列车已离屏，于结果栏重现挥手。不是连续轮辐仿真，司机动作不影响桁架荷载。

[Forge 的动画分段与行程字段](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L29-L47) 和 [Godot 动画帧](https://docs.godotengine.org/en/stable/tutorials/2d/2d_sprite_animation.html) 启发了位移与画格的分工。预览拖动车位时不让司机误触发试车反应。 只读参考方法，未引入第三方源码和资产。

[六幅透明整姿](../../skills/playx-anything/assets/landscapes/span-cast.webp) 来自内置图像生成工具的一张独立图。用 alpha 通道确定可见边界，再复核各格和锚点。原始 PNG 为 1254 × 1254，全透明像素 566704 个。用 cwebp 以颜色质量 84、透明度质量 85 编码。浏览器检查中英文横竖画幅和动作截帧，并沿用原来的离线步骤。整姿之间不做图像变形，不能据此推断已经支持任意角度或连续关节动画。

### 生成提示原文

```text
Make an original production 2D game animation sprite atlas, 6 distinct complete drawings of the SAME subject on transparent alpha. EXACTLY TWO columns and THREE rows of equal imaginary cells on a square canvas. Six isolated full subjects. Top row two, middle row two, bottom row two. Keep ALL parts of each subject inside its own cell, with at least 8 percent clear padding on all sides. Align the same subject origin at each cell center, identical scale, consistent camera, same design, same colours. No labels, NO text, no frames, no grid, no separate floating parts, NO scenery, no floors, no cast shadows, no watermarks, no background, no stickers or white border.
Subjects are a gorgeous vintage cherry red 1900s alpine mountain steam locomotive, strictly FLAT SIDE view driving RIGHT, wheel contact on the same level across frames. Rich hand-inked 1930s lithographic adventure poster illustration, creamy highlights and ornate brass fittings, deep spruce teal boiler, black-red spoked wheels, gleaming connecting rod, conical golden headlamp on right, red cabin on LEFT with a friendly engineer in blue cap clearly visible through open window, large red cowcatcher at front on RIGHT. Crisp bold outer silhouette and readable at small game size. First five cells are the SAME complete engine, no tender. No smoke, no tracks. TOP LEFT idle engineer leaning from window; TOP RIGHT engineer looks forward, lever forward, wheel rods up; MIDDLE LEFT engine racing at speed, driver scarf trails, rods down; MIDDLE RIGHT engine braking, startled engineer pulling lever back; BOTTOM LEFT engine arrived with engineer cheerfully waving. BOTTOM RIGHT only: a matching single open freight wagon in side view carrying timber crates with two visible spoked wheels, no engine. Six separate complete drawings.
```
