# 云雾茶坊 · 2026-12-29

一次操作把选中的源壶倒入目标壶，直至源壶空或目标壶满。没有外部水源，倒出量和倒入量相同。按数字 1 到 4 依次选壶，也可以触摸壶身。U 撤销，H 从当前位置求提示，C 重来本关，空格进入下一单，R 从头开始，L 切换语言。

|来源|方法|采用情况|
|---|---|---|
|[NetworkX · Shortest Paths](https://networkx.org/documentation/stable/reference/algorithms/shortest_paths.html)|每条边代价相同，可以用广度优先搜索求最少边数。|把各壶当前液量作为结点，把一次合法倾倒作为单向边。记录前驱和转移方向，按需回溯动作。|
|[Water jugs BFS solver](https://github.com/dylmart/water-jugs-BFS-solver)|从水壶谜题的最短解反推可行操作。|参考项目介绍，没有接入 Python 代码。只需要一条最短路径，避免为每个结点复制历史。|

[测试](../../tests/pour.test.js) 独立按逐层枚举检查最短步数分别为 2、6、7、9。离线路径覆盖空壶、提示、失败、撤销、四关最优解与重新开局。每关最多允许比最短多两步。仅演示整数容量、不可半途停下的规则，流体外观为动画示意。

[源码](../../examples/pour.js) · [测试操作序列](../../examples/pour-offline.json)

## 第二轮对标与试验

[Game-Anything 清单](https://raw.githubusercontent.com/HKUDS/Game-Anything/e6ae89180eda4937193448948601775b6346e087/games/garden/ga.json) 保留定容倒水，采用二维青瓷茶具。T 可切换热茶单，每倒一份消耗一点热，红标壶倒出时消耗四点。提示与验收同步改为最小耗热。借鉴 [NetworkX Dijkstra](https://networkx.org/documentation/stable/reference/algorithms/generated/networkx.algorithms.shortest_paths.weighted.dijkstra_path.html) 的非负边权最短路，不接入依赖。第一份热茶最少六步的路线要 35 热，七步路线只要 31 热。迁移候选为复用合法操作，按不同目标更换路径代价。茶汽、杯把、转动均为二维绘制，未模拟流体动力。

## 前版记录 · 第三轮画面与动作

原图只抬杯少许，茶水以倒弧线向上跨越画面。参考 [img2threejs 的动态杯液](https://github.com/god2father/img2threejs) 及 [2D Liquid Simulator](https://github.com/L-Marcel/2D-Liquid-Simulator)，将出水杯移动到目标上方，沿壶口旋转，定点落茶，烧制纹和刻度随杯移动。液体在容器截面上二分求水平线，动作前后读数仍取整数。背景使用原创松林窗景和独立振翅的鹤群。未引入 WebGL 或流体求解器，液面为矩形截面近似。

## 整姿图集与状态动作

参考 Krita 的关键帧停留时长。茶坊以水墨丹顶鹤作为旁观者，选壶、倾倒、无效操作与交付分别触发侧目、低头、惊讶与展翅。横屏落脚在桌面，竖屏改为壶后栖架。壶内茶汤仍按实际液量求倾角和液面，没有把读数烘焙进图像。展翅姿势的翼尖越过等宽分栏，改用独立矩形。

提示词摘要为三列两行中国写意水彩丹顶鹤，全身朝左，象牙白羽毛、墨黑颈尾与朱砂冠，保持双脚可见。上排静立、俯视、深俯，下排回颈、举翼、展翅。

参考 [Krita · Animation Timeline](https://docs.krita.org/en/reference_manual/dockers/animation_timeline.html?highlight=onion+skin) 与本地只读核对的 [Forge 动作时序](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L275-L291)、[跨格检测](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L254-L263)。用透明通道检查主体范围，按画面落点校正锚点，在 60 Hz 游戏时钟采样。未复制外部代码、图片或音效。原图由内置图像工具从文字生成，[离线图集](../../skills/playx-anything/assets/landscapes/pour-cast.webp) 经 cwebp 编码，RGB 有损，alpha 与原 PNG 逐像素比对一致。

<details>
<summary>原创图集的生成提示与复核</summary>

> Create a professional original transparent PNG game animation sprite atlas, each cell contains one isolated complete object, same scale on one carefully aligned grid with invisible axes. Each object fully inside a separate cell with comfortable 8% gutter of TRUE TRANSPARENT ALPHA on all sides. NEVER touch adjacent objects. No checkerboard, ground, scene, text, frame, dividers, labels, white outlines or decorative effects. Follow the exact number of rows and columns. 
>
> Landscape sheet THREE columns by TWO rows, exactly SIX FULL BODY poses of one small elegant red-crowned crane tea garden companion. Standing on two dark slender legs pointing left. Loose artisanal Chinese watercolor ink and wash with delicate textured brushwork, warm ivory feathers edged with dark charcoal, black neck and tail, tiny vermilion crown. A long delicate ocher beak. Muted celadon jade highlights. Deliberately hand-drawn serene literati album style; readable naturalistic proportions for a miniature icon. Top row left quietly watching toward the left, top center inclines neck downward to look at a cup, top right bows neck deep to inspect something below. Bottom left folding neck back slightly surprised, bottom middle opening wings high in pleasure, bottom right wings fully spread horizontally preparing to settle. Keep complete bird, including both feet and every feather tip, INSIDE its cell, equal size. No watercolor paper background, no water, no perch, no landscape, no loose brush marks or text.

实际文件 1536 × 1024，6 个主要轮廓，完全透明像素 1178570 个。WebP 使用 cwebp 的 `-q 91 -alpha_q 100 -m 4 -sharp_yuv`，大小 233280 字节。轮廓数按透明度通道大于等于 70、面积超过 600 像素的八连通区域统计。此阈值用来定位本图主体，其他图需要重新检查细线和半透明边缘。

用浏览器在断网环境检查中文 1100 × 700 横屏与英文 480 × 850 模拟触屏。重点检查倾倒时低头，完成后展翅，检查桌面和栖架落脚点。[原操作计划](../../examples/pour-offline.json) 在减动模式下执行 118 步，仅覆盖本地 HTML 中的测试路径。

</details>
