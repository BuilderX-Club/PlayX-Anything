# 浮光守夜 · 2026-12-29

玩家为水母灯安排八拍光能脉冲。点数字键 1 至 8 切换该拍是否补光。C 清空安排，空格开始，R 重玩，L 切换语言。手机点对应图形按钮。八拍中任意一刻超过上限或低于下限都会失败。预览用白线表示可用段，粉线表示越界段。

|资料|方法|本作取舍|
|---|---|---|
|[OpenStax Calculus 2 · Exponential Growth and Decay](https://openstax.org/books/calculus-volume-2/pages/2-8-exponential-growth-and-decay)|指数衰减每经过一个固定时长就减半。|按精确幂函数计算，不以帧数决定剩余能量。|
|[Three.js · MathUtils.damp](https://github.com/mrdoob/three.js/blob/dev/src/math/MathUtils.js)|衰减速率应与时间步长结合。|参考帧率独立思路，使用自有的按半衰期计算函数，没有引入 Three.js。|

每拍先叠加选中的光能，再按该关的半衰期连续衰减。这一段单调不增，因此只要检查叠加后的峰值和拍末值就能判定整段是否达标。跌破下限时通过对数反求临界时刻。临界时刻是跌破前的边界，屏幕显示四舍五入至两位，不据此判定。游戏完全采用虚构数值及拍数。

[模型测试](../../tests/reserve.test.js) 分别计算每次补光的独立衰减贡献与逐拍递推结果，检查全部 1024 种安排。每关消耗的最少脉冲数依次为 3、3、2、4。

[源码](../../examples/reserve.js) · [移动端操作计划](../../examples/reserve-offline.json)

## 第二轮对标与试验

[Game-Anything 清单](https://raw.githubusercontent.com/HKUDS/Game-Anything/e6ae89180eda4937193448948601775b6346e087/games/pharma/ga.json) 取多目标排程思路，内容完全改编为虚构深海水母。D 或双灯开关启用两条独立的衰减曲线，每拍能量只能给一盏，按同一拍循环 A、B、关闭。B 的半衰期是 2.5 拍，起始值为上限减一。参考 [Makeability Lab 指数平滑](https://github.com/makeabilitylab/physcomp/blob/main/advancedio/smoothing-input.md) 保留两个独立历史状态，单拍衰减仍按半衰期精确计算。迁移候选为共用开关与分色预测轨迹。双灯节能目标依次为 5、6、5、7，单灯统计另计。没有现实用药内容。

## 前版记录 · 第三轮画面与动作

与参考游戏的多对象节奏控制相对应，灯的状态通过收缩、上浮、触腕跟随和失光下沉呈现。调研 [Aurelia](https://github.com/holtsetio/aurelia) 的收缩伞体、口腕和触手分层，改用离线 Canvas 曲线和逐段固定长度的末端跟随。两只水母分别读取自身补光记录，伞缘、花瓣、口腕分层。前版匀速摆动难以确认哪一盏响应，现以每拍输入强度驱动一次脉冲。未接入 GPU 粒子引擎或拟真生物模型。

## 整姿图集与状态动作

沿用 Aurelia 把伞体收缩与随动触须一起观察的方法。两只水母使用不同颜色、独立历史和独立收缩时间，伞体中心单独定位。六张插画的触手越过等分格线，按透明边界重新设置裁框。收缩动画按输入拍对齐，光能仍由原公式计算。没有测量真实水母推进。

提示词摘要为深海自然史水粉插画，薄荷蓝与琥珀金各一行，每行从扁平舒展、圆伞到狭窄强收缩，触须完整，透明背景，无水面和投影。

参考 [Aurelia · Procedural jellyfish](https://github.com/holtsetio/aurelia/) 与本地只读核对的 [Forge 动作时序](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L275-L291)、[跨格检测](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L254-L263)。用透明通道检查主体范围，按画面落点校正锚点，在 60 Hz 游戏时钟采样。未复制外部代码、图片或音效。原图由内置图像工具从文字生成，[离线图集](../../skills/playx-anything/assets/landscapes/reserve-cast.webp) 经 cwebp 编码，RGB 有损，alpha 与原 PNG 逐像素比对一致。

<details>
<summary>原创图集的生成提示与复核</summary>

> Create a professional original transparent PNG game animation sprite atlas, each cell contains one isolated complete object, same scale on one carefully aligned grid with invisible axes. Each object fully inside a separate cell with comfortable 8% gutter of TRUE TRANSPARENT ALPHA on all sides. NEVER touch adjacent objects. No checkerboard, ground, scene, text, frame, dividers, labels, white outlines or decorative effects. Follow the exact number of rows and columns. 
>
> Landscape sheet THREE columns by TWO rows exactly SIX whole jellyfish, with rounded upper bell and flowing trailing tentacles, individual identities by row. Stunning natural-history gouache, intricate bioluminescent filaments, hand-painted stipple, inner anatomy of translucent glowing umbrella cap, frilly layered oral arms, high-contrast edges and opaque white rim to be clearly visible against dark sea. No faces, no cartoon. Top row the same large luminous mint-cyan silver bell jellyfish in THREE successive swimming phases. Bottom row a more petite warm amber-gold and ivory jellyfish with ruffled rim and very same THREE successive swimming phases. LEFT column bell spreads wide as a broad flat dome with long lazy trailing tendrils; MIDDLE a rounded dome starting to contract, frills undulate; RIGHT a tall and very narrow bell strongly contracted, tentacles curl to the side in the jet. Same face-on camera, consistent body scale, complete subjects including all tentacle tips. NO water scene, bubbles, sparkles, ground, text, or outer glow cloud.

实际文件 1536 × 1024，6 个主要轮廓，完全透明像素 573106 个。WebP 使用 cwebp 的 `-q 91 -alpha_q 100 -m 4 -sharp_yuv`，大小 615620 字节。轮廓数按透明度通道大于等于 70、面积超过 600 像素的八连通区域统计。此阈值用来定位本图主体，其他图需要重新检查细线和半透明边缘。

用浏览器在断网环境检查中文 1100 × 700 横屏与英文 480 × 860 模拟触屏。重点检查双灯轮流充能，检查两条独立光能曲线。[原操作计划](../../examples/reserve-offline.json) 在减动模式下执行 58 步，仅覆盖本地 HTML 中的测试路径。

</details>
