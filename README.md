# 🎤 Vocal Studio

Ứng dụng tối ưu giọng hát karaoke chuẩn phòng thu cho **Android, iOS & Web**, hỗ trợ chỉnh sửa **cả video quay hát lẫn file ghi âm**, tích hợp ghép beat rời và căn nhịp tự động.

> **Mục tiêu:** Dùng cá nhân & chia sẻ cho bạn bè — **không cần duyệt CH Play / App Store**, xử lý miễn phí bằng **FFmpeg Studio Engine** chạy local trên máy tính.

---

## ✨ Tính năng chính (v1.0)

- **2 chế độ làm việc:**
  - **Sửa 1 File (Video / Ghi âm):** Tự tách âm thanh từ video để làm sạch & tối ưu, rồi ghép ngược lại vào video gốc (giữ nguyên độ nét).
  - **Ghép Giọng + Beat:** Dành cho khi đeo tai nghe thu riêng giọng; có thanh **căn độ trễ (`Sync ms`)** và cân bằng âm lượng Giọng / Beat.
- **5 Preset phòng thu 1 chạm:**
  - *Ballad Ấm Áp*, *Bolero Ngọt Ngào*, *Acoustic Mộc*, *Pop / R&B Hiện Đại*, *Sân Khấu Live*.
- **Chuỗi xử lý phòng thu (FFmpeg DSP):**
  - Lọc ù nền (High-pass) & Khử ồn (Denoise)
  - Làm dày giọng (Warmth) & Mở độ sáng / Air (Presence)
  - Giảm tiếng xì chói `s/x` (De-esser)
  - Nén đều giọng & chống vỡ tiếng (Compressor + Limiter)
  - Studio Reverb & Echo/Delay
  - Chuẩn hóa âm lượng mạng xã hội **`-14 LUFS`** (tối ưu TikTok, Reels, YouTube)
  - Cắt nhanh đoạn đầu / cuối (Trim)
- **Nghe thử 15 giây (Trước / Sau):** So sánh tức thì bản gốc thu bằng điện thoại và bản đã qua phòng thu ngay ở đoạn điệp khúc.
- **Xuất file linh hoạt:** `MP4 Video`, `MP3 320k`, `WAV Studio` — tải về máy hoặc mở bảng chia sẻ thẳng sang Zalo / Facebook / TikTok.

---

## 📲 Cài đặt ứng dụng Android (APK)

1. Mở trang [**Releases**](https://github.com/congdu28/Vocal-Studio/releases) của repository.
2. Tải file **`Vocal-Studio-vX.Y.apk`** của phiên bản mới nhất.
3. Mở file APK trên điện thoại Android và cho phép cài đặt từ nguồn này.

---

## 🖥️ Chạy Bộ Xử Lý (Server) & Bản Web trên máy tính

Yêu cầu: **Node.js 18+** (không cần cài FFmpeg riêng, đã tích hợp sẵn qua `ffmpeg-static`).

```bash
# 1. Cài dependencies cho server & app
npm run install:all

# 2. Build bản Web (tùy chọn, để mở web trực tiếp trên trình duyệt)
npm run build:web

# 3. Khởi động Vocal Studio Server
npm start
```

Khi chạy thành công, terminal sẽ hiển thị:
- Trên máy tính: `http://localhost:4000`
- Trên điện thoại (cùng Wi-Fi): `http://192.168.x.x:4000`

Mở app **Vocal Studio** trên điện thoại → chạm nút trạng thái **Server** ở góc phải → nhập địa chỉ `http://192.168.x.x:4000` → bấm **Kiểm tra kết nối**.

---

## 🚀 Quy trình nâng Version & tự động Release APK mới

Mỗi khi cập nhật tính năng, chạy lệnh sau để nâng version đồng bộ (cập nhật `package.json`, `app.json`, tăng `versionCode`, và nhãn phiên bản trong app):

```bash
# Ví dụ nâng lên v1.1
npm run release:bump -- v1.1

# Commit, gắn tag và đẩy lên GitHub
git add -A
git commit -m "release: v1.1"
git tag -a v1.1 -m "Vocal Studio v1.1"
git push origin main --tags
```

GitHub Actions (`.github/workflows/release-apk.yml`) sẽ tự động build file **`Vocal-Studio-v1.1.apk`** và đăng lên trang **GitHub Releases**.

---

## 🧪 Chạy kiểm thử backend

```bash
npm run test:server
```
