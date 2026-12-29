# 视频转动作、补间与整姿图集

2026-12-29 · PlayX 本地制作流程。延续[上一轮四款角色实作](painted-poses.md)，本轮对另外 20 款分别画整姿。没有把竞品图或上游素材放进游戏。原 24 款共用姿势时钟，玩法状态、姿势、时长与锚点由各自的作品提供。

[20 款新版对照](../../out/PlayX-20-Review.html) · [24 款试玩](../../out/PlayX-24.html) · [补间实验](../../out/PlayX-Motion-Lab.html) · [金鲤交互](../../out/motion-pass/Koi-v2.html) · [英文创作手册](../../skills/playx-anything/references/motion.md#from-a-brief-or-recording-to-a-playable-motion)

## 代码与取舍

逐段对读 [Agent Sprite Forge 76e432e](https://github.com/0x0funky/agent-sprite-forge/tree/76e432ef1901038731ef4404508fe63ab9468342) 的实现。按扩展名统计有 240 个 Python 文件，含测试与分发副本，不能当成独立模块数。保留上游仓库作只读研究。本地新增相同目的的独立实现，没有修改上游副本、移植其源码、安装其模型或连接收费服务。

|参考实现|对应选择|
|---|---|
|[Forge 画姿与中间画](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/painted_motion.py#L802-L850)、[单帧返修](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/painted_motion.py#L917-L961)|plan 分开生成母版、整姿、视频、补间、返修、复查。保留动作接触点与输入意图。图像模型仍由创作 Agent 调用。|
|[Forge 视频处理](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/video2dsprite.py#L1624-L1658)、[事件重定时](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/retime.py#L498-L590)、[图集回读](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/engine_export.py#L1804-L1819)|Python 作离线编译，解码后统一缩放、根点登记、按 60 Hz 分配时长。无损 WebP 写后复核透明度和可见像素。运行时只嵌入被选的成品和帧表。|
|[FFmpeg 滤镜](https://ffmpeg.org/ffmpeg-filters.html)、[OpenCV 光流](https://docs.opencv.org/4.13.0/d4/dee/tutorial_optical_flow.html)|视频解码用 FFmpeg，去背和预乘用 NumPy，Farnebäck 双向稠密光流估计过渡。Lucas–Kanade 前后跟踪指定点，不输出人体骨架。原图颜色接近键色、遮挡和快速变化都可能失效。|
|[SciPy PCHIP](https://docs.scipy.org/doc/scipy/reference/generated/scipy.interpolate.PchipInterpolator.html)、[Blender 中间帧](https://docs.blender.org/manual/en/2.83/grease_pencil/animation/interpolation.html)|运行时在 JavaScript 侧对连续数值计算分段三次 Hermite 曲线，内点用加权调和斜率，端点使用相邻割线。角度需先解绕。手指换握、击打、碰撞与语义状态不做数值混合。|
|[Google FILM](https://github.com/google-research/frame-interpolation)|大运动插帧的后续比较对象。未集成、下载或运行权重。当前优先本地 CPU 可复验路径，不声称达到神经插帧的效果。|

## 从制作到交付

本地使用 Python 3.12、NumPy 2.6.0、opencv-python-headless 4.14.0.94、FFmpeg 和 ffprobe。预览和游戏只需浏览器。其他机器可建私有环境，令 PLAYX_PYTHON 指向该环境的 Python，再安装 [requirements-motion.txt](../../skills/playx-anything/scripts/requirements-motion.txt)。只有视频处理环节需要 Python。项目默认查找 .cache/motion-tools，单独安装 Skill 可用 `node scripts/motion.mjs` 代替 `node cli.js motion`。

1. **计划与提示**。使用[领航船简报](../../out/motion-pass/beacon.json)或[另一题材](../../out/motion-pass/brief.json)生成提示包。定稿身份和世界风格，检查原画在目标场景里的可读性。生成工具需要单独附上授权参考。命令不会上传素材或替创作者批准。
2. **二选一制作**。有规则图集就用 fit，检查分区、修正局部支点。道具分离、跨格或贴边会停止，手工写 box 和 pivot 后再继续。用视频就指定起点、帧率、采样量和选区，有透明度、平整色键或明确保留背景三种处理。视频路径不要求先做图集。
3. **补间与返修**。factor 为每个允许插入的曝光段分配的最多子帧数，默认 1。hold 为零起始的保留段。高误差时保留原画，查 report.json 和 repairs.txt，参考 04-between 与 05-repair 对指定区间补画。新增过渡时分配原段时长，不后移接触。工具不自行重调线上生成模型。
4. **预览与回归**。preview.html 中按空格播放，左右键逐个 60 Hz 时钟刻度，B 看明暗底。原速观察角色，慢放检查边缘、手部和道具。确认后用 build 绑定到真实游戏，重放最终 ZIP。时钟可恢复，按键结果由玩法层决定。
5. **可选点轨迹**。用 track 给出裁区内可见特征的归一化起点，脚本输出二维轨迹。丢点后返回 null，保持安全姿态或另起一段重新标点。仅靠像素无法区分镜头移动和角色自身移动。跟踪点不是自动识别的骨骼。

在项目根目录复验，以下为不同路径的例子。目标目录和文件均需空名。打包测试浏览器按主机规则启动。

```sh
node cli.js motion plan out/motion-pass/beacon.json out/new-prompts
node cli.js motion fit out/new-prompts/timing.json skills/playx-anything/assets/landscapes/beacon-cast.webp out/registered.json
node cli.js motion bake out/motion-pass/boat-fit.json out/new-boat
node cli.js motion bake out/motion-pass/video-key.json out/new-koi
node cli.js motion build out/new-koi out/motion-pass/scene.js out/new-koi.html
node cli.js motion bake out/motion-pass/track.json out/new-track
```

注册后需检查原画再定 factor 和 maxSide。本次 [boat-fit.json](../../out/motion-pass/boat-fit.json) 取 3 和 224。ZIP 包内使用相同目录结构，若没有主仓库的 cli.js，将命令前缀换成 `node skills/playx-anything/scripts/motion.mjs`。

## 实测与失败样例

|输入|输出和验收|
|---|---|
|[金鲤绿幕测试片](../../out/motion-pass/koi.mp4)|从 PlayX 重庆原创鱼灯制成的受控 2 秒动画。24 个采样点变为 72 帧，保持 120 个刻度。透明输出再嵌入[交互测试](../../out/motion-pass/Koi-v2.html)，17 步断网验收。无真人动作捕捉结论。|
|[重庆实机](../../out/Emberline.mp4)的索道裁区|[20 帧变为 52 帧](../../out/motion-pass/clip-v2/preview.html)，3 段保留原画，保留背景。另测 33 帧特征跟踪，window 在索引 12 丢失并停止，见[跟踪报告](../../out/motion-pass/track-v2/report.json)。|
|[拖船整姿](../../out/motion-pass/boat-v2/preview.html)|首轮只看整幅前景，船身掩盖了小面积举灯重影。增加变化区域误差检测，第一段变化区坏点约 71%。最终 6 张得到 8 帧，仅起航回正区间通过，另有 3 个返修区间与 1 次锁定。原游戏仍保留绘制动作。|
|[鼓手](../../out/motion-pass/drummer-v2/preview.html)|大幅换姿导致 2 段双向误差超限，另 1 段为主动保护的击打。4 张保持 4 张，见[返修提示](../../out/motion-pass/drummer-v2/repairs.txt)。|

默认全前景和变化区的门槛分别为 0.22 与 0.36，只是这版的启发式参数。结果只说明通过或被保留，没有自动判定画风、五官和人体自然度。不能据此声称与上游全部功能等价。主游戏采用按题材绘制的整姿与数值轨迹，光流候选单独审阅，不把所有画面强行平滑。

## 二十款逐项记录

|游戏|动作方式|实包离线步骤|
|---|---|---:|
|[海橙大道](offset.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/offset-cast.webp)|58|
|[纸鹤字坊](radicals.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/radicals-cast.webp) · 数值补间|77|
|[巡星灯塔](periapsis.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/periapsis-cast.webp)|65|
|[月翅标本室](moonhouse.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/moonhouse-cast.webp) · 数值补间|87|
|[星港修理铺](queuecare.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/queuecare-cast.webp)|90|
|[雾岭试车局](span.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/span-cast.webp)|59|
|[潮间八季](lagoon.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/lagoon-cast.webp)|97|
|[潮汐灯塔](gridlight.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/gridlight-cast.webp)|63|
|[星砂铸造局](stoich.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/stoich-cast.webp) · 数值补间|63|
|[风鲸航线](lift.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/lift-cast.webp)|49|
|[潮汐编队](sequence.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/sequence-cast.webp)|49|
|[浮光守夜](reserve.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/reserve-cast.webp)|58|
|[风的留白](pigment.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/pigment-cast.webp) · 数值补间|30|
|[星钟回廊](echobells.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/echobells-cast.webp)|48|
|[风中纸翼](gust.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/gust-cast.webp) · 数值补间|45|
|[云雾茶坊](pour.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/pour-cast.webp)|118|
|[雾岬灯语](beacon.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/beacon-cast.webp) · 数值补间|130|
|[猫咪抽抽乐](balance.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/balance-cast.webp) · 数值补间|57|
|[单核星港](scheduler.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/scheduler-cast.webp) · 数值补间|124|
|[铜色山口](slalom.md)|[独立整姿图集](../../skills/playx-anything/assets/landscapes/slalom-cast.webp)|92|
