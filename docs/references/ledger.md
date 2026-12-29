# 海港议息会 · 2026-12-29

[虚构沙盘](../../examples/ledger.js) · [离线测试路径](../../examples/ledger-offline.json) · [滞后和双目标测试](../../tests/ledger.test.js)

|参考|借鉴|边界|
|---|---|---|
|[Bank of England · Monetary Policy Report](https://www.bankofengland.co.uk/-/media/boe/files/monetary-policy-report/2026/november/monetary-policy-report-november-2026.pdf#page=60)|需求、价格对政策的反应存在延迟，传导速度会变。|游戏使用固定一期滞后，系数和冲击均为虚构，不能外推。|
|[MacroEconGame](https://github.com/yuchen0426/MacroEconGame)|把物价与就业目标放在同一决策中。|独立编写单人简化模拟，无外部代码或经济数据。|

按 1 降息、2 维持、3 加息。玩家看到本期在途政策和各个候选项下期的模拟结果。最后一次投票须在第九期结算，否则最后的动作没有后果。累计损失等于物价偏离目标的绝对值加上失业超标的惩罚。两组手写冲击次序分别检验是否提前调整。结束后点中间按钮回看已生效的全部利率。本游戏不提供投资、理财、实际政策建议或现实经济预测。

## 对照与迁移

[Twelve Months at the Bank](https://github.com/HKUDS/Game-Anything/blob/e6ae89180eda4937193448948601775b6346e087/games/monetary/ga.json) 对照当下预期与利率滞后的分离。[欧洲央行对前瞻指引的解释](https://www.ecb.europa.eu/ecb-and-you/explainers/tell-me/html/what-is-forward_guidance.em.html) 提供概念背景。点发言席或 G 循环选择收紧、宽松或中性。口风当期生效，非中性表态与投票不符会扣公信力，兑现可恢复。报刊网点风发言人随表态转头、张口，投票时举手。仍是八次会议的虚构模型，不复现现实政策规则。候选是即时承诺与延迟行动形成的信誉反馈。

## 前版表演复核（已由整姿动画替代）

Twelve Months at the Bank 的清单注明报刊插画、专色与新闻发布会。旧版发言人头部和手掌几乎全用圆形，表态后难看出变化。当时重新设计海港发言人侧脸、领带、翻领、眼镜和讲稿，新闻画面采用原创港口插画。参考 [Blender 形态键说明](https://docs.blender.org/manual/en/5.3/animation/shape_keys/introduction.html) 的表情分量概念，将注视方向、眉峰、下颌、嘴角与语气分开计算。表态时抬起讲稿，投票后低头，手指与纸页共用腕部变换。美术为独立绘制，无参考项目资产。

## 发言席整姿动画

《海港议息会》使用同一位虚构发言人的九张完整半身姿势。读稿时眼神落在纸面，举稿时越过镜框看听众。收紧口风后先开口摊手，再举起食指，最后停顿。投票与承诺矛盾、公信力下降，或累计偏离超过限额的 88% 时，发言人露出忧虑。胜负结果优先于一般投票，分别保留举拳微笑和垂首闭眼，直到下一局。

### 借鉴与取舍

|资料|实现与限制|
|---|---|
|[Agent Sprite Forge 的帧合约和审核图](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/build_animation_clips.py#L1150-L1240)|保留整姿、共用根点和按时长选帧的思想。PlayX 自行实现 [poseKit](../../skills/playx-anything/assets/pose.js) 和 [backdropKit.part](../../skills/playx-anything/assets/backdrop.js)。未执行该项目或复制其素材、代码。|
|[Godot SpriteFrames](https://docs.godotengine.org/en/stable/classes/class_spriteframes.html)|每张画有独立的停留时长。游戏使用 60 Hz 的整数拍，收紧表态依次停留 6、8、16、9、27 拍。切换事件从新动作的第一拍开始。没有运行时引擎依赖。|
|[Krita 动画时间轴](https://docs.krita.org/en/reference_manual/dockers/animation_timeline.html) 和 [洋葱皮](https://docs.krita.org/en/reference_manual/dockers/onion_skin.html)|按姿势顺序对照眼镜、领巾、肩部和讲台。手、纸、衣褶在同一幅画里，话筒和讲台是固定前景。实际验收采用浏览器截图。|

### 图像生成记录

内置图像生成工具从文字创建原创透明 PNG，未提供参考游戏资产。以下为核心提示词和姿势顺序，供后续创作复用。

> Square transparent PNG, exactly 9 separate waist-up illustrations in a 3 × 3 grid. Same fictional middle-aged East Asian female harbor board spokesperson, centered on the sternum, consistent scale, face turned slightly left. Original 1950s newspaper comic with variable-thickness brush contours and coarse Ben Day halftones, warm ivory, amber, vermilion and petrol blue-black. Short wavy bob, round glasses, pearl earrings, tailored blue blazer, white shirt, red scarf and round gold pin. Right hand holds an ivory briefing sheet. No visible grid, labels, text, background, podium or microphone.
>
> Row 1 reads the document, raises it while glancing above the glasses, then looks forward. Row 2 speaks with an open palm, raises one index finger decisively, then pauses with the free hand at the chest. Row 3 shows worry, a joyful smile with one raised fist, then disappointment with head bowed.

[游戏图集](../../skills/playx-anything/assets/landscapes/ledger-cast.webp) 分辨率 1254 × 1254，使用 cwebp 的 -q 94、-m 6、-sharp_yuv 和 -alpha_q 100，文件 557672 字节。用 ffmpeg 单独解码并比对两份 alpha 平面，1572516 个像素完全相同，其中 760765 个为全透明。RGB 有损压缩。图集 SHA-256 为 `fe49e74a837df38a19d269d69c7dc7b8855489b55338693660f4aeb6cd26afad`。

### 复核范围

- [源码](../../examples/ledger.js) 中 pressFrames 记录源像素裁框与躯干落点。第 4 张的摊手指尖接近格线，右边界放到 424 像素，避免把手指切掉。统一比例投影至讲台，允许头部、肩部和纸张自然偏移。新角色需要重新标定裁框和落点。
- [动作与规则单测](../../tests/ledger.test.js) 包含非均匀时长、打断、终态、减动、图集边界和透明标志。浏览器断网读取本地 HTML，960 × 600 横屏、480 × 760 竖屏与两倍像素密度的近景各检查 85 步。原 [70 步计划](../../examples/ledger-offline.json) 另以减动设置执行。手机视窗为触控模拟。
- 手机端将发言窗口从 102 设计像素增至 151，同步调整图表纵向尺寸和发言点击范围。票数、投票逻辑、触发按键和公信力计算不变。低动态偏好直接显示代表动作，不播放过渡。
- 此处为手工安排停格时长的九姿势动画。没有生成连续补间或逐音素口型。不同姿势间头发、手指和纸张细节会有小幅变化，像素测试不能代替目测。
