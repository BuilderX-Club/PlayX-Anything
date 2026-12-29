# 单核星港 / Starport CPU

[调度模型](../../examples/scheduler.js) · [回放](../../examples/scheduler-offline.json) · [测试](../../tests/scheduler.test.js)

- [OSTEP 第七章 · Scheduling](https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-sched.pdf) 分开计算响应时间与周转时间。星港里的首次等待等于首次运行时刻减抵达时刻，周转等于完成时刻减抵达时刻。未运行的进程展示等到现在的时长。平均周转只统计已完成项。
- [OSTEP Homework · cpu-sched](https://github.com/remzi-arpacidusseau/ostep-homework/blob/master/cpu-sched/README.md) 启发了同场比较调度算法的玩法。游戏使用独立时间片模拟，没有引入 Python、外部代码或资产。在此基础上增加分时抵达、逐拍手动抢占与硬截止时间。

点飞船或按 1–4，花一拍推进一个就绪进程。Q 按轮转策略取队首，新到进程在刚运行过的进程之前入队。S 或空格按最短剩余时间策略运行一拍，平局取编号较小者。U 撤销，R 重玩，L 切换语言。结果页空格继续。

四关都使用单核、已知工作量、零切换耗时，无主动空转。首次等待上限允许恰好在边界时刻开始。即使把后续所有时间留给一个任务也无法如期完工时，游戏会提前提示失败。第一关可以连续用短优先。后三关单用两种内置策略都无法通关，玩家需自行观察下一次抵达和各任务截止时间。

第四关加入固定时长、可并行的 I/O。A 和 B 首次运行一拍后分别阻塞 4 拍和 2 拍。阻塞时不能运行，但其他进程仍然可以占用处理器。唤醒时进入就绪队列，当拍显示唤醒提示。每个进程最多阻塞一次。切换开销、设备竞争和空闲处理器时间未建模。

## 双槽挑战

[参考关卡](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/os-clinic/ga.json)在俯视像素诊室里组织进程和挂起状态。本作把内存换出与星港调度联动，使用机翼、姿态喷流、起落架、驻留光环和行星带表达不同状态。参考 [CPU Scheduling Visualizer](https://github.com/mohargorai/cpu-scheduling-visualizer) 的时间轴比较方法，并参考 [OS Simulator Java](https://github.com/fatimahaldawood/os-simulator-java) 同时呈现调度、内存分配与替换的思路。这里的常驻槽以任务为单位，未模拟真实分页。

开局点 M 挑选全程保留槽位的进程，其余进程共用一个槽。顶替尚未完成的进程计一次换出，包括仍在等 I/O 的进程，最多两次。已完成进程可免费替换。撤销会用完整时间线重算槽位。第四关同一调度序列固定 A 可过，固定 C 会超额。本作只模拟驻留和换出次数，保留槽全程专用，不计换入时延，未实现七状态模型。迁移候选是在同一条操作回放上替换资源策略，隔离选择的代价。

## 前版记录 · 轨道船厂与运行状态

[参考关卡](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/os-clinic/ga.json)用不同房间表现进程流转。星港的纵深由远处居住舱、近处桁架和四组起飞台分开。对照 [Kenney 的飞船构型合集](https://www.kenney.nl/assets/space-shooter-redux) 观察主体、推进器和机翼的剪影分工。所有喷口、舷窗和机型在本地独立绘制，未打包素材。

四个进程分别用三角截击机、飞碟、前掠翼与重载舱形。机翼根部负责开合，发动机挂载在机翼上，抢占和起飞改变升力与喷流长度。I/O 阻塞时接入橙色管线，落架、熄火。状态标签继续作为准确反馈，避免只靠颜色或动画解释。

## 整姿图集与状态动作

用 Godot 的分帧播放思路区分待命、展开和喷射。橙色三角翼、薄荷圆舱、紫色截击机和蓝色货船各占一行，进入计算时发动机点火。tweenKit 控制先蹲后升、再落位，图集只切整船。没有真实推力模型，常驻环和阻塞线仍由游戏画在舱外。

提示词摘要为四行三列透明动画表，日系赛璐璐机械设计，正视，同一行统一驾驶舱、涂装与朝向。第一列起落架着地，第二列展开机翼，第三列蓝焰点火。

参考 [Godot · AnimatedSprite2D](https://docs.godotengine.org/en/stable/classes/class_animatedsprite2d.html) 与本地只读核对的 [Forge 动作时序](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L275-L291)、[跨格检测](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L254-L263)。用透明通道检查主体范围，按画面落点校正锚点，在 60 Hz 游戏时钟采样。未复制外部代码、图片或音效。原图由内置图像工具从文字生成，[离线图集](../../skills/playx-anything/assets/landscapes/scheduler-cast.webp) 经 cwebp 编码，RGB 有损，alpha 与原 PNG 逐像素比对一致。

<details>
<summary>原创图集的生成提示与复核</summary>

> Create a professional original transparent PNG game animation sprite atlas, each cell contains one isolated complete object, same scale on one carefully aligned grid with invisible axes. Each object fully inside a separate cell with comfortable 8% gutter of TRUE TRANSPARENT ALPHA on all sides. NEVER touch adjacent objects. No checkerboard, ground, scene, text, frame, dividers, labels, white outlines or decorative effects. Follow the exact number of rows and columns. 
>
> Portrait sheet aspect 4:5, THREE columns × FOUR rows, exactly TWELVE isolated rockets. Each row keeps one distinct design over THREE frames. Identical head-on camera view of cute wide spacecraft facing the viewer, wings horizontal and nose slightly raised, cockpit visible. Rich vibrant Japanese cel-animation mecha aircraft style with crisp midnight outlines, chunky mechanical paneling, bright trim, fins, cyan cockpit glass, toy-like detailed silhouettes under violet starlight, one dominant livery per row. Row 1 amber orange angular delta-wing fighter. Row 2 mint turquoise round bulbous disk shuttle. Row 3 violet swept-wing interceptor. Row 4 periwinkle BLUE square double-engine cargo ship. Every row same three columns: left powered-down, short folded wings and lowered landing gear, center engines ready wings deployed, right wings deployed and vivid cyan jet exhaust flames UNDER the two engines as it takes off. No smoke, no ground, no surrounding debris, no stars.

实际文件 1086 × 1448，12 个主要轮廓，完全透明像素 777446 个。WebP 使用 cwebp 的 `-q 91 -alpha_q 100 -m 4 -sharp_yuv`，大小 531396 字节。轮廓数按透明度通道大于等于 70、面积超过 600 像素的八连通区域统计。此阈值用来定位本图主体，其他图需要重新检查细线和半透明边缘。

用浏览器在断网环境检查中文 1100 × 700 横屏与英文 480 × 780 模拟触屏。重点检查第一艘飞船点火，检查发动机与停靠台间隙。[原操作计划](../../examples/scheduler-offline.json) 在减动模式下执行 124 步，仅覆盖本地 HTML 中的测试路径。

</details>
