# 🎤 Vocal Studio (v2.4.2)

Ứng dụng tối ưu giọng hát karaoke & chỉnh sửa video chuẩn phòng thu cho **Android (100% Offline trên điện thoại, KHÔNG cần máy tính!)**, đồng thời hỗ trợ **Web** và **Máy chủ PC tùy chọn** (cho AI Python `demucs`).

> **Mục tiêu:** Cài APK là dùng ngay mọi lúc mọi nơi — **không cần bật máy tính, không cần Wi-Fi, không cần duyệt CH Play / App Store**.

---

## ✨ Tính năng nổi bật (v2.0 – v2.4.2)

### 🎬 Chỉnh sửa Video Offline (`v2.4` – `v2.4.2`)
- **Đa tỉ lệ khung hình (`Gốc / 9:16 / 16:9 / 1:1 / 4:5 / 3:4`)** cho cả **MP4 Video** và **Video Sóng Âm**, kèm 3 kiểu lấp khung: **Lấp đầy (Crop)**, **Nền mờ (Blur Fill)** và **Viền đen (Fit/Pad)**.
- **Thêm chữ tiếng Việt nhiều lớp (`libass`, tối đa 12 lớp)**: kéo thả trực tiếp trên khung video, 5 kiểu chữ (*Cơ bản, Nền kính, Karaoke, Điện ảnh, Nổi bật*), chỉnh cỡ chữ/màu/nền/viền/đậm/nghiêng, hẹn giờ hiện/ẩn từng lớp và hiệu ứng mờ dần — hỗ trợ cả MP4 & Video Sóng Âm.
- **Chỉnh tốc độ (`0.5× – 2.0×`)**: đồng bộ tốc độ xem trước & xuất file, tùy chọn **Giữ cao độ giọng** hoặc chế độ **Slowed / Nightcore**.
- **Bộ lọc màu & Chỉnh thông số (100% LGPLv3 built-in)**:
  - 8 bộ lọc sẵn: *Gốc, Sống động, Ấm áp, Mát lạnh, Điện ảnh, Cổ điển, Đen trắng, Mờ phim*.
  - 6 thanh trượt: **Độ sáng, Tương phản, Bão hòa, Nhiệt độ màu, Độ nét, Viền tối (Vignette)**.
  - Nút **Màu & Chữ thật (FFmpeg)** kết xuất tức thì 1 khung hình chuẩn màu & chữ để kiểm tra trước khi xuất.
- **Chất lượng xuất MP4 đúng mức đã chọn (`v2.4.1`)**: *Nhẹ / Chuẩn / Cao* luôn nén đúng độ phân giải và bitrate; chỉ *Master* mới copy thẳng luồng gốc khi không cắt/chỉnh hình ảnh.
- Chế độ **Giọng hát | Video** gọn nhẹ ngay trong bảng chỉnh **Soft Glass / Liquid Glass**.

### 🎙️ Âm thanh Studio Realtime & Xuất đa chất lượng (`v2.1` – `v2.3`)
- **100% Xử lý cục bộ trên điện thoại (Offline FFmpeg 9.0.2):** tích hợp **`munim-ffmpeg` + Nitro Modules** (APK ARM64 siêu gọn ~59 MB, hỗ trợ 16 KB page size), tăng tốc phần cứng **`h264_mediacodec`** và dự phòng **`libopenh264`**.
- **Xem trọn video & chỉnh Realtime 0ms:** Web Audio DSP mirroring 1:1 chuỗi lọc FFmpeg, gạt **Gốc | Studio** tức thì, VU meter stereo & timeline cắt trực quan.
- **Xuất file đa chất lượng (`Nhẹ / Chuẩn / Cao / Master`)** cho MP4, Video Sóng Âm, MP3 (`128k–320k`) và WAV (`16-bit 44.1kHz → 24-bit 48kHz Master`) kèm ước tính dung lượng.
- **Chuỗi xử lý DSP đầy đủ:** Khử ồn sâu (`afftdn` + `anlmdn`), Khử vang phòng (`dereverb`), Chống vỡ mic (`declip`/`declick`), De-esser (`6.8 kHz`), Đổi tone (`±6.0 st`), Compressor, Vocal Doubler, Reverb & Echo có pre-delay, Chuẩn hóa `-14 LUFS`, Cắt đoạn.
- **Thu âm trực tiếp**, **Ghép Giọng + Beat (`Sync ms`)**, **Tách Giọng / Beat Offline**, **Lưu Thư viện 1 chạm**, **Preset cá nhân**, **Dọn Cache**, **Nhận mọi định dạng file** (`*/*`), và **Tự cập nhật APK ngay trong app**.

---

## 📲 Cài đặt ứng dụng Android (APK)

1. Mở [**Releases**](https://github.com/congdu28/Vocal-Studio/releases) → tải **`Vocal-Studio-v2.4.2-arm64.apk`** (hoặc bấm **Cập nhật** trực tiếp trong ứng dụng).
2. Mở file APK trên điện thoại Android để cài đặt (cho phép cài từ nguồn này nếu được hỏi).
3. Mở app lên là dùng **ngay lập tức hoàn toàn Offline** — không cần cấu hình IP!

---

## 🖥️ (Tuỳ chọn) Chạy Máy chủ PC cho bản Web hoặc AI Python Demucs

```bash
npm run install:all
npm run build:web
npm start
```

Mở trên máy tính tại `http://localhost:4000`, hoặc trong app điện thoại vào **Cài đặt → Máy chủ PC** và nhập địa chỉ `http://192.168.x.x:4000`.

---

## 🚀 Quy trình nâng Version & tự động Release APK mới

```bash
npm run release:bump -- v2.5
git add -A
git commit -m "release: v2.5"
git tag -a v2.5 -m "Vocal Studio v2.5"
git push origin main --tags
```
