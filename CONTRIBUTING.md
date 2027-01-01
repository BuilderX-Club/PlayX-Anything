# Contributing to PlayX-Anything / 参与贡献

Start with [the roadmap](ROADMAP.md#tasks). Pick a PX code and check [existing issues](https://github.com/BuilderX-Club/PlayX-Anything/issues) for it. English and Chinese are welcome. One reproducible player observation is useful even if you never write code.

先从路线图选一项任务，在同编号 Issue 下写下打算验证的事、交付物和预计复核时间。尚无人认领时可以建帖。没有开发经验也可以做翻译、首局试玩或美术评审。不要在公开帖子里放私聊、账号信息或未经同意的肖像。

## Contribution terms / 贡献许可

Unless you explicitly state otherwise, contributions intentionally submitted for inclusion are under [Apache-2.0](LICENSE), subject to section 5 and any separate agreement. Only submit work you are entitled to contribute. Identify third-party content and its terms. Showcase and marketing permissions are separate.

除非明确另作声明，主动提交以纳入本项目的贡献按 Apache-2.0 第五条及适用的单独协议处理。请确认你有权提交，并注明外部素材的授权条款。投稿授权与对外宣传许可分别确认。

## A small first contribution / 第一份贡献

1. Open the [arcade](examples/arcade.html) locally. Choose a game you have never seen. Record the first action you attempted and what you expected. Give the viewport, language and device.
2. Test a contrasting action. Show the difference in a small clip or two frames. State the exact point of confusion. A failed run is valid evidence.
3. Open an issue with those observations. For code, link a focused PR, include the old behavior, the new behavior and a way to repeat the test. Let another contributor review it.

## Studio contributions / 工作台贡献

Start with [the Studio backlog](ROADMAP.md#studio) and [the project format](studio/README.md). Search by ST number before opening an issue. For a first PR, demonstrate one change to a playable decision. Test the original, your variant and restoring the previous state. Run `npm run studio:test` after building. Do not submit working drafts with personal notes or change an existing game’s default behavior merely to support the editor.

## Build and verify / 本地验证

Use Node 22+ and Chrome. Run in the checkout, following any host-specific browser launch requirements.

```sh
npm ci --ignore-scripts
npm run check              # what your branch changed, with the work in progress
npm run check -- push      # the same on a clean commit, then push and mark it
npm run check -- all       # everything
```

Films need FFmpeg. One game changed: only that game and the checks about it. Shared code: everything. Text: nothing. A later commit only needs what changed since the last marked one. The list is in [scripts/check.ts](scripts/check.ts). Each line in it also runs alone. Logs are in `out/checks/`.

CI has no graphics card, so it draws slowly. A pull request runs the types, rules, sizes, packaging and two small games there. It skips the drawing when the last commit carries the mark. Without the mark, as from a fork, it draws everything. `main` draws everything after each merge. Slow machines find problems a fast one hides, so fix a red `main` before the next merge.

渲染检查在本机做。改一款游戏只测这一款，改公用代码全测，改文档不测。`npm run check -- push` 通过后推送并给提交打标记，CI 见到标记就不再渲染。没有标记（例如来自 fork）时 CI 全部渲染。合并到 main 后 CI 总会完整渲染一遍，失败了先修再合下一个。

- **Games.** Keep game-specific content under examples. Include editable source, controls, an offline plan and an evidence-backed replay. No remote assets in the player. For a new style, show a real action at mobile and desktop sizes, a success and a failure. Run `npm run showcase -- grind` as an example of capturing live gameplay with Chrome and FFmpeg. Avoid changing other games' recordings.
- **Skill.** Keep one discoverable entry. Demonstrate the same method with two unrelated prompts. Show how it handles a clear brief, a creative fork and an interrupted decision. Details belong in the existing references. Compare changes with [paired trials](ROADMAP.md#models).
- **Hosts.** Test a new folder, an upgrade, removal and a user-edited install. Distinguish a written file from a host discovering the Skill and from a working model session.
- **Art and communication.** Supply source or generation notes, asset permissions, contributor attribution and preferred credit. Grant permission separately for a showcase feature. A submission does not imply endorsement or permission for unrelated advertising.

## Release and handover / 发布交接

建议流程，具体权限仍由 BuilderX 仓库所有者配置。当前不在文档中指定未经确认的维护人。

| Role / 角色 | What the next maintainer should receive / 交付 |
|---|---|
| Triage / 轮值 | 每周核对未认领、受阻和待复核条目，保留一个最小复现。标注优先级、负责人和下次复核日期 |
| Review / 复核 | 独立拉取分支，验证声明的测试范围和失败路径。素材与署名单独复核。记录不同观点 |
| Release / 发布 | 记录版本、提交、上一个可用提交、依赖锁、安装矩阵、已知问题、测试报告、回滚方法 |
| Community / 运营 | 整理已授权的投稿、录像、说明和署名。明确哪些可以使用，哪些仅供内部测试 |

Before publishing a version, confirm the [license status](NOTICE.md) and rights for contributions. Pause redistribution if scope is unclear. No global installs, platform submissions, repository admin changes or paid model jobs are implied by a PR.

**Version and package.** The version changes only in the release pull request: both `package.json` files, the lockfile, [CHANGELOG.md](CHANGELOG.md) and the links in [docs/install.md](docs/install.md). `setup` in the Skill looks for `playx-anything-<version>.tgz` and its `.sha256` under the tag `v<version>`, so publish right after the merge. Build the archive from a fresh clone of the merge commit with `npm ci --ignore-scripts`, `npm run build` and `npm pack`, then install from the public address once. Never replace the archive of a published version. Publish the next version instead.

**Release drill.** From a clean workspace, install the candidate with `node cli.js init ../workspace --all` and check with doctor. Open the arcade offline. Test the supported hosts and one interrupted build. Confirm the package excludes private inputs. For rollback, check out the previous known good commit in a separate path and run its installer’s update command on the same workspace. Back up local edits and inspect any conflict. Recheck discovery and publish the rollback reason. Never force-push over contributors’ work.

**Graduation.** A prospective maintainer shadows one release, handles a test failure and demonstrates rollback with a second reviewer. Repository owners confirm the role, limited permissions, backup and review date separately. Until then the roadmap and checklists are a handoff kit, not a claim that access has been transferred.

## Example inventory

Add a unique id, kind, source, entry and game plan to [the catalog](examples/catalog.json). Set canvas to true for a standard Canvas build. For a custom builder, generate its entry before the arcade step. A card opts an entry into the shelf and requires a cover stem and both language tuples in title, genre, hook order. Leave the card out for development samples. Every game runs in the offline suite. Smoke checks compare the exact gallery payload against each built file. Try `npm run release:example -- cable out/my-release` with a new destination.

The installed test uses the local Skill candidate, npm tarball and official package registry. It does not contact Cloudflare accounts. Set PLAYX_TEST_PARENT to an existing isolated directory outside the repo to exclude ancestor dependencies. Use npm run verify:blender for the opt-in real Blender test. See [Cloud Post](examples/cloud-post/README.md) for the engine trial. Cloud Post is a catalog game. Use npm run trial:verify to compare the two renderers, and run npm run verify against the packaged Phaser player.

See [release-bound checks](docs/quality.zh-CN.md) for paired inputs, independent observations, and how to add checks without assuming a genre.
