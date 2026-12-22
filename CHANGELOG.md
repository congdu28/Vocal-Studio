# Nhật ký thay đổi — Vocal Studio

Mỗi phiên bản chỉ liệt kê đúng những thay đổi mới của riêng phiên bản đó để hiển thị gọn gàng ngay trong ứng dụng và trên GitHub Releases.

## [v2.4.2] - 2026-12-22
- **Hiển thị đúng thay đổi của bản mới khi cập nhật:** Tự động tách riêng nhật ký thay đổi cho từng phiên bản từ `CHANGELOG.md`, loại bỏ đoạn giới thiệu cố định và ký tự Markdown thô, đồng thời gom đủ thay đổi nếu bạn nâng cấp cách nhiều bản.
- **Làm mới giao diện cập nhật Soft Glass:** Thiết kế lại hộp thoại cập nhật dạng bottom sheet kính mờ có biểu tượng trạng thái, ngày phát hành, thanh so sánh phiên bản, chip thông tin APK, danh sách thay đổi có phân loại icon và thanh tiến trình tải mượt hơn.
- **Xem nhanh thay đổi ở Cài đặt & thanh thông báo:** Thêm khung xem trước thay đổi ngay trong mục Cài đặt và dòng tóm tắt thay đổi đầu tiên trên banner thông báo bản mới.

## [v2.4.1] - 2026-12-22
- **Chất lượng xuất MP4 đúng mức đã chọn:** Các mức Nhẹ (720p · 2.5 Mbps), Chuẩn (1080p · 5 Mbps) và Cao (1080p HQ · 8 Mbps) luôn nén lại đúng độ phân giải và bitrate hiển thị thay vì giữ nguyên dung lượng gốc.
- **Chế độ Master giữ hình gốc rõ ràng hơn:** Chỉ mức Master mới copy thẳng luồng video gốc không giảm nét khi chưa cắt/chỉnh hình, kèm nhãn "Giữ hình gốc (Copy nhanh) · AAC 320k" và ước tính dung lượng sát file gốc.
- **Tự động căn kích thước chẵn khi mã hóa:** Bảo đảm video quay màn hình có chiều rộng/cao lẻ không bị lỗi mã hóa trên Android và máy chủ PC.

## [v2.4] - 2026-12-22
- **Đa tỉ lệ khung hình (Gốc / 9:16 / 16:9 / 1:1 / 4:5 / 3:4):** Hỗ trợ cả MP4 Video và Video Sóng Âm với 3 kiểu lấp khung Lấp đầy (Crop), Nền mờ (Blur Fill) và Viền đen (Fit/Pad).
- **Thêm chữ tiếng Việt nhiều lớp (tối đa 12 lớp):** Kéo thả trực tiếp trên khung video, 5 kiểu chữ, chỉnh cỡ/màu/nền/đậm/nghiêng, mờ dần và hẹn giờ hiện/ẩn từng lớp.
- **Chỉnh tốc độ video (0.5× – 2.0×):** Đồng bộ tốc độ xem trước & xuất file, tùy chọn Giữ cao độ giọng hoặc hiệu ứng Slowed / Nightcore.
- **Bộ lọc màu & 6 thanh chỉnh thông số Offline:** 8 bộ lọc điện ảnh, 6 thanh chỉnh (Độ sáng, Tương phản, Bão hòa, Nhiệt độ màu, Độ nét, Viền tối) và nút xem khung hình màu & chữ thật từ FFmpeg.
- **Giao diện Soft Glass Giọng hát | Video:** Chuyển nhanh giữa bảng chỉnh âm thanh và chỉnh hình ảnh ngay trong Studio.

## [v2.3] - 2026-12-22
- **Xuất file đa chất lượng (Nhẹ / Chuẩn / Cao / Master):** Hỗ trợ MP4, Video Sóng Âm, MP3 (128k–320k) và WAV 24-bit 48kHz kèm ước tính dung lượng trước khi xuất.
- **Làm mới giao diện Soft Glass / Liquid Glass:** Thẻ kính mờ hiện đại, thanh tab nổi, dễ thao tác một tay trên điện thoại.
- **Preset cá nhân & lưu Thư viện 1 chạm:** Lưu/quản lý cấu hình giọng hát riêng và xuất thẳng video vào Thư viện ảnh.

## [v2.2] - 2026-12-22
- **Nghe thử trọn bài realtime 0ms:** Đồng bộ phát video gốc với bộ xử lý Web Audio DSP và gạt nhanh Gốc | Studio.
- **Nhận mọi định dạng file (*/*) & dọn cache:** Chọn thoải mái từ SAF, Zalo, Telegram, Máy ghi âm và tự động dọn tệp tạm cũ hơn 24h.

## [v2.1] - 2026-12-22
- **Xử lý 100% Offline trên Android bằng FFmpeg 9.0.2:** Tích hợp `munim-ffmpeg` bản ARM64 gọn nhẹ (~59 MB), hỗ trợ tăng tốc phần cứng `h264_mediacodec`.
- **Tự động cập nhật APK trong ứng dụng:** Kiểm tra, tải về và mở trình cài đặt bản mới trực tiếp từ GitHub Releases.
