# 在 Mac 上试用 Clash Verge Lane

[English](#testing-clash-verge-lane-on-macos)

0.1.0 只发布了 Windows 版。Mac 测试包使用临时签名（ad hoc），没有 Developer ID 签名，也未经过 Apple 公证。macOS 可能阻止打开应用。如果系统拦截，请保留安全设置，记录提示和系统版本。

## 选哪个文件

登录 GitHub，打开 [Lane desktop builds](https://github.com/red-wind/clash-verge-lane/actions/workflows/lane-build.yml)，选择一次成功的构建，在页面底部的 **Artifacts** 里下载。测试包保留 14 天。

| “关于本机”显示的芯片或处理器 | 下载项 | 解压后的磁盘映像 |
| --- | --- | --- |
| Apple M 系列 | `lane-aarch64-apple-darwin` | `*-macos-arm64.dmg` |
| Intel | `lane-x86_64-apple-darwin` | `*-macos-x64.dmg` |

在解压后的目录运行 `shasum -a 256 -c *.dmg.sha256`。核对通过后，退出 Clash Verge Rev，打开 DMG，把 `Clash Verge Lane.app` 拖到系统的“应用程序”文件夹，从那里启动。请保留原文件名。

Lane 的配置在 `~/Library/Application Support/io.clashverge.lane`。首次运行需要导入订阅。两个客户端共用系统服务、代理端口和 TUN，请勿同时运行。更新 Lane 时先退出，再替换应用。

## 给一个应用设置分流

1. 打开要分流的应用，访问一个网站。切回 Lane，在「代理」页选择「规则」。
2. 在「应用分流」里点「选择文件」，选中应用的 `.app`。也可以点「选择进程」搜索应用名。
3. 勾选负责联网的进程。有些浏览器会把网络请求交给 Helper，漏选它会让网页走另一条规则。列表为空时先启动应用，再点刷新。
4. 保留「沿用原规则」，保存后重新连接。在「连接」里核对进程、规则和链路。选中的应用仍会遵守订阅里的直连和拒绝规则。

这里只能匹配进入 Mihomo 的连接。应用没有使用本地代理端口时，可以通过 TUN 接管。测试期间请留意服务授权提示，退出后核对系统代理和 DNS 是否恢复。

# Testing Clash Verge Lane on macOS

The 0.1.0 release is Windows only. Mac test builds use ad hoc signatures. They have no Developer ID signature or Apple notarization. If macOS blocks the app, keep your security settings in place and note the message and macOS version.

Sign in to GitHub and open a successful [Lane desktop builds run](https://github.com/red-wind/clash-verge-lane/actions/workflows/lane-build.yml). Under **Artifacts**, choose `lane-aarch64-apple-darwin` for Apple silicon or `lane-x86_64-apple-darwin` for Intel. Downloads expire after 14 days.

1. Extract the archive. Run `shasum -a 256 -c *.dmg.sha256` in the extracted directory.
2. Quit Clash Verge Rev. Open the verified disk image and drag `Clash Verge Lane.app` to `/Applications`. Keep its name and launch it from there.
3. Import your profile. Lane stores settings in `~/Library/Application Support/io.clashverge.lane`. The clients share a system service, proxy ports and TUN. Run one at a time. Quit Lane before replacing the app.

Open the app you want to route and load a page. Set Lane to **Rule** mode. In **App Routing**, choose the `.app` or search the process list. Select the executables that make connections, including any network helpers. If the list is empty, start the app and refresh. Keep **Follow existing rules**, save and reconnect. Check the process, rule and outbound chain in **Connections**.

Only connections that reach Mihomo can match these rules. Apps that ignore local proxy settings may need TUN. Check service permissions and verify that system proxy and DNS settings are restored after quitting.
