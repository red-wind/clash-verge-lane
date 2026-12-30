# Clash Verge Lane

[**Скачать Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256)

[**Скачать тестовую версию для Mac с процессором Intel (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [Инструкция по установке](macos.md#testing-clash-verge-lane-on-macos)

Clash Verge Lane — неофициальная версия [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) на ядре [Mihomo](https://github.com/MetaCubeX/mihomo).

Распакуйте ZIP-архив целиком. Закройте Clash Verge через меню в области уведомлений и запустите `clash-verge.exe`. У этой версии нет цифровой подписи. Обновления устанавливаются вручную.

Lane хранит настройки отдельно в `%APPDATA%\io.clashverge.lane`. Порты, служба и интерфейс TUN общие с другими клиентами.

## Выбор приложений и доступ к локальной сети

В разделе **Главная → Режим работы** выберите **Правила**. Откройте **Маршруты приложений**, включите **Прокси только для выбранных приложений** и добавьте процессы.

По умолчанию выбранные приложения следуют правилам подписки, включая прямой доступ к локальной сети и отклонение соединений. Заменить группу можно, только если правило однозначно направляет трафик через прокси. Для смешанных групп и правил по процессам сохраняются исходные настройки. Остальные процессы, включая неопознанные, подключаются напрямую. Примените изменения и заново подключите приложения. Включать TUN необязательно.

## Учёт трафика

Раздел **Трафик** показывает расход по приложениям и фактическим выходам, пока работает главное окно. Короткие соединения могут не попасть в статистику. Хранение данных можно включить в поле **Локальная история**.

## Проверка отклика

Откройте **Тест → Отклик сайтов** и нажмите **Выбрать** на карточке `x.com`. В разделе **Прокси** вы увидите `обычная задержка | отклик через узел`. Нажмите на правое значение, чтобы запустить проверку. Она расходует трафик, не измеряет пропускную способность и не подтверждает доступ к сервису. При переходе между страницами результаты сохраняются.

[Исходный код](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · **Русский** · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)
