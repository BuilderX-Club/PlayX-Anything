# 复杂背景人物分割、全身骨骼捕捉与生成式大动作补帧

2026-12-29 · PlayX 本地离线制作体系升级记录。延续 [20 款整姿与光流补间](video-motion.md) 与 [全姿绘制规范](painted-poses.md)，本轮并行补齐复杂背景自动主体分割、完整人体骨骼捕捉与跨体型重定向、以及 Practical-RIFE 神经插帧 + Agent Sprite Forge 风格大动作生成配准补帧三条技术链路，并在《雾都灯行》《和弦渡船》《晒盐湾值班簿》《海港议息会》《钟楼听证会》等实机场景验证。

[新一代动作与骨骼综合对照实验室](../../out/PlayX-Forge-Next-Lab.html) · [跨体型实时骨骼重定向舞台](../../out/pose-pass/Skeleton-Retarget.html) · [复杂背景自动抠像实机舞台](../../out/seg-pass/Segmented-Stage.html) · [新版《雾都灯行》试玩](../../out/PlayX-Emberline.html) · [英文创作规范](../../skills/playx-anything/references/motion.md)

## 一、开源调研与 Agent Sprite Forge 深度对读

本轮继续只读研读本地 [Agent Sprite Forge 76e432e](https://github.com/0x0funky/agent-sprite-forge/tree/76e432ef1901038731ef4404508fe63ab9468342) 源码，并系统对比当前开源社区在复杂背景分割、2D/艺术风格人体姿态估计、大位移帧内插上的成熟项目与许可条款，按“制作期重计算（Python + ONNX Runtime CPU）、运行期零权重纯离线（WebP 图集 / 紧凑 JSON + Canvas）”原则自主实现，不拷贝上游代码，不向玩家导出包打入任何模型权重。

| 能力域 | 调研的成熟开源项目 / 文献 | 核心借鉴与本地工程改进 | 许可与权重处理 |
|---|---|---|---|
| **复杂背景自动分割** (`segment_subject.py`) | [DIS / IS-Net](https://github.com/xuebinqin/DIS) · [SkyTNT anime-segmentation](https://github.com/SkyTNT/anime-segmentation) · [U-2-Net](https://github.com/xuebinqin/U-2-Net) · [Megvii YOLOX](https://github.com/Megvii-BaseDetection/YOLOX) · [danielgatis/rembg](https://github.com/danielgatis/rembg) · [Forge `forge_matte.py`](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/forge_matte.py#L1-L160) · [Forge `register_clip.py`](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/register_clip.py#L1-L120) | 解决大图小角色漏检与跨画风失效：建立三层定位（提示框/种子点 → YOLOX 目标检测与弹道跳跃跨帧追踪 → 离线运动显著性 + GrabCut 兜底）；首创**目标框覆盖率多模型自动校准**（在赛璐璐水彩与复古报刊版画间自动择优 `isnetis` 与 `isnet-general-use`）；引入连通域持握道具保留、施密特触发器时序掩码迟滞（抑制水面与火花闪烁）、邻域背景线性解混去色溢、`alpha <= 4` 卫生清零与**按运动并集框构造配准**（保留真实跳跃高度）。 | 全部权重为 Apache-2.0（`rembg` 封装为 MIT），仅存于本地 `.cache/seg-models/`，不随仓库或游戏分发 |
| **全身骨骼捕捉与重定向** (`pose_capture.py` + `skeleton.js`) | [OpenMMLab MMPose / RTMPose](https://github.com/open-mmlab/mmpose) · [Human-Art Dataset (CVPR 2023)](https://github.com/IDEA-Research/HumanArt) · [Tau-J/rtmlib](https://github.com/Tau-J/rtmlib) · [Google MediaPipe Pose Landmarker](https://github.com/google-ai-edge/mediapipe) · [1€ Filter (CHI 2012)](https://cristal.univ-lille.fr/~casiez/1euro/) · [Forge `gait_loop.py`](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/gait_loop.py#L1-L140) · [Forge `retime.py`](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/video2dsprite/scripts/retime.py#L275-L340) | 纯自然人姿态模型在动漫侧身腾空帧漏检率高达 50%。引入经 **Human-Art**（涵盖水彩、版画、卡通、水墨与真人）联合训练的 `YOLOX-HumanArt` + `RTMPose-M Halpe-26` SimCC ONNX，并与 MediaPipe 33 点 3D 世界坐标融合；提取 23 个命名语义关节、短缺口（$\le 3$ 帧）极坐标保骨长插值、零相位 1€ 滤波、自适应地面足底接触检测与步态周期谐波分析；运行时 `skeletonKit` 以正向运动学 + 透视缩减肩胯排布 + 双骨解析 IK + 盆骨自适应下沉实现**跨任意身材比例零拉伸重定向**。 | OpenMMLab 与 MediaPipe 均为 Apache-2.0；运行时仅嵌入几 KB 的 `playx/pose/1` 关键点 JSON 与纯 JS `skeletonKit` |
| **大动作补帧与神经插帧** (`neural_between.py` + `generative_between.py`) | [Practical-RIFE v4.25 lite](https://github.com/hzwer/Practical-RIFE) · [Google Research FILM](https://github.com/google-research/frame-interpolation) · [Smith & Blinn Blue Screen Matting (SIGGRAPH 1996)](https://dl.acm.org/doi/10.1145/237170.237263) · [Forge `painted_motion.py`](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/painted_motion.py#L802-L961) · [Forge `sheet_qc.py`](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/scripts/sheet_qc.py#L1-L120) | 对透明精灵采用**黑白双底三角法恢复精确 Alpha**，驱动显式时间步 `IFNet_HDv3`；建立客观**解剖与剪影重影门禁**（半透明鬼影膨胀率、前景质量守恒、运动区梯度锐度保持率、连通碎裂检测），自动拦截断棍与双腿重影；对被门禁拦截的拓扑大动作，输出 Forge 风格对齐参考板（`before \| slot \| after` + 足底/头顶包络线），对生成整姿做 YCbCr 软抠像去溢色、足底相关锁定 / 空中抛物线顶点配准、CIE Lab 色板偏离诊断与**严格保总 Tick 数的时间轴无损嵌入**。 | Practical-RIFE 为 MIT，FILM 为 Apache-2.0（仅借鉴评估尺度思想）；玩家端仅含最终静态图集 |

## 二、复杂背景自动人物分割实机结果

在零硬编码角色坐标的前提下，对 5 款不同画风的 PlayX 实机录像共 6 个目标直接执行 `segment_subject.py`（完整数据见 `out/seg-pass/summary.json`）：

| 实机片段 | 画风与背景复杂度 | 自动定位与模型校准选择 | 检测帧 / 总帧 | 平均置信度 | 中位前景面积 (CV) | 需人工复核帧 |
|---|---|---|---:|---:|---:|---:|
| `Emberline.mp4`（雾都灯行跳跃） | 1120×630 洪崖洞多层灯火、江面反光、飘落火星、高速跨屋脊跳跃 | Tier B `YOLOX-S` + 7 帧腾空掩码闭环追踪；主选 `isnet-general-use`，空中顶点自动切 `isnetis` | 7 检测 + 7 追踪 / 14 | 0.816 | 5,704 px (0.224) | 0 |
| `resonance.mp4`（和弦渡船 · 鼓手） | 三名乐手并排、海港落日水面、木甲板纹理与底部标题栏 | `actorIndex: 0`（左乐手），自动排除紧邻萨克斯手，完整保留双鼓槌与腰鼓 | 12 / 12 | 0.975 | 14,192 px (0.028) | 0 |
| `resonance.mp4`（和弦渡船 · 班卓琴手） | 同上三人场景，裙摆大幅摆动与琴颈细长边缘 | `actorIndex: 2`（右乐手），`isnet-general-use` (0.969) | 12 / 12 | 0.962 | 12,910 px (0.070) | 0 |
| `fronts.mp4`（晒盐湾值班簿 · 盐工） | 水彩石磨风车、远山海湾与底部气压折线 UI | 自动校准命中 `isnetis`（0.954 > 0.921），完整保留斗笠、双靴与细长木盐耙 | 12 / 12 | 0.948 | 5,898 px (0.074) | 0 |
| `ledger.mp4`（海港议息会 · 发言人） | 复古暖黄报刊套印、港口铜版画底纹与文字叠层（单测 `isnetis` 仅 0.155） | 自动校准切换 `isnet-general-use`（1.023 vs 0.308），完整分离眼镜、卷发、讲稿与领结 | 12 / 12 | 0.974 | 9,718 px (0.044) | 0 |
| `hearing.mp4`（钟楼听证会 · 猫头鹰） | 拟人动物角色、木质听证席与暖色背光 | `seed: [0.75, 0.27]` 提示 + `isnet-general-use` (1.038) | 10 / 10 | 0.977 | 11,366 px (0.000) | 0 |

同时通过 `node cli.js motion bake` 与 `motion build` 将从三人海港实机视频自动抠出并经 RIFE 2x 补间的鼓手直接编译为可交互明暗切换节奏舞台 `out/seg-pass/Segmented-Stage.html`，离线校验零问题通过。

## 三、完整人体骨骼捕捉与跨体型重定向实测

在 `out/pose-pass/` 对《雾都灯行》与《和弦渡船》实机视频执行双后端融合捕捉：

- **《雾都灯行》高速侧身屋脊跳跃**：相比单跑原始 MediaPipe 基线（仅 19/38 帧检出、平均 14.29 点），引入 Top-Down `YOLOX-HumanArt` + `RTMPose-M Halpe-26` 与极坐标短缺口桥接后，在相同裁区与全跳高裁区均达到 **38 / 38 帧（100% 有效覆盖）**，平均 **22.18 / 23 个标准语义关节**，同时恢复 **34 / 38 帧 3D 米制世界坐标**，精准切分第一段屋顶左右交替触地、江面腾空区间 `[1.8s, 2.9s]` 与第二段屋顶缓冲落地。
- **《和弦渡船》三名不同朝向与遮挡乐手**：鼓手、萨克斯手（下肢受甲板与乐器部分遮挡）、班卓琴手全部达到 **38 / 38 帧（100% 覆盖）、每帧 23 / 23 满关节与 38 / 38 帧 3D 世界坐标**，自动识别出鼓手欢呼抬左膝（`LR → -R → LR`）及 `2.004 s` 律动周期。
- **跨体型零拉伸重定向验证**：将上述 5 组实机捕捉动作实时重定向至原比例信使、高挑长腿游侠（`H=154`）、二头身长臂玩偶（`H=86`，臂长占比 48%、腿长仅 28%）和宽肩重甲机兵（`H=138`）共 410 个姿态采样并开启地面锁足，四肢骨骼长度最大相对拉伸误差 $\le 6.395 \times 10^{-14}$（机器浮点精度内）。可直接打开 `out/pose-pass/Skeleton-Retarget.html` 实时交互体验。

## 四、留帧定量评测与生成式大动作补帧实机接入

### 1. 六序列留帧基准（Hold-Out Benchmark，抽去真实中间帧 $F_k$ 预测 $t=0.5$）

| 测试序列 | 留帧数 | 原画停帧 PSNR | Farnebäck 光流 PSNR / 通过率 | Practical-RIFE PSNR / 门禁通过率 | 结论 |
|---|---:|---:|---:|---:|---|
| 金鲤 12fps 常规游动 | 22 | 15.91 dB | **24.35 dB** (22/22) | **23.66 dB** (22/22) | 小步幅连续形变两者均锐利可用 |
| 金鲤 2x 大步幅摆尾 | 10 | 13.43 dB | 15.54 dB (5/10) | **17.17 dB** (**10/10**) | RIFE 平均 **+1.63 dB**（峰值 +8.3 dB），消除双尾重影 |
| 雾都灯行跨江索道（反向视差） | 18 | 20.29 dB | 24.15 dB (4/18) | **26.27 dB** (**13/18**) | RIFE **+2.12 dB**，避免光流将前景编号牌撕裂为双影 |
| 雾都灯行屋脊奔跑与灯效 | 18 | 19.34 dB | 22.05 dB (7/18) | **21.58 dB** (**18/18**) | RIFE 通过率提升 2.6 倍 |
| 领航拖船水手举灯挥手 | 4 | 18.54 dB | 19.05 dB (2/4) | **18.69 dB** (**4/4**) | RIFE 平滑抬起水手提灯手臂，无此前局部重影 |
| 和弦渡船鼓手大幅换姿原画 | 3 | 10.36 dB | 10.34 dB (**0/3 全部拦截**) | 10.26 dB (**0/3 全部拦截**) | 拓扑突变处两种光流/神经模型均产生断棍或鬼影，门禁 100% 准确拦截 |

### 2. 生成式大动作过渡帧配准与双游戏实机上线

针对被自动门禁标记为 `review-hold` 的四组典型大动作跨度，使用内置 imagegen 绘制整姿中间画（`out/motion-next/drum.png` 与 `jump.png`），经 `generative_between.py` 自动执行 `alpha <= 4` 雾气清理（分别清除 13,804 与 48,523 个微弱噪点像素）、Forge 足底带相关锁定 / 空中抛物线高度配准与 CIE Lab 色差核验（$\Delta E = 3.42 \sim 3.72$），正式接入两款主力游戏图集与状态机：

- **《雾都灯行》（`examples/emberline.js` · 12 姿升级至 14 姿）**：在向上腾跃（Pose 9）与收腿下落（Pose 10）、落地蹲伏（Pose 11）之间嵌入**高空浮空顶点姿（Pose 12）**与**触地前伸足撑手预备姿（Pose 13）**。物理碰撞、跳跃初速度与关卡判定零改动，93 步断网实机回放一次通过。
- **《和弦渡船》（`examples/resonance.js` · 15 姿升级至 17 姿）**：为鼓手嵌入**双臂外展提槌蓄势姿（Pose 5）**与**鼓面回弹提膝欢呼过渡姿（Pose 6）**，击打总时长严格保持 27 Tick / 试听 25 Tick 不变，节拍命中点零偏移，73 步断网回放一次通过。

## 五、能力边界与未决项

1. **紧贴重叠的多角色分割**：当两名角色在画面中完全重叠且无背景缝隙时，8 连通域与单目标框无法在不借助实例交互提示（如 SAM 点/框掩码）的情况下切开共享轮廓，需收紧 `roi` 或分轨处理。
2. **附着式半透明特效**：如二段跳瞬间直接叠在鞋底上的半透明金鲤光效，局部背景解混会保留部分暖色辉光边缘。
3. **重度非人形生物骨骼**：`RTMPose Halpe-26` 与 `MediaPipe` 面向人类与拟人双足角色；纯器物（茶壶、纸鹤、水母、飞船）仍应使用 `poseKit` 整姿序列、`tweenKit` 数值曲线或 `trackKit` 特征点轨迹，不强套人体骨架。
