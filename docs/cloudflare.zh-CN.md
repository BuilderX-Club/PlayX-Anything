# 把游戏发布到 Cloudflare

从 PlayX 仓库根目录操作。每款游戏使用独立的 Workers 静态站点。游戏的 HTML、脚本和素材会公开，访问可能产生 Cloudflare 用量费用。宣发图、内部报告和本地发布记录留在本机。请只发布自己审阅过的验收目录，报告摘要只能检查文件是否一致，不能证明来源。

## 首次准备

使用满足 cf 1.0.0 要求的 Node 版本，例如 22.23 或 24.22 对应主版本的最新补丁。先安装项目依赖，构建并运行测试。以下命令使用本地 Chrome 和官方 cf。登录在本机完成，选择只关联一个账号的配置。无需把令牌交给 Agent。

```sh
npm ci --prefix platforms/cloudflare --ignore-scripts
platforms/cloudflare/node_modules/.bin/cf auth login --profile default
node cli.js release out/cable.html city-release examples/cable-offline.json
node cli.js cloudflare city-release playx-cable --dry-run
node cli.js cloudflare city-release playx-cable --remote-check --profile default
```

本地演练会核对离线验收摘要、重新静态检查 ZIP、逐文件比对 cf 构建结果。云端预检只读取账号和 Worker 状态。已有站点可用于推断账号域名，无法推断时加上准确的 `--url`。首次使用时请先在控制台核对自己的 workers.dev 子域名。没有可供比对的站点时，预检不能独立确认所填后缀。

## 一条命令上线

将下方地址替换为刚核对的目标。确认公开内容、费用和流量切换后再执行。更新会让新版本接收全部流量。

```sh
node cli.js cloudflare city-release playx-cable --publish --profile default --url https://playx-cable.YOUR-SUFFIX.workers.dev
```

命令复查目标，发布同一份预构建文件，核对活跃版本标签和线上首页字节，成功后在 promo 目录生成带链接的文案。请再实测手机触控、音效和重开。此流程不包含自定义域名、后端服务、哆米游审核或社交媒体代发。

## 更新与恢复

保留原工作目录中的 `.playx/cloudflare/` 和每次的验收目录。新版本换用新的验收目录。若发布中断，先对同一个包执行云端预检。若进程强制退出留下锁文件，确认其中的进程已结束且无人发布后再移除该 Worker 的锁。再次执行原命令，已生效的版本会跳过重复上传并重新核验。需要恢复旧内容时，经授权将之前通过验证的目录重新发布。若发现外部更新、流量拆分或本地记录丢失，先人工核对，勿强制覆盖。

实现参考 [a7s-builder 发布流程](https://github.com/A7s-AI/a7s-builder/blob/main/template/scripts/deploy.mjs) 和 [Cloudflare CLI](https://developers.cloudflare.com/cf/projects/)。游戏只使用静态资源，不创建 D1、R2、队列或容器。
