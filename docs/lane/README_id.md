# Clash Verge Lane

[**Unduh Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256)

[**Unduh versi uji untuk Mac Intel (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [Panduan instalasi](macos.md#testing-clash-verge-lane-on-macos)

Clash Verge Lane adalah cabang tidak resmi dari [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) yang menggunakan inti [Mihomo](https://github.com/MetaCubeX/mihomo).

Ekstrak seluruh isi ZIP. Tutup Clash Verge melalui ikon di area notifikasi, lalu jalankan `clash-verge.exe`. Versi ini tidak ditandatangani secara digital. Unduh pembaruan secara manual.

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

[Kode sumber](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · **Bahasa Indonesia** · [Tiếng Việt](./README_vi.md) · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)
