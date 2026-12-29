# 轮滑接力 · 交错和中途转交 · 2026-12-29

[四秒同输入对照](relay-comparison.mp4) 上排是旧版，下排是调整后的版本。观察第 3 至 4 秒。原路径让两位选手同时离开画面，旧的进度图案又和正在传递的信封相同。即使规则判断正确，玩家也可能看不清谁拿到了信。

## 采用依据

|参考|可迁移的观察|本次选择|
|---|---|---|
|[Godot 插值指引](https://docs.godotengine.org/en/4.8/tutorials/physics/interpolation/physics_interpolation_quick_start_guide.html)|瞬移和普通运动需要分开处理。|保留现有重置机制，将这一站改为连续的椭圆路线，移除画面两端的位置跳变。|
|[Godot CanvasItem](https://docs.godotengine.org/en/stable/classes/class_canvasitem.html)|场景层次决定遮挡，绘制顺序与游戏逻辑应能分别控制。|按脚底深度排序。演员身份和表演状态独立于绘制顺序，信件最后绘制。|
|[libGDX · Interpolation](https://github.com/libgdx/libgdx/blob/master/gdx/src/com/badlogic/gdx/math/Interpolation.java)|起点和终点可用平滑插值收速。|复用 PlayX 已有的平滑函数。接力启用缓入缓出，其他抛物动作保留原有时序。|
|[Game Developer · Common Mistakes in Game Animation](https://www.gamedeveloper.com/programming/common-mistakes-in-game-animation)|投出、接收和下一次出手之间的动作衔接，决定持物是否可信。|连续成功时取上一封信的当前坐标作为下一次起点。失误不增加成功标记，仍然保留信的归属。|

没有新增第三方运行依赖。素材、节拍和场地尺寸归[本作](../../skills/playx-anything/assets/dispatch-life.js)，[通用组件](../../skills/playx-anything/assets/motion.js)只提供闭合路径、深度顺序以及带缓动选项的交接轨迹。

## 验证范围

[单元测试](../../tests/motion.test.js) 检查路径穿过周期间隔时的连续性，另测 0.32 秒飞行在 0.24 秒被打断时的位置和最终接收点。实际四秒画布回放按 20 帧每秒采集，包含两次按键。完整[邮局操作计划](../../examples/dispatch-offline.json)另行覆盖三棒签收。回放用于动作审查，不代表物理仿真或真人试玩结果。
