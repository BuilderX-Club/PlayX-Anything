# 《星港修理铺》单工位排队 · 2026-12-29

[源码](../../examples/queuecare.js) · [离线计划](../../examples/queuecare-offline.json) · [穷举验收](../../tests/queuecare.test.js)

|来源|参考和选择|
|---|---|
|[SimPy · 受限资源](https://simpy.readthedocs.io/en/stable/api_reference/simpy.resources.html)|区分容量、优先级和抢占。这里容量为一台，普通工单连续修到底，拆修例外。|
|[SimSharp · 离散事件模拟](https://github.com/heal-research/SimSharp/blob/master/docs/README.md)|参考资源占用与释放的思路。没有加入外部运行时。|
|[Python heapq · Priority Queue Implementation Notes](https://docs.python.org/3/library/heapq.html#priority-queue-implementation-notes)|优先级会随时间变化。这里只有几台机器人，逐个计算等待余量比固定排序更易检查。|

机器人进入维修台后停止消耗备用电量，等待中的机器人每拍耗电，不提前扣除尚未到达者的电量。能安全等待的整拍数为电量除以每拍耗电、向上取整再减一。第四班起允许给一台已到达的机器人加一次额外三拍的电量。等待危急程度最先提示风险，但玩家还要考虑维修时长和下一批到达时间。失败可重试本班，目标是全部修好并减少等待总耗电。

纯虚构的机器维修资源游戏。没有临床规范、现实医疗决策或真实维修参数。不拆修时，五关可穷举的最低等待耗电为 4、10、7、10、21。点击或按 1–5 派工、B 启用电池、H 看规则、L 换语言、Esc 重试、R 重开。

## 拆修一次

[参考关卡](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/triage/ga.json)借助候场空间、时间压力与连续到达制造取舍。这里使用机械夹爪、独眼镜头、分段电量和工位风扇呈现科幻修理铺，电量按离散拍消耗。完全虚构，未引入医疗分级。

参考 [SimPy 机修间示例](https://simpy.readthedocs.io/en/latest/examples/machine_shop.html) 的中断后保留剩余工作量，以及 [SimPy 资源机制](https://simpy.readthedocs.io/en/stable/api_reference/simpy.resources.html)。每班点中间工位或按 X 可将多拍工单拆开一次，修一拍后回队继续耗电，后续只需补完余量。可以救急，也可能让刚送回的机器人断电。迁移候选是同时记录工作余量和等待代价，测试中断前后的工作量守恒。

## 前版记录 · 锡皮玩具与焊臂

对照前版和 [候场参考](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/triage/ga.json) 的空间读图方式，让玩家从机器姿态先看到谁告急。五种冲压舱壳独立起稿，履带接地，急电时夹爪举高，焊接时收手眯眼，断电时头壳下垂。管架和舱壁往后退，前景保留工位和可读仪表。

借鉴 [Godot 双骨 IK](https://docs.godotengine.org/en/stable/classes/class_skeletonmodification2dtwoboneik.html) 的定长约束。这里对等长焊臂直接用弦中点和法线求铰链，左右固定弯曲方向。单测逐帧检查两段长度，避免焊头接触时手臂拉长。未导入引擎或零件素材。

## 整姿图集与状态动作

用 Godot 精灵状态动画思路区分修理、低电量、完成和失去供电。五类维修机器人以履带为接地点，每次维修占 0.55 秒即 33 个逻辑拍。举爪和复位与工位同步，断电后保持低头。外部焊臂继续使用独立双杆约束，接点落在装甲附近，没有模拟真实器件损坏。

提示词摘要为三列五行透明珐琅玩具机器人，珊瑚红天线、蜂蜜黄独眼、青色圆顶、紫色潜望镜、绿色螺栓，左列等待，中列举爪亮眼，右列低头断电。保持同一行的形体和配色。

参考 [Godot · 2D sprite animation](https://docs.godotengine.org/en/stable/tutorials/2d/2d_sprite_animation.html) 与本地只读核对的 [Forge 动作时序](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L275-L291)、[跨格检测](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L254-L263)。用透明通道检查主体范围，按画面落点校正锚点，在 60 Hz 游戏时钟采样。未复制外部代码、图片或音效。原图由内置图像工具从文字生成，[离线图集](../../skills/playx-anything/assets/landscapes/queuecare-cast.webp) 经 cwebp 编码，RGB 有损，alpha 与原 PNG 逐像素比对一致。

<details>
<summary>原创图集的生成提示与复核</summary>

> Create a professional original transparent PNG game animation sprite atlas, each cell contains one isolated complete object, same scale on one carefully aligned grid with invisible axes. Each object fully inside a separate cell with comfortable 8% gutter of TRUE TRANSPARENT ALPHA on all sides. NEVER touch adjacent objects. No checkerboard, ground, scene, text, frame, dividers, labels, white outlines or decorative effects. Follow the exact number of rows and columns. 
>
> Tall portrait 3:5 aspect. STRICT rectangular three columns and five rows, exactly FIFTEEN complete small robots. Same full-body design and color in each row, THREE different expressive poses per robot. Tiny adorable chubby tracked industrial service drones in an arcade workshop. Distinctive high-end hand painted pixel art, metal rivets, chunky dark blue outlines, glossy enamel rims, bright chunky isolated pixels, strongly readable at tiny size. EVERY robot stands on compact caterpillar treads at same baseline. Row 1 coral red square service bot with two cyan eyes and one spring antenna. Row 2 honey yellow round cyclops lens robot with little pincer hands. Row 3 turquoise dome with paired dark visor eyes and ear discs. Row 4 lilac violet hexagon head robot with a periscope. Row 5 apple green boxy robot with a single dark visor and two large bolts. Every row follows this column order: left cell alert friendly eyes, claw hands relaxed; center cell reaches both claws upward, eyes joyfully lit up in repair; right cell drained, head drooped, eyelids closed, claws hanging limp. No extra objects, FX, lettering, floor or debris.

实际文件 971 × 1619，15 个主要轮廓，完全透明像素 790176 个。WebP 使用 cwebp 的 `-q 91 -alpha_q 100 -m 4 -sharp_yuv`，大小 523702 字节。轮廓数按透明度通道大于等于 70、面积超过 600 像素的八连通区域统计。此阈值用来定位本图主体，其他图需要重新检查细线和半透明边缘。

用浏览器在断网环境检查中文 1100 × 700 横屏与英文 440 × 798 模拟触屏。重点检查工位举爪，队列缩略图使用同一姿势。[原操作计划](../../examples/queuecare-offline.json) 在减动模式下执行 90 步，仅覆盖本地 HTML 中的测试路径。

</details>
