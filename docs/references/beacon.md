# 《雾岬灯语》长短闪光与引航 · 2026-12-29

[可编辑源码](../../examples/beacon.js) · [手机离线计划](../../examples/beacon-offline.json) · [计时与译码测试](../../tests/beacon.test.js)

|来源|采用方法和限制|
|---|---|
|[ITU-R M.1677-1 国际摩尔斯电码，第 2 节](https://www.itu.int/dms_pubrec/itu-r/rec/m/r-rec-m.1677-1-200910-i%21%21pdf-e.pdf#page=5)|沿用点、划和同字母内部间隔的 1、3、1 时值。每关一个独立字母，未模拟连续报文和字间、词间间隔。|
|[Morse Pro](https://github.com/scp93ch/morse-pro)|参考译码、发码、计时分离。游戏只需 12 个字母，独立实现本地时间表，无需引入音频库或调用麦克风。|

一次闪光单位为 0.21 秒。玩家读完灯塔信号后可根据下方的符号轨迹与码表选择字母，然后按点、划重构并发送。点划按钮每次操作提交一个符号，可另用下文的手键。认错字母与回信错误都会停在原航段。九次正确回信才完成引航。属于虚构航线的视觉记忆游戏，不可作为实际航行或求救训练工具。

按 1–4 或触摸选项操作。空格重播，回信时 3 删除、4 发信，P 暂停，L 切换语言，R 重开。包含重复闪光。按需暂停并停止观看。

## 延迟回信与手键

[参考关卡](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/relay/ga.json)在三维中继站辨认长短，再回传字母。本作使用平面夜航画面，增加渔村灯影、海面波光、随风旗帜、船员举灯与发信光晕。对照 [Morse Practice](https://github.com/ZP5DXS/morse-practice) 与 [Morse Code World 发送练习](https://morsecode.world/labs/sending-practice/) 学习时长输入。[DiDahDit](https://didahdit.com/docs/) 使用两个点的时长区分长按和短按。手机可在回信阶段按住码带，0.42 秒作为点划分界，这是游戏容错阈值。独立按钮继续可用，未训练完整报文的间隔。

起航前按 D 或点天空按钮轮换练习序列。每组三段都要认出当段信号，第一段原样回信，接下来两段各回上一段字母。回信尝试失败不改已通过的航段。迁移候选是保留两个独立目标，一个对应当前输入，一个对应此前的记忆。

## 前版记录 · 海面与船员

[参考信号关](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/relay/ga.json)用三维中继站传达长短。这里以同一幅极光海岸的灯塔为发信器。按裁切比例重算灯室坐标，使桌面和手机的信号光束从同一实体发出。船员回信时抬灯，手键与灯芯同步，过段时压低船尾并拉长水迹。

借鉴 [Ocean3D Lite](https://github.com/Ocean3D-Org/ocean3d-lite) 同一波场驱动画面与漂浮物的做法。用两组波函数采样船首和船尾的高度差，再计算纵摇。浮标和水面碎光也采样同一函数。没有引入三维海洋引擎，波形只用于虚构游戏表演。

## 整姿图集与状态动作

参考 Phaser 的时间补间，将提灯、波浪和推进拆开。水手抬灯时手掌与灯笼属于同一画格，灯芯补光跟随图集坐标。确认回信后以 tweenKit 抬艏再落水，过关时才挥手。只有灯塔的亮灭代表发码，船上的灯不参与判题。

提示词摘要为三列两行透明水粉插画，橙红领航拖船朝右，白驾驶室、黄雨衣水手、暖色信号灯。上排静候与两段举灯，下排起航、稳定、挥手。禁画海面、船影和文字。

参考 [Phaser · Tweens](https://docs.phaser.io/api-documentation/typedef/types-tweens) 与本地只读核对的 [Forge 动作时序](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L275-L291)、[跨格检测](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L254-L263)。用透明通道检查主体范围，按画面落点校正锚点，在 60 Hz 游戏时钟采样。未复制外部代码、图片或音效。原图由内置图像工具从文字生成，[离线图集](../../skills/playx-anything/assets/landscapes/beacon-cast.webp) 经 cwebp 编码，RGB 有损，alpha 与原 PNG 逐像素比对一致。

<details>
<summary>原创图集的生成提示与复核</summary>

> Create a professional original transparent PNG game animation sprite atlas, each cell contains one isolated complete object, same scale on one carefully aligned grid with invisible axes. Each object fully inside a separate cell with comfortable 8% gutter of TRUE TRANSPARENT ALPHA on all sides. NEVER touch adjacent objects. No checkerboard, ground, scene, text, frame, dividers, labels, white outlines or decorative effects. Follow the exact number of rows and columns. 
>
> Landscape production sheet THREE columns by TWO rows exactly SIX poses of one identical little North Sea pilot tugboat seen in SIDE VIEW pointing to the RIGHT, with a short stout vermilion hull, navy waterline trim, white wheelhouse, navy chimney, tiny red triangular signal flag, warm golden portholes, and a clearly visible tiny deckhand standing in the forward deck wearing a yellow raincoat and holding an oil lantern on the right. Highly crafted painterly gouache adventure storybook illustration, impasto strokes, intricate brushwork on wood, warm pools of light against blue evening shadows. Strong silhouette for tiny display. Same size, same design and heading across all SIX cells. TOP LEFT quietly anchored, sailor listening; TOP CENTER sailor leans and raises a lantern in one hand; TOP RIGHT sailor holds lamp high at full arm's length, very bright yellow light inside the lantern. BOTTOM LEFT tug sets off with bow rising slightly, flag streams backward. BOTTOM CENTER bow settles and flag dips, sailor waves. BOTTOM RIGHT back at rest with sailor waving in triumph. NO water, ocean, horizon, smoke, wake, ground, shadows, labels or lettering.

实际文件 1536 × 1024，6 个主要轮廓，完全透明像素 861702 个。WebP 使用 cwebp 的 `-q 91 -alpha_q 100 -m 4 -sharp_yuv`，大小 437234 字节。轮廓数按透明度通道大于等于 70、面积超过 600 像素的八连通区域统计。此阈值用来定位本图主体，其他图需要重新检查细线和半透明边缘。

用浏览器在断网环境检查中文 1100 × 700 横屏与英文 430 × 788 模拟触屏。重点检查回信时举灯，确认手机最左侧船身完整。[原操作计划](../../examples/beacon-offline.json) 在减动模式下执行 130 步，仅覆盖本地 HTML 中的测试路径。

</details>
