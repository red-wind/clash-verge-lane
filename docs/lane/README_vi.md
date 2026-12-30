# Clash Verge Lane

[**Tải xuống Windows x64 (ZIP)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip) · [0.2.0](https://github.com/red-wind/clash-verge-lane/releases/tag/lane-0.2.0) · [SHA-256](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-windows-x64.zip.sha256)

[**Tải bản thử nghiệm cho máy Mac dùng chip Intel (DMG)**](https://github.com/red-wind/clash-verge-lane/releases/download/lane-0.2.0/Clash-Verge-Lane-0.2.0-macos-x64-preview.71e09f9d.dmg) · [Hướng dẫn cài đặt](macos.md#testing-clash-verge-lane-on-macos)

Clash Verge Lane là một nhánh không chính thức của [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev), sử dụng lõi [Mihomo](https://github.com/MetaCubeX/mihomo).

Giải nén toàn bộ tệp ZIP. Thoát Clash Verge từ khay hệ thống rồi chạy `clash-verge.exe`. Phiên bản này chưa có chữ ký số. Bạn cần tải bản cập nhật theo cách thủ công.

Cấu hình riêng ở `%APPDATA%\io.clashverge.lane`. Cổng, dịch vụ Windows và TUN dùng chung.

## Chọn ứng dụng

Ở chế độ **Quy tắc**, mở **Định tuyến theo ứng dụng**, chọn **Chỉ dùng proxy cho ứng dụng đã chọn** rồi thêm `chrome.exe`. Ứng dụng khác và tiến trình chưa xác định kết nối trực tiếp.

Chrome mặc định theo quy tắc của cấu hình. Nếu `192.168.1.15:6363` khớp `DIRECT`, Chrome vẫn kết nối trực tiếp. Lane chỉ thử nhóm đã chọn khi bắt buộc qua proxy. Nhóm hỗn hợp và quy tắc tiến trình giữ nguyên.

Lưu rồi kết nối lại. TUN tùy chọn.

## Lưu lượng

Chọn khoảng thời gian để xem theo ứng dụng và đường ra thực tế. Lịch sử trên máy là tùy chọn. Kết nối ngắn dễ bị bỏ sót.

## Đo phản hồi

Bật **Proxy → Kiểm tra trang web**, lưu `x.com`. Màn hình hiển thị `độ trễ thông thường | phản hồi qua nút`. Nhấn số bên phải để đo. Chuyển trang vẫn giữ kết quả.

Đo thủ công tốn dữ liệu, không đo băng thông. Có phản hồi chưa chắc truy cập được dịch vụ.

[Mã nguồn](https://github.com/red-wind/clash-verge-lane/tree/lane-0.2.0) · [GPL-3.0-only](../../LICENSE)

---

[简体中文](../../.github/README.md) · [English](./README_en.md) · [繁體中文](./README_zhtw.md) · [日本語](./README_ja.md) · [한국어](./README_ko.md) · [Deutsch](./README_de.md) · [Español](./README_es.md) · [Português](./README_pt.md) · [Русский](./README_ru.md) · [Türkçe](./README_tr.md) · [Bahasa Indonesia](./README_id.md) · **Tiếng Việt** · [Татарча](./README_tt.md) · [العربية](./README_ar.md) · [فارسی](./README_fa.md)
