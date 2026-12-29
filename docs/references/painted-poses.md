# 整姿动画实作 · 四款角色与《雾都灯行》

2026-12-29。本次实现从[源码分析方案](sprite-forge-plan.md)的全身母版、动作分期、根点登记做起。四款保留原玩法操作，重庆独立游戏用同一工具验证横版动作。参考仓库为 [Agent Sprite Forge 1.1.3](https://github.com/0x0funky/agent-sprite-forge/tree/76e432ef1901038731ef4404508fe63ab9468342)。阅读其源码、方法、展示与局限后在 PlayX 自行实现，未执行上游生成服务或复制示例程序、地图、角色与关卡。当前仅覆盖下列制作环节。

## 直接看

- [四款前后对照](../../out/PlayX-Cast-Review.html)使用两版 PlayX 同组输入各四秒。原速先看意图，再用半速、暂停、单帧看握持和落脚。不是竞品运行录像。
- [重庆样片](../../out/PlayX-Emberline.html) · [通关实录](../../out/Emberline.mp4) · [独立 ZIP](../../out/Emberline-release/game.zip) · [验证报告](../../out/Emberline-release/report.json)
- [场景和乐手生成提示](emberline-prompts.json) · [所有成品 WebP](../../skills/playx-anything/assets/landscapes) · [其他三款各自提示](fronts.md)及下表所列笔记。资产均由内置 imagegen 制作。乐手沿用 PlayX 上轮的三张自有头像作为身份参考。

## 从源代码到 PlayX

|读到的机制|实作位置与检验|边界|
|---|---|---|
|[母版的身份与画风分离](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/master_still.py#L512-L536)与[动作规划](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/animation-planning.md)|角色和固定手持物作为一个完整轮廓绘制，角色明暗、材质、服装随画风变化。头、手和乐器无需各自被拉到同一套骨架。|新道具、强透视或完全换装需要相应新画稿。|
|[图集与裁切](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/assemble_frames.py#L745-L828)和[局部修手](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/painted_motion.py#L2301-L2350)|[atlas.mjs](../../skills/playx-anything/scripts/atlas.mjs)用八邻域找可见块，给出边缘告警、面积、零碎像素和真实包围框。乐队与重庆图均逐图复核，保留透明边距和人工登记点。|检测仅是辅助。两个角色贴到一起会被视为一个区域，断开的道具要人工归组。未自动修手。|
|[动作时长与步幅定义](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L288-L350)与[运行时约定](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/runtime-integration.md)|[poseKit](../../skills/playx-anything/assets/pose.js)接受作品传入的时长和姿势。乐队和发言按秒采样，奔跑按落地路程采样。[stage.mjs](../../skills/playx-anything/scripts/stage.mjs)只向调用的作品注入。帧的持续时间和姿势内容独立，碰撞、计分与指令受理仍由游戏控制。|支持循环、单次停帧和距离采样。没接入整套视频抽帧、引擎导出、自动补间或语音口型。|
|[检查结果的边界](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/docs/known-limitations.md)|[运行指引](../../skills/playx-anything/references/motion.md#painted-pose-sequences)与[通用测试](../../tests/pose.test.js)。减动模式跑规则，正常模式录制相同操作；竖屏检查界面。|自动回放通过不证明美术自然或物理手机性能。|

## 四款角色

|游戏与对标|完整姿势|观察点|
|---|---:|---|
|[和弦渡船](../../examples/resonance.js) · Street Band|15|三人各五姿。鼓手起落、吹奏者吸气与吹口、拨弦手扫弦、全体失误松肩。试听有预备帧，实战按键先判定，击中帧不晚于判定后第一帧。|
|[晒盐湾值班簿](fronts.md) · Tomorrow's Sky|9|同一个盐工观察、扶帽、推耙回拉、喜悦和失落。手型、袖口、长杆与重心一起读。|
|[海港议息会](ledger.md) · Twelve Months at the Bank|9|低头读稿、停顿、抬眼、表态和结局各自有画稿。眼镜与眉眼关系、手和讲稿相互遮挡。|
|[钟楼听证会](hearing.md) · Objection!|15|兔、狐、鸮共三行，旁听、开口、强调、失落与核准。保留固定持卷侧，避免镜像时突然换手。|

## 重庆 · 雾都灯行

[游戏源码](../../examples/emberline.js) · [操作脚本](../../examples/emberline-offline.json) · [模型测试](../../tests/emberline.test.js)。灵感来自 [Forge 可玩展示](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/docs/playable-games.md)将角色放回可交互环境的做法。场景取洪崖洞、嘉陵江、千厮门大桥和索道的视觉意象。索道与桥同框是虚构构图，三段路线不对应真实通行路线。参考 [重庆城市风貌资料](https://www.ichongqing.info/2026/05/15/chongqing-chengli-the-new-look-of-old-chongqing-lets-meet/)。

跑动八姿结合站立、跃起、收腿与落地共十二姿。通过实际地面里程推进步态。背景、索道、屋顶、鱼灯和近景火花独立绘制。双跳消耗一颗火种，金鲤补充火种。点灯窗口与连击奖励分开，三段可少点一盏，多点可争取高分。研究 [Godot Platformer Toolkit](https://github.com/enea-codes/godot-platformer-toolkit) 的边缘容错和输入缓存思路，及 [Godot 角色控制说明](https://docs.godotengine.org/en/latest/tutorials/physics/using_character_body_2d.html)，未导入程序或引擎。PlayX 的离台宽限为 82 毫秒，落地指令缓存为 120 毫秒，仅用于本作。角色碰撞用落脚位置与平台相交，角色图集不改变物理范围。

中文横屏键盘和英文竖屏触摸模拟均完成三段，最终都为 3,155 分。附带的完整视频是中文普通动效无声回放。游戏有可关闭的操作音效。实机输入来自脚本，未进行真人难度测试。关键动作由分帧插画表达，装束和手部可能在同一角色不同画面间有轻微差异。三段共用同一片江岸，按速度、跨度和高度组织挑战。
