# 行走时手臂反折与自然摆臂 · 2026-12-29

## 现场

《万物邮局》第一站左下角的两个路人走路时，双手挤在胸口，远侧肘关节有时高过肩线。两人继承了柜员端物时的手腕偏移，行走又在这个短距离目标上叠加摆幅。两节手臂按目标倒推时，肘部折回了身体。

## 查阅的五条资料

|来源与定位|留存的方法|采用情况|
|---|---|---|
|[Duik · Walk / Run Cycle](https://github.com/RxLaboratory/Duik/blob/master/src-docs/docs/guide/automation/walk-run.md) · 搜索 FK|空手步态从肩、肘各自的旋转出发。需要固定手部位置的动作交给目标约束。|采用控制分工。Duik 面向 After Effects，未接入或复制其代码。|
|[skinview3d · WalkingAnimation](https://github.com/bs-community/skinview3d/blob/master/src/animation.ts#L147-L164) · arm swing|左右手错开半个周期，同侧手脚反向摆动。|借鉴相位关系。PlayX 以路程和步幅驱动两节手臂，不依赖其三维角色模型。|
|[Animation Mentor · Jason Martinsen](https://www.animationmentor.com/blog/tutorial-animating-human-walk-cycle/) · 2025-07-07|先看接触姿势和重心，再让上臂、前臂与手腕的运动略有先后，最后检查脚滑和停步。|复核时补查。前臂已有小幅滞后，独立腕部旋转仍可改进。|
|[YouTube · Walk Cycle in 15 Steps](https://www.youtube.com/watch?v=4Icj7fhPZbs&t=2141s) · 35:41，步骤 11|手臂摆动章节可与分帧回放对照。|仅核对公开章节说明，保留时间定位，未观看全片。|
|[Reddit · r/animation 步态点评](https://www.reddit.com/r/animation/comments/1yqvwrz/i_animated_a_walk_cycle/) · 2026-12-22|用户指出双臂向前戳、同侧手脚同步会让步态像跳舞。单看双手容易漏掉躯干和支撑脚。|作为观察线索。社区意见不能代替动作测试。|

GitHub 本次读取的是 master 分支，未取得提交号，不作版本锁定。仅保留方法摘要、链接和自主验证资料，不收录第三方媒体或整仓代码。

## 实施与复测

- [动作解算](../../skills/playx-anything/assets/puppet.js) 中空手走路以肩关节角度和肘部弯曲量生成手腕位置，再沿用原来的骨长约束。默认允许单臂切回抓握。滑行、持物和手工锁定的手臂独立处理。
- [第一站调度](../../skills/playx-anything/assets/dispatch-life.js) 单独设置路人体型、步幅与通道。角色的尺寸不要直接迁移到其他游戏。
- [回归测试](../../tests/motion.test.js) 覆盖不同臂长、左右朝向、完整步幅与单手固定目标。复查时先看动作顶点是否反折，再看手臂是否和同侧腿反向。
- [本地修复前后对照](walk-comparison.mp4) 上排为旧版，下排为新版。两段按相同视窗截取，路人路线也有调整。
