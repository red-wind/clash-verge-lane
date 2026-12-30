# Clash Verge Lane

[**下载 Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256) · [English](../docs/lane/README_en.md) · [繁體中文](../docs/lane/README_zhtw.md)

[**下载 Intel Mac 测试版 (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [安装说明](../docs/lane/macos.md)

Clash Verge Lane 是 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 的非官方分支，使用 [Mihomo](https://github.com/MetaCubeX/mihomo) 内核。开着 TUN 时，可以只让几个程序用代理，也能查到每个程序用了多少代理流量。

完整解压 ZIP，从托盘退出原来的 Clash Verge，再运行 `clash-verge.exe`。首次使用需要导入订阅。当前版本未签名。

## 应用分流

下面的设置只让 Chrome 和 ChatGPT 按订阅规则分流，其余程序直连。

1. 在「代理」页切到「规则」模式。
2. 打开「应用分流」，选「仅选中应用使用代理」。
3. 点「选择进程」，勾选 `chrome.exe` 和 `ChatGPT.exe`，保留「沿用原规则」，点「保存并应用」。

如果订阅里有 `192.168.0.0/16` 的直连规则，用 Chrome 打开 `192.168.1.1` 仍然直连。保存后让程序重新连接，就能在「连接」页核对规则和链路。

<details>
<summary>需要开 TUN 吗？可以给应用单独选组吗？</summary>

已经使用本地代理端口的程序可以不开 TUN。其他程序需要先让流量进入 Mihomo，例如开启 TUN。

在「仅选中应用使用代理」模式下，未选中和无法识别的进程直连。内核自己的请求按原规则处理。

每个订阅单独保存应用列表和策略组。只有普通规则明确指向纯代理出口时，Lane 才会改用指定组。直连、拒绝、混合组、动态组和复杂规则仍按原策略处理。如果订阅更新后删掉了指定组，该应用的新连接会被拒绝。重新选组或改回「沿用原规则」即可。

[查看应用分流截图](../docs/lane/routing.png)

</details>

## 流量分析

选「应用代理」，按「合计」降序排列，用量最大的程序就排在第一行。展开路径样本能看到命中的规则和节点。要给某个程序单独设置规则，点行尾的「加入应用分流」。

![按应用查看代理用量，示例数据](../docs/lane/traffic.png)

图中的 6.26 MB 是直连流量，不计入应用代理的 3.33 MB。「实时网速」只统计现有连接，不会额外下载文件。

默认从主窗口启动时累计。退出客户端，或在轻量模式下销毁主窗口，都会清零。想留到下次查看，可以开启「本地历史」。短连接可能漏计，实际扣费以服务商记录为准。

## 站点响应测试

在「测试 → 站点响应测试」里把 `x.com` 设为目标。回到「代理」，点节点卡片上竖线右边的数字或 `—`，就能单独测试这个节点。点组内的地球图标可以测整组。

以 `74 | 228 ms` 为例，常规延迟是 74 ms，通过这个节点访问 `x.com` 的响应时间是 228 ms。切换页面后结果会保留。测试会消耗少量流量，也可能影响自动选路。站点有响应不代表账号能登录或视频能播放。

[查看站点响应测试截图](../docs/lane/sites.png)

## 手动更新

退出 Lane，把新版完整解压到新目录，保留 `resources` 文件夹。Lane 会继续读取 `%APPDATA%\io.clashverge.lane` 里的配置。

Lane 和 Clash Verge Rev 分开保存配置，但共用系统服务、端口和 TUN。请勿同时运行两个客户端。

[构建与维护](../docs/lane/maintenance.md) · [贡献指南](../CONTRIBUTING.md) · [源码](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../LICENSE)

---

**简体中文** · [English](../docs/lane/README_en.md) · [繁體中文](../docs/lane/README_zhtw.md) · [日本語](../docs/lane/README_ja.md) · [한국어](../docs/lane/README_ko.md) · [Deutsch](../docs/lane/README_de.md) · [Español](../docs/lane/README_es.md) · [Português](../docs/lane/README_pt.md) · [Русский](../docs/lane/README_ru.md) · [Türkçe](../docs/lane/README_tr.md) · [Bahasa Indonesia](../docs/lane/README_id.md) · [Tiếng Việt](../docs/lane/README_vi.md) · [Татарча](../docs/lane/README_tt.md) · [العربية](../docs/lane/README_ar.md) · [فارسی](../docs/lane/README_fa.md)
