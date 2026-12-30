# Clash Verge Lane

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · **日本語** · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)

Clash Verge Lane は、[Mihomo](https://github.com/MetaCubeX/mihomo) を搭載した [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) の Windows x64 向け非公式フォークで、コミュニティが開発しています。

## ダウンロードと起動

[GitHub Releases](https://github.com/red-wind/clash-verge-lane/releases) から `windows-x64.zip` をダウンロードして展開し、他のプロキシクライアントを終了してから `clash-verge.exe` を起動します。署名のないプレビュー版です。更新時は手動で新版をダウンロードしてください。

設定は Lane 専用の `%APPDATA%\io.clashverge.lane` に保存されます。ポート、Windows サービス、TUN は他のクライアントと共有します。

## アプリを選び、LAN への直接接続を維持する

「ホーム」で「ルールモード」に切り替え、「アプリ別ルーティング」で「選択したアプリのみプロキシを使用」を選び、`chrome.exe` を追加します。選択していないアプリと不明なプロセスは直接接続します。

初期設定では、Chrome はプロファイルのルールに従います。たとえば `192.168.1.15:6363` が `DIRECT` に一致すれば、グループを指定しても直接接続します。指定したグループを試すのは、通常のルールでプロキシ経由と確定した場合だけです。混在グループやプロセス別のルールはそのまま適用します。

保存してから Chrome を再接続してください。Clash を経由しない通信も対象にしたい場合は TUN を有効にできます。

## 通信量を確認する

「通信量」で期間を選ぶと、アプリと実際の接続経路ごとに使用量を確認できます。記録はメインウィンドウを開くと始まります。ローカル履歴の保存は任意です。短い接続は記録から漏れることがあります。

## ノードごとの応答時間を測る

「プロキシ」で「サイトテスト」を有効にし、`x.com` を保存します。表示は `通常の遅延 | ノード経由の応答時間` の順です。右側の数値で個別に、地球アイコンでグループ全体をテストできます。ページを移動しても結果は残ります。

手動テストでは少量の通信が発生します。測定対象は応答時間で、帯域幅は測定しません。応答があってもサービスを利用できるとは限りません。

---

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) · [#8582](https://github.com/clash-verge-rev/clash-verge-rev/issues/8582) · [#8108](https://github.com/clash-verge-rev/clash-verge-rev/issues/8108) · [#8175](https://github.com/clash-verge-rev/clash-verge-rev/issues/8175) · [#9021](https://github.com/clash-verge-rev/clash-verge-rev/issues/9021) · [GPL-3.0](../../LICENSE)
