# 握持、交接与支撑脚 · 2026-12-29

[打开四格实机回放](contact-review.mp4) · [相关问题：步态摆臂](walk-cycle.md)

上排为第一站的轻装步行和第十站的雨伞，下排为第十一站的接力与第十六站的持信。回放从实际 Canvas 采集，使用固定时钟。它不能证明设备帧率或其他地形上的效果。

## 原因与修改

雨伞先前跟随人物中心，手臂却沿独立轨迹摆动。现在先求出手掌位置，再让伞柄的局部握点落在那里。伞骨、伞面与把手共用变换，另一只手仍可摆动。兔子的信封改成握住纸边。接力时保存发件人出手那一帧的位置，之后只追踪收件人，失败时保留原持有人。当前接力用视觉弧线，不用于碰撞模拟。

转身时，落脚偏移还在跟骨盆一起旋转。现在接触阶段记住水平世界坐标，抬脚后平滑退出。脚落得太远时允许在腿长约束内下沉重心。只为明确启用的步行动作生效，不用于滑轮或飞行。

## 资料和取舍

|来源|保留的方法|项目取舍|
|---|---|---|
|[Godot · BoneAttachment3D](https://docs.godotengine.org/en/stable/classes/class_boneattachment3d.html)|骨骼可作为外部节点的运动参考，需明确谁驱动谁。|借鉴从手腕驱动道具的思路。二维 Canvas 直接计算旋转、缩放和偏移，未引入引擎。|
|[Spine · 骨骼与附件层次](https://github.com/EsotericSoftware/spine-runtimes/blob/4.3/spine-c/docs.md)|先更新骨骼与约束，再根据关节世界变换定位附件。|仅参考公开运行时文档，未复制代码、引入运行时或假设授权。|
|[The Orange Duck · Inverse Kinematics and Foot Locking](https://www.theorangeduck.com/page/inverse-kinematics-foot-locking)|区分接触与摆动阶段，锁定支撑期的位置，释放时避免突然跳动。|直接使用已有步态相位。选择水平锚点和缓动，没有移植全文的三维脚趾解算或接触自动标注。|
|[Reddit · Blender 物体和手的约束](https://www.reddit.com/r/blenderhelp/comments/1bfdc4w/)|当物体本身是固定把手，手才是需要被约束的一方。|社区讨论只作排查线索。用固定把手与随手移动的信封分别验证两种控制关系。|

## 如何复测

在仓库根目录运行 `node --test tests/motion.test.js`。其中支撑脚测试按每秒 60 次、10 秒、18 段支撑采样，记录每段实际脚尖横坐标相对该段首帧的最大偏移。相同输入下，未启用锚点为 9.58，启用后为 1.04 个逻辑画布单位。仅对该条模拟轨迹成立。转身、移动地面和陡坡还需要另测。

[运动组件](../../skills/playx-anything/assets/motion.js) · [关节解算](../../skills/playx-anything/assets/puppet.js) · [交互场景](../../skills/playx-anything/assets/dispatch-life.js) · [回归测试](../../tests/motion.test.js)
