# Clash Verge Lane

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · **Türkçe** · [Bahasa Indonesia](./README_id.md) · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)

Clash Verge Lane, [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) projesinin topluluk tarafından Windows x64 için geliştirilen, [Mihomo](https://github.com/MetaCubeX/mihomo) çekirdeğini kullanan gayriresmî bir dalıdır.

## İndirme ve çalıştırma

[GitHub Releases](https://github.com/red-wind/clash-verge-lane/releases) sayfasından `windows-x64.zip` dosyasını indirin ve içeriğini bir klasöre çıkarın. Diğer Clash istemcilerini tamamen kapatın, ardından `clash-verge.exe` dosyasını çalıştırın. Bu önizleme sürümü dijital olarak imzalanmamıştır. Güncellemek için Lane’i kapatıp yeni sürümü elle indirin.

Lane ayarlarını ayrı bir klasörde, `%APPDATA%\io.clashverge.lane` altında saklar. Bağlantı noktaları, sistem hizmeti ve TUN arayüzü diğer istemcilerle paylaşılır.

## Uygulama seçimi ve yerel ağ

Kural Modu’nu açın. **Uygulama yönlendirme** sayfasında **Yalnızca seçilen uygulamalar vekil kullansın** seçeneğini işaretleyin. İşlem adını veya çalıştırılabilir dosyanın yolunu ekleyin. Diğer uygulamalar ve tanımlanamayan işlemler doğrudan bağlanır.

Seçilen uygulamalar varsayılan olarak abonelik kurallarını izler. Örneğin yerel ağ için doğrudan bağlantı kuralı varsa bu bağlantı doğrudan kurulur. Atadığınız grup yalnızca standart bir kuralın trafiği kesin olarak vekile yönlendirdiği durumlarda denenir. Karma grupların ilkeleri ve mevcut işlem kuralları korunur.

Kaydettikten sonra uygulamayı yeniden bağlayın. Trafik Clash’e ulaşmıyorsa TUN’u açabilirsiniz.

## Trafik kullanımı

**Trafik** sayfasında **Son 1 saat** gibi bir aralık seçin. Kullanımı uygulamaya ve bağlantının gerçek çıkışına göre inceleyebilirsiniz. Yerel geçmiş isteğe bağlıdır. Kısa bağlantılar gözden kaçabilir.

## Site yanıt testi

**Site yanıt testi** bölümünde `x.com` adresini hedef olarak ayarlayın. Vekiller sayfasındaki değerler **normal gecikme | düğüm üzerinden site yanıt süresi** sırasıyla gösterilir. Sayfa değiştirince sonuçlar korunur. Elle başlattığınız testler veri kullanır. Yanıt süresi bant genişliğini ölçmez ve hizmete erişimi doğrulamaz.

---

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) · [#8582](https://github.com/clash-verge-rev/clash-verge-rev/issues/8582) · [#8108](https://github.com/clash-verge-rev/clash-verge-rev/issues/8108) · [#8175](https://github.com/clash-verge-rev/clash-verge-rev/issues/8175) · [#9021](https://github.com/clash-verge-rev/clash-verge-rev/issues/9021) · [GPL-3.0](../../LICENSE)
