# 维护 Clash Verge Lane

Lane 的集成分支是 `lane/main`，上游为 [Clash Verge Rev 的 dev 分支](https://github.com/clash-verge-rev/clash-verge-rev/tree/dev)。本次从 [117bfb56](https://github.com/clash-verge-rev/clash-verge-rev/commit/117bfb56d5e36635400dad21df295837b06a7c6e) 开始开发，已合并到 [44f9f846](https://github.com/clash-verge-rev/clash-verge-rev/commit/44f9f8465d7a5e41120d9ae6cbc19d121ef37f03)。这批变更只涉及四个依赖文件。后续更新仍需核对接口、配置渲染顺序和运行行为。

## 合并 Clash Verge Rev 的更新

在干净的工作区运行。若已有 `upstream`，请用 `git remote get-url upstream` 核对地址，跳过添加命令。

```sh
git remote add upstream https://github.com/clash-verge-rev/clash-verge-rev.git
git fetch --no-tags upstream dev
git merge-tree --write-tree --name-only lane/main upstream/dev
```

最后一条命令需要 Git 2.38 或更高版本，不切换分支。退出码为 0 表示 Git 能合并文本，退出码为 1 表示有冲突。先在临时分支集成并验证，再将通过验证的提交并入 Lane。

```sh
git switch -c sync/upstream-dev lane/main
git merge --no-ff upstream/dev
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm lint
pnpm i18n:check
pnpm arch:check
pnpm web:build
cargo make rust-validate --base upstream/dev --head HEAD
cargo make contract-check
node --test scripts/build/lane-stage.test.mjs
```

合并前按[开发说明](../../CONTRIBUTING.md)准备依赖。翻译冲突先核对 `src/locales` 中各语言的键和参数，再运行 `pnpm i18n:types` 生成类型。桌面接口有变化时按仓库的契约生成流程更新绑定。

| 上游改动 | 需要复核的行为 |
| --- | --- |
| 规则渲染、代理组、内核升级 | 选中进程访问内网、拒绝目标和普通代理目标。切换混合组，核对 UDP 不受支持时能继续匹配下一条规则。 |
| 连接快照和代理链 | 区分直连、代理、内核自用、未知出口。核对切页、窗口重建和短连接。 |
| 节点标识或测速接口 | 同名节点、切换订阅、停止队列、普通延迟与站点读数互不覆盖。 |
| 启动、应用身份或更新器 | 重新运行下方构建脚本，检查独立配置目录和手动更新。若脚本找不到预期的代码，请检查上游差异后再调整。 |

## 向 Clash Verge Rev 提交改动

从 Clash Verge Rev 当前的 `dev` 建分支，按问题选择一项改动。以下两个提交可分别试用 `git cherry-pick -x`，应用前先看 `git show --stat`。

- `3deff3e6` 延迟写入首页的默认测试列表，避免首次打开时发起多余的配置更新。附回归测试。
- `b0c92819` 清理策略组时保留内置的 `COMPATIBLE` 出口。附配置渲染测试。

流量统计、站点测试、应用分流各自涉及多个提交。优先使用基于相同上游版本整理的单功能补丁。用 `git apply --check` 检查，再用 `git apply --index` 应用。用 `git diff --cached --stat` 确认没有混入 Lane 首页、发行脚本、更新策略或其他页面。每个补丁单独验证，多个补丁涉及同一导航或语言文件时要重新合并。请先核对[上游贡献要求](https://github.com/clash-verge-rev/clash-verge-rev/blob/dev/CONTRIBUTING.md)及议题状态。

## Clash Verge Rev 的相关讨论

- [#8582 在 Windows 上选择使用代理的应用](https://github.com/clash-verge-rev/clash-verge-rev/issues/8582)
- [#8108 汇总连接流量](https://github.com/clash-verge-rev/clash-verge-rev/issues/8108)
- [#8175 在本地保存流量统计](https://github.com/clash-verge-rev/clash-verge-rev/issues/8175)
- [#9021 保存节点测速结果](https://github.com/clash-verge-rev/clash-verge-rev/issues/9021)

## 制作 Windows x64 压缩包

请在干净的 Lane 检出目录中运行。下面的命令在临时副本中设置 `io.clashverge.lane`、启动任务及协议名，并移除原版应用更新入口。直接运行上游默认打包命令仍会使用原版配置。

```powershell
$stage = Join-Path $env:TEMP ("verge-lane-" + [guid]::NewGuid())
node scripts/build/lane-stage.mjs $stage
if ($LASTEXITCODE) { throw 'Staging failed' }
Set-Location -LiteralPath $stage
pnpm install --frozen-lockfile
if ($LASTEXITCODE) { throw 'Install failed' }
pnpm run prebuild
if ($LASTEXITCODE) { throw 'Resource preparation failed' }
pnpm web:build
if ($LASTEXITCODE) { throw 'Web build failed' }
cargo build --locked --release -p clash-verge --bin clash-verge
if ($LASTEXITCODE) { throw 'Desktop build failed' }
```

核对 `target/release` 中的主程序、`verge-mihomo.exe` 和 `resources`。随包附上 `LANE_REVISION`、许可证、[组件来源](components.md)和使用说明。应用本体手动升级，订阅和内核保留各自的更新方式。预构建脚本会获取当前资源，重新构建时版本可能不同。发行包和校验文件只上传到 Releases。更新各语言首页的下载链接时，核对标签、文件名和 SHA-256。发行标签使用 `lane-` 前缀，避免触发上游的 `v*.*.*` 发布流程。
