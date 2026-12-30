# Clash Verge Lane

[**Download Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256) · [简体中文](../../.github/README.md)

[**Download the Intel Mac preview (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [Installation guide](macos.md#testing-clash-verge-lane-on-macos)

Clash Verge Lane is an unofficial fork of [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev). It uses [Mihomo](https://github.com/MetaCubeX/mihomo) to route traffic by app, track proxy usage and time requests to a site you choose.

Extract the whole ZIP. Quit any running Clash Verge client from the system tray, then start `clash-verge.exe` and import your profile. The Windows build is unsigned.

## App routing

To use your profile for Chrome and ChatGPT and connect everything else directly, switch to **Rule** mode. Open **App Routing → Proxy only selected apps**, select `chrome.exe` and `ChatGPT.exe`, and keep **Follow existing rules**. Save, apply and reconnect.

For example, if your profile routes `192.168.0.0/16` directly, Chrome will still connect directly to your router at `192.168.1.1`. For `chatgpt.com`, Chrome follows the matching rule in the same profile. Check the rule and chain in **Connections**.

Apps that already use the local proxy port can work without TUN. Enable TUN to capture traffic from other apps. With **Proxy only selected apps**, unselected apps and unidentified processes go direct. Mihomo’s own requests follow the profile.

Lane saves your choices per profile. A group override only applies to simple rules with a known proxy-only destination. Mixed groups, dynamic groups, existing process rules and complex conditions keep their original policies. If a profile update removes your chosen group, Lane rejects new connections from that app until you pick another group or restore **Follow existing rules**.

## Traffic

Open **Traffic** and sort the proxied traffic by total bytes. Expand an app to see sample rules and the nodes it used. You can add the app to **App Routing** from the same row.

The session starts when the main window opens. Recreating the window resets the counters. Turn on local history if you want to keep totals between sessions. Sampling can miss short connections. The live speed view uses existing connections and sends no test requests.

## Site response time

In **Site Response Test**, set `x.com` as the target. In **Proxies**, click the site reading on a node to test it, or the globe to test the group.

In `74 | 228 ms`, 74 ms is the usual latency and 228 ms is the time the node took to get a response from `x.com`. Both pages share the site result. Tests use data and may affect automatic node selection. A response alone tells you little about bandwidth or whether you can sign in.

## Updates

Quit Lane and extract the new release into a fresh folder, including `resources`. Lane reads your existing settings from `%APPDATA%\io.clashverge.lane`. Lane and Clash Verge Rev have separate settings but share the system service, ports and TUN. Run one client at a time.

[App routing](./routing.png) · [Traffic](./traffic.png) · [Site tests](./sites.png) · [Source](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · **English** · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)
