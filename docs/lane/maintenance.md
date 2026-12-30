# 维护 Clash Verge Lane

Lane 的集成分支是 `lane/main`，上游为 [Clash Verge Rev 的 dev 分支](https://github.com/clash-verge-rev/clash-verge-rev/tree/dev)。最近一次同步到 [6f1977a5](https://github.com/clash-verge-rev/clash-verge-rev/commit/6f1977a59cc647db7887b8ad63b4859e6661c406)。这次合并时，规则编辑器需要保留应用分流配置，代理页需要保留按站点响应时间排序的选项。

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
node --test scripts/build/lane-stage.test.mjs scripts/build/lane-package.test.mjs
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

## 构建 Lane

[Lane desktop builds](../../.github/workflows/lane-build.yml) 从 Git 索引导出干净副本，只在副本里替换应用标识、协议、版本和更新设置。直接在源码目录运行 `pnpm run build` 仍会读取 Clash Verge Rev 的配置。

推送代码或向 `lane/main` 提交 PR 后，Actions 会检查前端格式、类型、翻译和单元测试，运行 Windows 上可用的 Rust 测试和 Clippy，再核对 Windows x64 压缩包。只推送文档不会发版。

集成测试使用发行包配套的 Mihomo，在回环地址启动两个测试服务。选中的进程访问代理域名要走新订阅的代理组，访问直连域名和本机地址要直连。未选中的进程访问相同代理域名也要直连。测试不读取个人订阅，不修改 TUN 或系统代理。

Mac 测试包由 Actions 的 **Run workflow** 单独构建。产物和校验文件保留 14 天。请先读[安装和分流说明](macos.md)。

如果 Apple 芯片任务一直排队，打开 Actions 中的 Lane desktop builds，点击 Run workflow，切换到另一款 Mac 构建机。默认使用 macos-26，也可选 macos-15。两者都无法调度时，可用 macos-15-intel 交叉编译 ARM 包。交叉编译只能验证文件和架构，发布前仍需在 Apple 芯片上运行。

### 在本机复现

先按[开发说明](../../CONTRIBUTING.md)安装工具，提交或收起工作区改动。下面的命令在 Git Bash 或 macOS 终端运行，`version` 与工作流的 `LANE_VERSION` 保持一致。Mac 需要在对应架构的机器上构建。

```bash
set -e
version=$(node scripts/build/lane-release.mjs | sed -n 's/^version=//p')
pnpm run lint
pnpm run typecheck
pnpm run test
pnpm run i18n:check
node --test scripts/build/lane-*.test.mjs
cargo make rust-validate --all
target=$(rustc -vV | awk '/^host: / {print $2}')
case "$target" in
  x86_64-pc-windows-msvc) args=(--no-bundle) ;;
  aarch64-apple-darwin|x86_64-apple-darwin) args=(--bundles app,dmg) ;;
  *) echo "Unsupported target $target" >&2; exit 1 ;;
esac
stage="$(mktemp -d)/lane"
node scripts/build/lane-stage.mjs "$stage" "$target" "$version"
cd "$stage"
pnpm install --frozen-lockfile
pnpm run prebuild "$target"
node scripts/build/lane-package.mjs prepare "$target"
pnpm run build --target "$target" "${args[@]}"
node scripts/build/lane-package.mjs package "$target"
if [[ "$target" == x86_64-pc-windows-msvc ]]; then
  node scripts/build/lane-verify-windows.mjs "lane-dist/Clash-Verge-Lane-$version-windows-x64.zip" "$version" "$(cat LANE_REVISION)"
  node scripts/build/lane-integration.mjs "target/$target/release/verge-mihomo.exe"
fi
ls -l "$PWD/lane-dist"
```

每个包都带有源码提交号 `LANE_REVISION`、许可证和组件来源。预构建会下载内核、服务程序和规则数据，重新构建时资源版本可能不同。0.2.0 的 Windows 正式版和 Intel Mac 预览版所用的版本及校验值见[组件清单](components.md)。

### Windows 自动发布

合并到 `lane/main` 的代码通过全部 Windows 检查后，工作流在这次提交上创建 `lane-<版本号>` 标签，上传 ZIP 和 SHA-256 文件，发布为 Latest，再下载两个附件逐字节核对。安装包不提交到 Git。

补丁版本从已有的正式标签递增。可以在合并前把发行说明放进 `docs/lane/releases/<版本号>.md`，没有对应文件时由 GitHub 生成。不要预先打标签。开发分支、PR、手动构建、已打过正式标签的提交和已经落后于主分支的任务都不会发布。失败时先检查 Actions 日志，临时故障可重跑失败任务。改过源码后要重新推送并通过全部检查。

### 人工验收

- Windows 解压到新目录，从包里启动客户端，核对配置目录、内核和手动更新。
- Mac 分别核对 Apple 芯片和 Intel 包。检查签名和镜像，再从“应用程序”启动，导入测试订阅，核对菜单栏、服务授权、系统代理和 TUN。退出后检查系统代理和 DNS 是否恢复。
- 检查应用本体和联网辅助进程，核对直连、拒绝和代理规则，确认流量统计与连接链路相符。换节点后复测站点响应。
