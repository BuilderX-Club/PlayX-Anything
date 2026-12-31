# 2026-12-31 · 借秒大盗的制作工具

0.8.0-rc.6 延续 [前次竞品实战研究](field-production.md)。[创作说明](../../skills/playx-anything/references/production.md) 和 [跨题材验证](../../tests/production.js) 分别供创作者和维护者使用。

- [Phaser 4 纹理接口](https://docs.phaser.io/api-documentation/class/textures-texture) 的帧矩形对应原图坐标。以离线 WebP 加帧表实现图集，PNG 原稿由创作者保留。每个角色使用独立 Sprite 和脚底锚点。避免为移动一个角色持续刷新整幅背景。只有制作期转换需要 FFmpeg。没有新增玩家依赖。
- [Agent Sprite Forge 的动作规划](https://github.com/0x0funky/agent-sprite-forge/blob/76e432ef1901038731ef4404508fe63ab9468342/skills/generate2dsprite/references/animation-planning.md) 提醒先定义接触与动作信息。复用 [已有 MIT 播放器](../../runtime/README.md) 的时间轴与跨帧事件。镜头缩放走 Phaser 同一时钟。相机控制权留给单个系统。
- [Web Audio 实践](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices) 对应首次交互解锁、独立静音和失焦处理。使用噪声、滤波和短暂瞬态模拟环境、机械锁扣和动作反馈。没有引入外部配乐。
- 结合 [游戏设计搜索约束](https://github.com/abagames/agentic-gamedev-skills/blob/85d072d6237d8b4531fcdb31ca6fe3d413d11200/.agents/skills/exploring-game-design-space/references/search-guards.md) 保留游戏特有求解器。公共层只提供最近可恢复状态、可选目标、独立最佳成绩。第五关故意以错误等待结尾，可撤回到第七拍，修改最后一步。
- 延续 [Game-Anything 商店物料](https://github.com/HKUDS/Game-Anything/blob/main/integrations/roles/roles/store-marketing.md) 对真实画面的要求。主视觉来自作品，海报同时展示实际截图。按作品指定的回放瞬间剪辑。片头片尾不计入实机时间。测试帆船采用无插画降级路径，正常作品采用插画路径。两者均用封包后实际回放。

制作期执行 npm run build:tools、npm test 和 npm run verify:production。后者用临时帆船交互场景完成图集生成、声音触发、计分、实机截图、宣发和源码迁移。从项目根运行浏览器命令时遵循宿主约定。游戏角色和关卡留在独立创作工程，未纳入 CLI 或试玩馆。
