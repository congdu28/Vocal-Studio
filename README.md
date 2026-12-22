# 🎤 Vocal Studio (v2.0)

Ứng dụng tối ưu giọng hát karaoke chuẩn phòng thu cho **Android (100% Offline trên điện thoại, KHÔNG cần máy tính!)**, đồng thời hỗ trợ **Web** và **Máy chủ PC tùy chọn** (cho AI Python `demucs`).

> **Mục tiêu:** Cài APK là dùng ngay mọi lúc mọi nơi — **không cần bật máy tính, không cần Wi-Fi, không cần duyệt CH Play / App Store**.

---

## ✨ Tính năng nổi bật (v2.0)

- **100% Xử lý cục bộ trên điện thoại (Offline FFmpeg 9.0.2):**
  - Tích hợp sẵn **`munim-ffmpeg` + Nitro Modules** chạy trực tiếp trong ứng dụng Android (hỗ trợ cả `arm64-v8a` & `armeabi-v7a`, 16 KB page size).
  - Tự động tăng tốc phần cứng **`h264_mediacodec`** và dự phòng **`libopenh264`** khi xử lý mọi định dạng video.
  - Không còn bắt buộc bật máy tính (`npm start`) — chỉ chuyển sang **Máy chủ PC** trong mục *Cài đặt* nếu bạn dùng trình duyệt Web hoặc muốn chạy AI Python `demucs`.
- **Giao diện chuẩn Apple HIG:**
  - Dark Mode dịu mắt, thanh công cụ / tab bar / bottom sheet **kính mờ (translucent/blur)**, bo góc mượt continuous corners, font `SF Pro` + `SF Mono` cố định số.
  - **Hero Waveform thực tế** (72 cột peak trích xuất ngay trên điện thoại), kéo scrub chọn đoạn nghe thử & so sánh **Gốc / Studio**.
  - **Progressive Disclosure** + **Undo / Redo** + nút **Nghe thử Studio 1 chạm** + Bottom Sheet 2 tab gọn gàng (*Âm sắc & Lọc* / *Hiệu ứng & Beat*).
- **Chuỗi xử lý DSP phòng thu đầy đủ:**
  - Khử ồn sâu (`afftdn` + `anlmdn`), Khử vang phòng sâu (`dereverb`), Chống vỡ mic (`declip`/`declick`), De-esser (`6.8 kHz`), Đổi tone (`±6.0 st`), Compressor, Reverb & Echo có pre-delay chống méo pha, Chuẩn hóa `-14 LUFS`, Cắt đoạn đầu/cuối.
- **Thu âm trực tiếp**, **Ghép Giọng + Beat (`Sync ms`)**, **Tách Giọng / Beat Offline**, **Nhận mọi định dạng file** (`*/*`), và **Tự cập nhật APK ngay trong app**.

---

## 📲 Cài đặt ứng dụng Android (APK)

1. Mở [**Releases**](https://github.com/congdu28/Vocal-Studio/releases) → tải **`Vocal-Studio-v2.0.apk`** (hoặc bấm **Cập nhật** trực tiếp trong bản `v1.1`–`v1.4`).
2. Mở app lên là dùng **ngay lập tức hoàn toàn Offline** — không cần cấu hình IP!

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
npm run release:bump -- v2.1
git add -A
git commit -m "release: v2.1"
git tag -a v2.1 -m "Vocal Studio v2.1"
git push origin main --tags
```
