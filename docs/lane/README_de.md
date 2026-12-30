# Clash Verge Lane

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · **Deutsch** · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)

Clash Verge Lane ist ein inoffizieller Community-Ableger von [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) für Windows x64 mit [Mihomo](https://github.com/MetaCubeX/mihomo) als Kern.

## Herunterladen und starten

Laden Sie unter [GitHub Releases](https://github.com/red-wind/clash-verge-lane/releases) das Archiv mit der Endung `windows-x64.zip` herunter und entpacken Sie es. Beenden Sie vor dem Start von `clash-verge.exe` andere Proxy-Clients. Diese Vorschauversion ist nicht digital signiert. Updates installieren Sie manuell.

Lane speichert seine Einstellungen separat unter `%APPDATA%\io.clashverge.lane`. Ports, Systemdienst und TUN werden gemeinsam mit anderen Clients genutzt.

## Apps und lokales Netz

Wählen Sie **Startseite → Proxy-Modus → Regel-Modus**. Öffnen Sie **App-Routing**, aktivieren Sie **Proxy nur für ausgewählte Apps** und fügen Sie die Prozesse hinzu.

Für ausgewählte Apps gelten standardmäßig die Regeln Ihres Abonnements, auch für direkte Verbindungen ins lokale Netz und für gesperrte Ziele. Eine andere Gruppe können Sie nur zuweisen, wenn die Regel eindeutig über einen Proxy führt. Gemischte Gruppen und bestehende Prozessregeln bleiben unverändert. Andere und unbekannte Prozesse verbinden sich direkt. Übernehmen Sie die Änderungen und verbinden Sie die Apps erneut. TUN ist optional.

## Datenverbrauch prüfen

**Datenverkehr** erfasst den Verbrauch je App und tatsächlicher Verbindungsart, solange das Hauptfenster läuft. Kurze Verbindungen können fehlen. Der lokale Verlauf ist optional.

## Antwortzeit messen

Klicken Sie unter **Testen → Website-Antwortzeit** bei `x.com` auf **Ziel setzen**. Unter **Proxy** sehen Sie `normale Latenz | Antwortzeit über den Knoten`. Klicken Sie zum Testen auf den rechten Wert. Der manuelle Test verbraucht Daten. Er misst keine Bandbreite und garantiert keinen Zugriff auf den Dienst. Die Ergebnisse bleiben beim Seitenwechsel erhalten.

---

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) · [#8582](https://github.com/clash-verge-rev/clash-verge-rev/issues/8582) · [#8108](https://github.com/clash-verge-rev/clash-verge-rev/issues/8108) · [#8175](https://github.com/clash-verge-rev/clash-verge-rev/issues/8175) · [#9021](https://github.com/clash-verge-rev/clash-verge-rev/issues/9021) · [GPL-3.0](../../LICENSE)
