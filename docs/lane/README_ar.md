# Clash Verge Lane

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · **العربية** · [فارسی](./README_fa.md)

Clash Verge Lane فرع مجتمعي غير رسمي من [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) لنظام Windows x64، يعمل بنواة [Mihomo](https://github.com/MetaCubeX/mihomo).

## التنزيل والتشغيل

نزّل `windows-x64.zip` من [GitHub Releases](https://github.com/red-wind/clash-verge-lane/releases) وفكّ الضغط. أغلق برامج Clash الأخرى تمامًا، ثم شغّل `clash-verge.exe`. هذه نسخة معاينة بلا توقيع رقمي. للتحديث، أغلق Lane ونزّل الإصدار الجديد يدويًا.

تُحفظ إعدادات Lane منفصلة في `%APPDATA%\io.clashverge.lane`. تظل المنافذ وخدمة النظام وواجهة TUN مشتركة.

## اختيار التطبيقات والوصول إلى الشبكة المحلية

فعّل «وضع القواعد». افتح «توجيه التطبيقات» واختر «استخدام الوكيل للتطبيقات المحددة فقط». أضف التطبيقات بالاسم أو بمسار الملف التنفيذي. تتصل التطبيقات الأخرى والعمليات غير المعروفة مباشرة.

تتبع التطبيقات المحددة قواعد الاشتراك افتراضيًا. إذا نصّت قاعدة على الاتصال المباشر بالشبكة المحلية فسيظل الاتصال مباشرًا. عند تعيين مجموعة لتطبيق، لا تُجرّب إلا حين تحدد قاعدة عادية مسارًا يمر حصرًا عبر وكيل. تبقى سياسات المجموعات المختلطة وقواعد العمليات الأصلية سارية.

أعد توصيل التطبيق بعد الحفظ. يمكنك تفعيل TUN إذا لم تصل اتصالاته إلى Clash.

## تتبّع استهلاك البيانات

في «حركة البيانات» اختر آخر ساعة مثلًا لمراجعة استهلاك كل تطبيق حسب مسار الخروج الفعلي. حفظ السجل المحلي اختياري. قد لا تُسجّل بعض الاتصالات القصيرة.

## اختبار استجابة الموقع

في «اختبار استجابة المواقع» اختر `x.com` هدفًا لاختبار العُقد. في صفحة الوكلاء تظهر القراءتان بالترتيب «زمن الاستجابة المعتاد | زمن استجابة الموقع عبر العقدة». تبقى النتائج عند التنقل بين الصفحات. تستهلك الاختبارات اليدوية بعض البيانات. تقيس زمن الاستجابة فقط، ولا تقيس عرض النطاق أو تؤكد إمكانية استخدام الخدمة.

---

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) · [#8582](https://github.com/clash-verge-rev/clash-verge-rev/issues/8582) · [#8108](https://github.com/clash-verge-rev/clash-verge-rev/issues/8108) · [#8175](https://github.com/clash-verge-rev/clash-verge-rev/issues/8175) · [#9021](https://github.com/clash-verge-rev/clash-verge-rev/issues/9021) · [GPL-3.0](../../LICENSE)
