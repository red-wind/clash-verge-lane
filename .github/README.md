# Clash Verge Lane

**简体中文** · [English](../docs/lane/README_en.md) · [繁體中文](../docs/lane/README_zhtw.md) · [日本語](../docs/lane/README_ja.md) · [한국어](../docs/lane/README_ko.md) · [Deutsch](../docs/lane/README_de.md) · [Español](../docs/lane/README_es.md) · [Português](../docs/lane/README_pt.md) · [Русский](../docs/lane/README_ru.md) · [Türkçe](../docs/lane/README_tr.md) · [Bahasa Indonesia](../docs/lane/README_id.md) · [Tiếng Việt](../docs/lane/README_vi.md) · [Татарча](../docs/lane/README_tt.md) · [العربية](../docs/lane/README_ar.md) · [فارسی](../docs/lane/README_fa.md)

[**下载 Windows x64 预览版**](https://github.com/red-wind/clash-verge-lane/releases) · [构建与上游同步](../docs/lane/maintenance.md)

Clash Verge Lane 是 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 的非官方分支，沿用 [Mihomo](https://github.com/MetaCubeX/mihomo) 内核。Lane 在左侧增加了「应用分流」和「流量分析」，也可以在代理页比较不同节点访问同一网站的耗时。

| 应用分流 | 流量分析 |
| --- | --- |
| [![按进程选择订阅规则或策略组](../docs/lane/routing.png)](../docs/lane/routing.png) | [![按进程和实际出口查看用量](../docs/lane/traffic.png)](../docs/lane/traffic.png) |

截图使用演示数据，点击可放大。

## 只让几个应用使用代理

例如，允许 Chrome、Codex 和 ChatGPT 使用订阅，同时让其他程序直连。

1. 在「代理」选择**规则**模式，打开「应用分流」，选择**仅选中应用使用代理**。
2. 点「选择进程」，勾选实际联网的 `chrome.exe`、`codex.exe` 和 `ChatGPT.exe`。默认保留「沿用原规则」。
3. 点「保存并应用」，让应用重新连接。在「连接」中检查**规则**和**链路**。

选中 Chrome 后，如果订阅把 `192.168.0.0/16` 指向直连，访问 `192.168.1.15` 仍走直连。国内站点也按订阅里的域名和 IP 规则处理。原规则拒绝的请求仍会被拒绝。

需要单独选组时，Lane 只替换能确认会走代理的普通规则出口。混合组、动态组、手写进程规则和复杂条件保留原策略。原出口的 UDP 能力不明确时，UDP 继续按原规则处理。已绑定的策略组被订阅移除后，相关应用的新连接会被拒绝，请重新选组或改回「沿用原规则」。

未选应用与无法识别的进程直连，内核自用连接按原规则处理。分流只管进入 Mihomo 的连接。应用已经使用本地代理端口时可以不开 TUN，其他应用可通过 TUN 接入。

## 查看代理流量

「流量分析」默认从主窗口启动时累计。按合计、上传量或下载量排序，点开进程查看命中的规则和链路。要排查某个程序，可以从这一行直接加入应用分流。

- 「确认代理出口」统计已识别为代理的流量。内核自用、直连和出口未判定的流量分开列出。
- 「实时网速」按应用、域名和出口显示近期传输速率，不额外发起请求。
- 退出或进入轻量模式销毁窗口后，本次累计清零。可选的本地历史按分钟保存应用名、出口类别和用量，关闭后删除。短连接和休眠可能造成漏计，订阅账单以服务商记录为准。

## 比较节点访问同一网站的耗时

在「测试 → 站点响应测试」核对顶部的策略组和当前节点，将 `x.com` 设为目标。打开「代理」后，点卡片右侧的数字单测，或点组内的地球图标测试整组。比如 `186 | 320 ms`，左边是常规延迟，右边是经过这个节点访问目标网站的响应耗时。

切换页面会保留本次窗口中已完成的结果。站点测试会消耗少量流量，可能影响内核自动选路。收到响应不代表服务已解锁，耗时也不能用来推算下载带宽。只有手动切换到「当前规则 · HTTP」时，测试才按本地规则访问并显示状态码，可能直连。

<details>
<summary>查看站点响应测试截图</summary>

![测试出口、站点列表与响应时间](../docs/lane/sites.png)

</details>

## 安装和更新

下载 `windows-x64.zip` 结尾的文件，完整解压。通过托盘退出正在运行的 Clash Verge 客户端，再启动 `clash-verge.exe`。配置保存在 `%APPDATA%\io.clashverge.lane`，首次启动需要导入订阅。系统服务、代理端口和 TUN 仍由本机共享。

当前为未签名的 Windows x64 预览版。应用本体手动更新。升级时退出 Lane，解压新版到新目录即可沿用原有 Lane 配置。请保留 `resources` 目录。

## 与上游的关系

Lane 保留 Clash Verge Rev 的提交历史，开发时从上游 `dev` 合并更新。功能改动、发行配置和本页说明分别维护。以下讨论可供对照，是否采纳由上游维护者决定。

| 上游讨论 | Lane 的处理范围 |
| --- | --- |
| [#8582 按应用代理](https://github.com/clash-verge-rev/clash-verge-rev/issues/8582) | 在独立页面选择进程，按订阅分别保存。上游已关闭该提议。 |
| [#8108 连接流量汇总](https://github.com/clash-verge-rev/clash-verge-rev/issues/8108) | 按进程和出口汇总，保留部分链路样本，不保存完整连接日志。 |
| [#8175 本地流量历史](https://github.com/clash-verge-rev/clash-verge-rev/issues/8175) | 支持主动开启本地用量记录。上游已关闭该提议。 |
| [#9021 保留测速结果](https://github.com/clash-verge-rev/clash-verge-rev/issues/9021) | 保留会话内最近的站点读数，按订阅、节点和目标区分。常规延迟仍由内核管理。 |

[上游项目](https://github.com/clash-verge-rev/clash-verge-rev) · [原始 Clash Verge](https://github.com/zzzgydi/clash-verge) · [贡献指南](../CONTRIBUTING.md) · [GPL-3.0](../LICENSE)
