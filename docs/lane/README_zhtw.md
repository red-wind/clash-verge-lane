# Clash Verge Lane

[**下載 Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256)

[**下載 Intel Mac 測試版 (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [安裝說明](macos.md)

Clash Verge Lane 是 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 的非官方分支，採用 [Mihomo](https://github.com/MetaCubeX/mihomo) 核心。開啟 TUN 時，可以指定哪些程式能使用代理，也能查到各程式用了多少代理流量。

完整解壓縮 ZIP。從系統匣結束其他 Clash Verge 用戶端，再執行 `clash-verge.exe`。首次使用時請先匯入訂閱。

此版本未經數位簽署。更新時請先結束 Lane，手動將新版解壓縮至新目錄。設定獨立儲存於 `%APPDATA%\io.clashverge.lane`，系統服務、連接埠和 TUN 由各用戶端共用。

## 選擇應用程式

在規則模式下開啟「應用程式分流」，選擇「僅所選應用程式使用代理」。加入行程並保留「沿用原規則」，儲存後重新連線。例如，若訂閱中有 `192.168.0.0/16` 的直連規則，Chrome 存取該網段時仍會直連。

指定群組只會套用到確定經由代理的普通規則。混合群組、動態群組、手動設定的行程規則及複雜條件沿用原策略。若所選群組已移除，系統會拒絕該應用程式的新連線，請重新選擇群組。

其他應用程式和未識別的行程均直連。使用本機代理連接埠的程式可以不開 TUN。未經 Mihomo 的流量不在分流範圍內。

## 查看流量

「流量分析」從主視窗開啟時開始統計。依行程及實際出口查看用量，或依網域查看即時傳輸速率。重新建立視窗會重設累計值。可自行啟用本機歷史紀錄，短連線可能漏計。

## 測試網站回應

在網站回應測試中確認目前的節點，將 `x.com` 設為目標。代理頁上的 `74 | 228 ms` 分別顯示一般延遲及經該節點存取網站的回應時間。切換頁面會保留已完成的結果。

手動測試會消耗流量，也可能影響自動選路。回應時間無法衡量下載頻寬，收到回應也不保證服務已解鎖。選用 HTTP 測試時會依本機規則連線，可能直連。

[原始碼](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · [English](./README_en.md) · **繁體中文** · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)
