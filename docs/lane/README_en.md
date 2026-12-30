# Clash Verge Lane

[简体中文](../../.github/README.md) · **English** · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)

Clash Verge Lane is an unofficial Windows x64 fork of [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) using [Mihomo](https://github.com/MetaCubeX/mihomo). Pick which apps may use a proxy, check where their traffic went and compare how quickly nodes reach a site.

## Run Lane

Download the archive ending in `windows-x64.zip` from [GitHub Releases](https://github.com/red-wind/clash-verge-lane/releases). Extract it with the `resources` folder intact. Exit any other Clash Verge client from the tray, then run `clash-verge.exe`.

This preview is unsigned. For manual updates, exit Lane and extract the next version into a new folder. Lane keeps its settings in `%APPDATA%\io.clashverge.lane`. Clients share the system service, ports and TUN.

## Route apps

Choose **Rule** mode. In **App Routing**, select **Proxy only selected apps**. Add a running process or an executable, keep **Follow existing rules**, save and reconnect. Check the rule and chain in **Connections**.

If the profile sends `192.168.0.0/16` directly, Chrome still connects directly to `192.168.1.15` when selected. A group override applies only to ordinary rules with a known proxy-only destination. Mixed groups, dynamic groups, existing process rules and complex conditions retain their policies. If a saved group disappears, the affected app's new connections are rejected until you change its policy.

Other apps and unknown processes connect directly. Core traffic follows the original rules. Use TUN for apps that would otherwise bypass Mihomo. Apps using its local proxy port can work without TUN.

## Check usage

**Traffic** starts counting when the main window opens. Sort usage by app and exit, or view live rates by domain. Recreating the window resets the session. Local history is optional. Brief connections can be missed between samples.

## Compare sites

In **Site Response Test**, check the selected group and node, then set `x.com` as the target. In **Proxies**, `186 | 320 ms` shows the regular latency and the response time for that site through the node. Completed site readings survive page changes in the same window.

Manual tests use data and can affect automatic node selection. A response does not establish service access or measure bandwidth. The optional HTTP check follows local rules and may connect directly.

---

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) · [#8582](https://github.com/clash-verge-rev/clash-verge-rev/issues/8582) · [#8108](https://github.com/clash-verge-rev/clash-verge-rev/issues/8108) · [#8175](https://github.com/clash-verge-rev/clash-verge-rev/issues/8175) · [#9021](https://github.com/clash-verge-rev/clash-verge-rev/issues/9021) · [GPL-3.0](../../LICENSE)
