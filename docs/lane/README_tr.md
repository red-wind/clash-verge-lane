# Clash Verge Lane

[**İndir Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256)

[**Intel işlemcili Mac için test sürümünü indir (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [Kurulum kılavuzu](macos.md#testing-clash-verge-lane-on-macos)

Clash Verge Lane, [Mihomo](https://github.com/MetaCubeX/mihomo) çekirdeğini kullanan, [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) tabanlı resmî olmayan bir sürümdür.

ZIP arşivinin tamamını bir klasöre çıkarın. Sistem tepsisinden Clash Verge uygulamasını kapatın ve `clash-verge.exe` dosyasını çalıştırın. Bu sürüm dijital olarak imzalanmamıştır. Güncellemeleri elle yükleyin.

Lane ayarlarını ayrı bir klasörde, `%APPDATA%\io.clashverge.lane` altında saklar. Bağlantı noktaları, sistem hizmeti ve TUN arayüzü diğer istemcilerle paylaşılır.

## Uygulama seçimi ve yerel ağ

Kural Modu’nu açın. **Uygulama yönlendirme** sayfasında **Yalnızca seçilen uygulamalar vekil kullansın** seçeneğini işaretleyin. İşlem adını veya çalıştırılabilir dosyanın yolunu ekleyin. Diğer uygulamalar ve tanımlanamayan işlemler doğrudan bağlanır.

Seçilen uygulamalar varsayılan olarak abonelik kurallarını izler. Örneğin yerel ağ için doğrudan bağlantı kuralı varsa bu bağlantı doğrudan kurulur. Atadığınız grup yalnızca standart bir kuralın trafiği kesin olarak vekile yönlendirdiği durumlarda denenir. Karma grupların ilkeleri ve mevcut işlem kuralları korunur.

Kaydettikten sonra uygulamayı yeniden bağlayın. Trafik Clash’e ulaşmıyorsa TUN’u açabilirsiniz.

## Trafik kullanımı

**Trafik** sayfasında **Son 1 saat** gibi bir aralık seçin. Kullanımı uygulamaya ve bağlantının gerçek çıkışına göre inceleyebilirsiniz. Yerel geçmiş isteğe bağlıdır. Kısa bağlantılar gözden kaçabilir.

## Site yanıt testi

**Site yanıt testi** bölümünde `x.com` adresini hedef olarak ayarlayın. Vekiller sayfasındaki değerler **normal gecikme | düğüm üzerinden site yanıt süresi** sırasıyla gösterilir. Sayfa değiştirince sonuçlar korunur. Elle başlattığınız testler veri kullanır. Yanıt süresi bant genişliğini ölçmez ve hizmete erişimi doğrulamaz.

[Kaynak kod](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · **Türkçe** · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)
