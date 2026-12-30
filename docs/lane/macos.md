# 在 Mac 上试用 Clash Verge Lane

[English](#testing-clash-verge-lane-on-macos)

[**下载 Intel Mac 测试版 (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg.sha256)

在苹果菜单里打开“关于本机”。如果处理器是 Intel，可以试用这个版本。Apple M 系列芯片目前没有原生 ARM64 安装包。

Intel 测试版基于 [71e09f9d](https://github.com/red-wind/clash-verge-lane/tree/71e09f9d220a73cf1850f3579ef3c6b9c76a6b77)，Windows 0.2.0 正式版基于 [18cf7e76](https://github.com/red-wind/clash-verge-lane/tree/18cf7e767a195d91766d0b5e2cd38aba5f981cfa)。Mac 版只做了临时签名，未使用 Developer ID 签名，也未经 Apple 公证。尚未在 Mac 上验证启动和联网，系统可能会阻止打开。遇到拦截时请保留安全设置，记录提示和系统版本。

## 安装

把 DMG 和校验文件下载到同一目录，在该目录运行 `shasum -a 256 -c *.dmg.sha256`。校验通过后，退出 Clash Verge Rev，打开 DMG，把 `Clash Verge Lane.app` 拖到系统的“应用程序”文件夹，从那里启动。请保留原文件名。

Lane 的配置在 `~/Library/Application Support/io.clashverge.lane`。首次运行需要导入订阅。两个客户端共用系统服务、代理端口和 TUN，请勿同时运行。更新 Lane 时先退出，再替换应用。

后续测试包可在 [Lane desktop builds](https://github.com/red-wind/clash-verge-lane/actions/workflows/lane-build.yml) 查看。登录 GitHub，在构建页面的 **Artifacts** 下查找 `lane-x86_64-apple-darwin`（Intel）或 `lane-aarch64-apple-darwin`（Apple 芯片）。只有成功打包后才会出现相应的下载项。下载后先解压，构建产物保留 14 天。

## 给一个应用设置分流

1. 打开要分流的应用，访问一个网站。切回 Lane，在「代理」页选择「规则」。
2. 在「应用分流」里点「选择文件」，选中应用的 `.app`。也可以点「选择进程」搜索应用名。
3. 勾选负责联网的进程。有些浏览器会把网络请求交给 Helper，漏选它会让网页走另一条规则。列表为空时先启动应用，再点刷新。
4. 保留「沿用原规则」，保存后重新连接。在「连接」里核对进程、规则和链路。选中的应用仍会遵守订阅里的直连和拒绝规则。

这里只能匹配进入 Mihomo 的连接。应用没有使用本地代理端口时，可以通过 TUN 接管。测试期间请留意服务授权提示，退出后核对系统代理和 DNS 是否恢复。

# Testing Clash Verge Lane on macOS

[**Download the Intel Mac preview (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg.sha256)

Check **Apple menu → About This Mac**. This preview is for Macs with an Intel processor. No native ARM64 download is available for Apple silicon yet.

The Intel Mac preview was built from [71e09f9d](https://github.com/red-wind/clash-verge-lane/tree/71e09f9d220a73cf1850f3579ef3c6b9c76a6b77). The Windows 0.2.0 release was built from [18cf7e76](https://github.com/red-wind/clash-verge-lane/tree/18cf7e767a195d91766d0b5e2cd38aba5f981cfa). The Mac app has an ad hoc signature. It has no Developer ID signature or Apple notarization. Startup and networking still need testing on a Mac. If macOS blocks the app, keep your security settings in place and note the message and macOS version.

1. Download the DMG and its checksum to the same directory. Run `shasum -a 256 -c *.dmg.sha256` there.
2. Quit Clash Verge Rev. Open the verified disk image and drag `Clash Verge Lane.app` to `/Applications`. Keep its name and launch it from there.
3. Import your profile. Lane stores settings in `~/Library/Application Support/io.clashverge.lane`. The clients share a system service, proxy ports and TUN. Run one at a time. Quit Lane before replacing the app.

For later test builds, sign in to GitHub and open a [Lane desktop builds run](https://github.com/red-wind/clash-verge-lane/actions/workflows/lane-build.yml). Under **Artifacts**, look for `lane-x86_64-apple-darwin` for Intel or `lane-aarch64-apple-darwin` for Apple silicon. Each download appears only after packaging succeeds and expires after 14 days. Extract the archive before verifying the DMG.

Open the app you want to route and load a page. Set Lane to **Rule** mode. In **App Routing**, choose the `.app` or search the process list. Select the executables that make connections, including any network helpers. If the list is empty, start the app and refresh. Keep **Follow existing rules**, save and reconnect. Check the process, rule and outbound chain in **Connections**.

Only connections that reach Mihomo can match these rules. Apps that ignore local proxy settings may need TUN. Check service permissions and verify that system proxy and DNS settings are restored after quitting.
