# Phaser 4 离线交付与华为真机复验

## 构建

用 Node 22.23.2 与当前锁文件执行 npm ci --ignore-scripts、npm run build、npm test 和 npm run budget:check。新建项目默认使用 Phaser 4.3.0。既有 Canvas 工作流通过 --canvas 保留。playx build 和 release 使用同一份预编译 ESM，发布无需安装 Phaser SDK。浏览器命令按本机的外接盘包装器约定执行。

- scripts/phaser-offline.mjs 固定官方 Arcade 源码，保留 Canvas、WebGL、场景、Arcade 与音效。移除 Matter、World3D、远程 XHR、Worker 探测和可选调试插件。键盘物理位置保留公开属性，WebGL 直接使用着色器返回的索引。适配点缺失或重复时构建失败。不可放宽项目对外部请求和跳转的检查。
- 新建项目使用 game.ts 及其子模块的 phaser 导入及 shell.html 的单一脚本插槽。通过相对路径导入本地图片、音效或创建程序纹理，避免 URL 加载。完整官方 d.ts 也描述了离线版未提供的模块，使用前核对运行时配置。
- npm run trial:verify 对实际 ZIP 解包做键盘和移动长按测试。npm run verify:installed 在外部工作区复验发行候选，npm run pack:portable 生成同系统同架构的冷安装包。
- 新版本需保留 Phaser、eventemitter3、Forge 与 OpenGame 上游声明。修改源文件与更改渲染后，重跑负例、两种渲染器及发布验收。

## 手机测试

本地制作完成并验收后，运行 node scripts/phone-check.mjs <game.zip> <new-run.jsonl> 41789。仅用于可信的、单 HTML 的云层邮差验收包。服务器只监听本机回环地址。使用已获授权的设备连接。用 hdc rport tcp:41789 tcp:41789 将设备端口映射回本机。把终端输出的临时页地址交给本机连接的华为浏览器。新一轮使用不同的记录文件。测试完成后关闭测试页、停止服务，并用 hdc fport rm tcp:41789 tcp:41789 解除此次转发。

游戏内页使用原 ZIP 字节，外层测试页观察状态并将操作时间、触点、屏幕尺寸、帧间隔和音频分析仪峰值传回本机。正式游戏不包含这个外层页面。先短按失败，再上滑取消。按住到金色区间，分别验证两关。切换静音，在全屏切换前后复验音频恢复，切回后重开。

用 node scripts/phone-report.mjs <new-run.jsonl> <game.zip> 汇总。指标包括等待时间，反映外层浏览器帧调度，不能换算为 GPU 实际渲染帧率。音频分析仪不能确认扬声器响度。若系统拒绝方向锁定，测试页提供旋转视口，报告会记录 rotatedFrame 和设备 angle。只有系统角度和视口随设备实际变化，才算通过物理旋转。

## Cloudflare 本地发布演练

先对同一游戏的两个不同版本分别执行 release。安装匹配的 cf 工具后，运行 node scripts/cloudflare-rehearsal.mjs <v1> <v2> <new-output>。脚本对两份包调用官方本地 dry-run，随后将实际部署状态机接到内存模拟账号和响应，核对首次发布、同版重试、更新和恢复。输出目录绝不能当作真实发布收据目录。演练不需要登录或写入云端。
