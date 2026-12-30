# Clash Verge Lane

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · **Bahasa Indonesia** · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)

Clash Verge Lane adalah versi turunan tidak resmi [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) untuk Windows x64 yang dikembangkan komunitas dengan inti [Mihomo](https://github.com/MetaCubeX/mihomo).

## Unduh dan jalankan

Unduh `windows-x64.zip` dari [GitHub Releases](https://github.com/red-wind/clash-verge-lane/releases) lalu ekstrak isinya. Tutup klien proksi lain sebelum menjalankan `clash-verge.exe`. Versi pratinjau ini belum ditandatangani secara digital. Pembaruan dilakukan secara manual.

Lane menyimpan pengaturan sendiri di `%APPDATA%\io.clashverge.lane`. Port, layanan Windows, dan TUN dipakai bersama dengan klien lain.

## Perutean aplikasi dan jaringan lokal

Di **Home → Proxy Mode**, pilih **Mode Aturan**. Buka **Perutean aplikasi**, pilih **Proksi hanya untuk aplikasi terpilih**, lalu tambahkan `chrome.exe`. Aplikasi lain dan proses yang tidak dikenal terhubung langsung.

Secara bawaan, Chrome mengikuti aturan profil langganan. Jika `192.168.1.15:6363` cocok dengan aturan `DIRECT`, koneksi lokal tetap langsung. Lane hanya mencoba grup pilihan jika aturan biasa mengharuskan penggunaan proksi. Grup campuran dan aturan proses tetap mengikuti kebijakan semula.

Simpan perubahan lalu hubungkan kembali Chrome. TUN bersifat opsional.

## Periksa trafik

Di **Trafik**, pilih periode untuk melihat penggunaan data per aplikasi dan jalur keluar yang dipakai. Pencatatan dimulai saat jendela utama dibuka. Riwayat lokal opsional. Koneksi singkat bisa terlewat.

## Ukur waktu respons situs

Aktifkan **Proksi → Uji situs** dan simpan `x.com`. Setiap simpul menampilkan `latensi biasa | waktu respons lewat simpul`. Klik angka kanan untuk menguji satu simpul atau ikon bola dunia untuk seluruh grup. Hasil tetap tersedia saat berpindah halaman.

Uji manual memakai data dan tidak mengukur lebar pita. Respons tidak menjamin layanan dapat diakses.

---

[Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) · [#8582](https://github.com/clash-verge-rev/clash-verge-rev/issues/8582) · [#8108](https://github.com/clash-verge-rev/clash-verge-rev/issues/8108) · [#8175](https://github.com/clash-verge-rev/clash-verge-rev/issues/8175) · [#9021](https://github.com/clash-verge-rev/clash-verge-rev/issues/9021) · [GPL-3.0](../../LICENSE)
