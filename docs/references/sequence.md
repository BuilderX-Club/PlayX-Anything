# 《潮汐编队》排序与成本 · 2026-12-29

[规则与绘制](../../examples/sequence.js) · [实机计划](../../examples/sequence-offline.json) · [测试](../../tests/sequence.test.js)

## 采用依据

| 来源 | 方法 | 在本作中的取舍 |
|---|---|---|
|[Princeton Algorithms · Elementary Sorts](https://algs4.cs.princeton.edu/21elementary/)|选择排序逐轮取最小值，插入排序可用相邻交换消除逆序。|观测数据之间的比较和船只实际移位，跳过原地自交换。|
|[TheAlgorithms · InsertionSort](https://github.com/TheAlgorithms/JavaScript/blob/master/Sorts/InsertionSort.js) 与 [SelectionSort](https://github.com/TheAlgorithms/JavaScript/blob/master/Sorts/SelectionSort.js)|开源算法实现可供独立比较循环边界。|分别为三种基础算法与二分变体实现事件流，没有引入代码或依赖。|
|[VisuAlgo · Sorting](https://visualgo.net/en/sorting)|同一数据和逐步观察有利于解释操作差异。|以航道上两船高亮和换位演示。玩家可暂停、单步、改变倍速，结算后换算法重试相同输入。|

## 规则与验证

按一对船号之间的比较计一次比较。每次交换实际移动两艘船，故搬移数为两倍有效交换数。希尔排序从向下取整的一半数组长度开始，步长逐轮向下取整减半。总耗费为比较次数乘扫描单价，再加搬移艘次乘搬移单价。预算取本关三种实现里最低的耗费。这里比较的是游戏中这三种具体实现，不代表运行时间或所有算法的最优下界。

五个固定船队分别展示近乎有序、逆序、高低分组、交换两端和循环移位。全部通过后可用不同的输入与单价再玩。测试穷举五艘船的 120 种排列，回放每个事件，并核对插入交换数与逆序数。第一关选择排序消耗 32，插入排序只消耗 14。第二关搬移昂贵时，选择排序以 45 胜出。

桌面按 1/2/3 选择，空格暂停或继续，右箭头单步，F 调速，Esc 复位当前关，R 从头开始，L 切换语言。手机触摸卡片和底栏按钮。没有真人教学效果结论。

## 二分改装

[参考关卡](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/sorter/ga.json)把仓储称量变为电量，涵盖排序、检索和构筑。这里把查位嵌入插入排序。点改装按钮（桌面在右上角，手机在计数栏）或按 B 改装第一张牌，原三张牌的预算保持不变，复盘时可反复切换。前版以瞭望员和帆索表示船的动作，这一轮已改为整船图集。

对照 [Python bisect](https://docs.python.org/3/library/bisect.html) 和 [The Algorithms 二分插入](https://github.com/TheAlgorithms/Python/blob/master/sorts/binary_insertion_sort.py) 区分定位与搬移。这里只收相邻交换的成本。正序时额外折半可能更贵，逆序时节省比较。练习范围仍限小船队，未覆盖计数排序。可迁移候选是冻结预算，对同一输入只替换算法的一个阶段，观察各项成本的变化。

## 前版记录 · 风帆与港口

[参考仓库](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/sorter/ga.json)依靠高对比输送带显示品项。这里用夕阳港口作远景，帆号保持正立，比较和换位由手旗与船身倾转表现。上风、下风两船在交换中反向压舷，接近终点时回正。

[开源帆船模拟器](https://github.com/markldn/sail-simulator)将浮力和帆布分开建模。小画幅只提取受力关系，用一条二次曲线同时驱动布面和缝线，桅杆、索具与甲板共用船体角度，水面反射独立。没有引入物理引擎或模拟真实航海。

## 整姿图集与状态动作

参考 Phaser 动作分帧思路，帆船由本地工具绘制。三类船型各有静风、鼓帆和抢风姿势，编号与水线独立，身份跟随船，交换时使用当前事件时间，暂停会冻结动作。船色只区分船型，排序仍以号码为准。没有风场模拟。

提示词摘要为三行三列透明纸版木刻船，海军蓝墨线、象牙白帆、红色单桅船、蓝色快艇和绿帆双桅船，统一朝右，风力逐列加强，船体完整，禁画水面与数字。

参考 [Phaser · Animation properties](https://docs.phaser.io/phaser-editor/v4/animations-editor/edit-animations-properties) 与本地只读核对的 [Forge 动作时序](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L275-L291)、[跨格检测](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L254-L263)。用透明通道检查主体范围，按画面落点校正锚点，在 60 Hz 游戏时钟采样。未复制外部代码、图片或音效。原图由内置图像工具从文字生成，[离线图集](../../skills/playx-anything/assets/landscapes/sequence-cast.webp) 经 cwebp 编码，RGB 有损，alpha 与原 PNG 逐像素比对一致。

<details>
<summary>原创图集的生成提示与复核</summary>

> Create a professional original transparent PNG game animation sprite atlas, each cell contains one isolated complete object, same scale on one carefully aligned grid with invisible axes. Each object fully inside a separate cell with comfortable 8% gutter of TRUE TRANSPARENT ALPHA on all sides. NEVER touch adjacent objects. No checkerboard, ground, scene, text, frame, dividers, labels, white outlines or decorative effects. Follow the exact number of rows and columns. 
>
> Square sheet. THREE columns × THREE rows, exactly NINE complete small coastal trading sailboats sailing towards the right, viewed directly in profile. Elegant hand-printed maritime travel-poster woodcut art with crisp navy outlines, warm ivory sails, colored screen-printed sail panel, expressive carved shading on timber planks, ink highlights, short triangular pennant, tiny cabin windows. Bold silhouette, legible at small icon size. Three DIFFERENT sailboat designs, repeated three times each with sail action. First row a scarlet red-sail sloop. Second row cobalt blue sail cutter. Third row forest green sail schooner. Across each row the same vessel and hull, LEFT sails hanging calm with slack flag, CENTER sails inflated with wind and pennant streaming, RIGHT full sail racing and boat banking forward with pennant flying up. NO water, no wave, no foam, no ground shadow, no rope extending outside the boat. No text or numbers anywhere.

实际文件 1254 × 1254，9 个主要轮廓，完全透明像素 1048955 个。WebP 使用 cwebp 的 `-q 91 -alpha_q 100 -m 4 -sharp_yuv`，大小 465734 字节。轮廓数按透明度通道大于等于 70、面积超过 600 像素的八连通区域统计。此阈值用来定位本图主体，其他图需要重新检查细线和半透明边缘。

用浏览器在断网环境检查中文 1100 × 700 横屏与英文 420 × 796 模拟触屏。重点检查比较与换位时船号保持可读。[原操作计划](../../examples/sequence-offline.json) 在减动模式下执行 49 步，仅覆盖本地 HTML 中的测试路径。

</details>
