# Clash Verge Lane

[**تنزيل Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256)

[**تنزيل النسخة التجريبية لأجهزة Mac بمعالجات Intel (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [دليل التثبيت](macos.md#testing-clash-verge-lane-on-macos)

Clash Verge Lane فرع غير رسمي من [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) يستخدم نواة [Mihomo](https://github.com/MetaCubeX/mihomo).

فكّ ضغط الملف كاملًا وأغلق Clash Verge من منطقة الإعلام، ثم شغّل `clash-verge.exe`. لا يحمل هذا الإصدار توقيعًا رقميًا. لتحديث Lane، نزّل الإصدار الجديد يدويًا.

تُحفظ إعدادات Lane منفصلة في `%APPDATA%\io.clashverge.lane`. تظل المنافذ وخدمة النظام وواجهة TUN مشتركة.

## اختيار التطبيقات والوصول إلى الشبكة المحلية

فعّل «وضع القواعد». افتح «توجيه التطبيقات» واختر «استخدام الوكيل للتطبيقات المحددة فقط». أضف التطبيقات بالاسم أو بمسار الملف التنفيذي. تتصل التطبيقات الأخرى والعمليات غير المعروفة مباشرة.

تتبع التطبيقات المحددة قواعد الاشتراك افتراضيًا. إذا نصّت قاعدة على الاتصال المباشر بالشبكة المحلية فسيظل الاتصال مباشرًا. عند تعيين مجموعة لتطبيق، لا تُجرّب إلا حين تحدد قاعدة عادية مسارًا يمر حصرًا عبر وكيل. تبقى سياسات المجموعات المختلطة وقواعد العمليات الأصلية سارية.

أعد توصيل التطبيق بعد الحفظ. يمكنك تفعيل TUN إذا لم تصل اتصالاته إلى Clash.

## تتبّع استهلاك البيانات

في «حركة البيانات» اختر آخر ساعة مثلًا لمراجعة استهلاك كل تطبيق حسب مسار الخروج الفعلي. حفظ السجل المحلي اختياري. قد لا تُسجّل بعض الاتصالات القصيرة.

## اختبار استجابة الموقع

في «اختبار استجابة المواقع» اختر `x.com` هدفًا لاختبار العُقد. في صفحة الوكلاء تظهر القراءتان بالترتيب «زمن الاستجابة المعتاد | زمن استجابة الموقع عبر العقدة». تبقى النتائج عند التنقل بين الصفحات. تستهلك الاختبارات اليدوية بعض البيانات. تقيس زمن الاستجابة فقط، ولا تقيس عرض النطاق أو تؤكد إمكانية استخدام الخدمة.

[الشيفرة المصدرية](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · **العربية** · [فارسی](./README_fa.md)
