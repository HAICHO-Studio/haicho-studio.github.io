# Trang web HAICHO Studio

Trang tĩnh, chạy trên GitHub Pages, tiếng Việt và tiếng Anh. Mỗi lần có thay đổi trên nhánh `main`, GitHub tự dựng lại trang và đưa lên mạng sau vài phút. Nếu có lỗi, trang đang chạy vẫn giữ nguyên; xem lý do ở thẻ **Actions**.

Repo này công khai, ai cũng đọc được, kể cả lịch sử thay đổi. Chỉ đưa lên những gì đã sẵn sàng công bố.

## Thay ảnh và video

Mở thư mục trên github.com, chọn **Add file → Upload files**, kéo tệp vào rồi bấm **Commit changes**. Ảnh nhận `.jpg .png .webp .avif`, video nhận `.mp4 .webm`. Khi thay bằng tệp khác đuôi, nhớ xóa tệp cũ.

| Chỗ trên trang | Đặt tệp | Cỡ nên dùng |
|---|---|---|
| Nền đầu trang (chưa có thì là cảnh khối 3D chữ HAICHO STUDIO) | `media/studio/hero.jpg`, thêm `hero.mp4` nếu muốn có video | 2560 × 1440, video dưới 10 MB |
| Ảnh bìa từng game (chưa có thì là ô xám) | `cover.jpg` hoặc `cover.mp4` trong `media/games/uptohell-culi/`, `uptohell-leader/`, `uptohell-admin/` | 1920 × 1080, chủ thể ở giữa hoặc hơi lệch phải |
| Hình bên cạnh phần "Chúng tôi là HAICHO" (chưa có thì là ô xám) | `media/studio/studio.jpg` hoặc `studio.mp4` | 1920 × 1080 |
| Logo trên thanh menu | `media/studio/logo.png` | nền trong suốt, hiện trên nền đen |

Ảnh được tự thu nhỏ cho điện thoại và tự xóa dữ liệu ẩn (toạ độ, tên máy). Muốn ô xám hiện tên tệp cần đặt thì sửa `"showSlotNames"` thành `true` trong `content/studio.json`.

## Sửa chữ

| Muốn sửa | Tệp |
|---|---|
| Email, mạng xã hội, link Steam, giới thiệu studio | `content/studio.json` |
| Tên, trạng thái, câu giới thiệu từng game | `content/games/*.json` |
| Chữ trên nút và menu | `src/ui.mjs` |

Mỗi đoạn có bản `vi` và `en`. Email hoặc link để trống thì không hiện. Điền link Steam thì nút wishlist tự xuất hiện.

**Thêm game:** sao chép một tệp trong `content/games/`, đổi tên tệp và số `order`, rồi tạo thư mục cùng tên trong `media/games/`.

## Xem thử trên máy

Cần [Node.js](https://nodejs.org) 22 trở lên.

```
npm ci --ignore-scripts
npm run build
npm run check
npm start
```

Rồi mở http://localhost:4173.

## Tên miền riêng

Vào **Settings → Pages → Custom domain**, điền tên miền, làm theo phần hướng dẫn DNS và bật **Enforce HTTPS**. Sau đó sửa `siteUrl` trong `content/studio.json`.

## Bảo mật

- Trang tĩnh: không có máy chủ, cơ sở dữ liệu, tài khoản, biểu mẫu hay cookie.
- Chính sách nội dung chỉ cho chạy mã và tải tệp của chính trang.
- Mọi chữ trong `content/` được xử lý để không chèn được mã. Liên kết ngoài bắt buộc là `https://`.
- Các bước tự động được khóa theo mã phiên bản, chạy với quyền tối thiểu. Dependabot nhắc cập nhật mỗi tháng.
- Nên bật xác thực hai lớp cho tài khoản GitHub: ai vào được tài khoản thì sửa được trang.

## Quyền sử dụng

Nội dung, hình ảnh và tên HAICHO Studio, UptoHell: giữ mọi quyền. Phông Archivo dùng giấy phép SIL OFL 1.1 (`src/fonts/`).
