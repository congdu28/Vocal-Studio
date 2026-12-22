# 🎤 Vocal Studio

Ứng dụng tối ưu giọng hát karaoke chuẩn phòng thu cho **Android, iOS & Web**, hỗ trợ **thu âm trực tiếp**, **tách giọng / beat AI**, **khử vang phòng sâu**, chỉnh sửa **cả video quay hát lẫn file ghi âm**, và **tự động cập nhật APK ngay trong app**.

> **Mục tiêu:** Dùng cá nhân & chia sẻ cho bạn bè — **không cần duyệt CH Play / App Store**, xử lý miễn phí bằng **FFmpeg Studio Engine** chạy local trên máy tính.

---

## ✨ Tính năng nổi bật (v1.1)

- **4 chế độ làm việc liền mạch:**
  - **Sửa 1 File (Video / Ghi âm):** Tự tách âm thanh từ video để tối ưu, rồi ghép ngược lại vào video gốc (giữ nguyên độ nét). Có tùy chọn **Tách giọng trước khi chỉnh** khi quay hát chung với loa karaoke.
  - **Ghép Giọng + Beat:** Dành cho khi đeo tai nghe thu riêng giọng; có thanh **căn độ trễ (`Sync ms`)** và cân bằng âm lượng Giọng / Beat.
  - **Thu Âm Trực Tiếp:** Thu giọng ngay trong app, hỗ trợ **mở Beat hát theo (đeo tai nghe)**, **đếm ngược 3 giây**, nghe lại bản thu và 1 chạm **"Chỉnh Studio ngay"**.
  - **Tách Giọng AI:** Tách bất kỳ bài hát / video nào thành 2 file riêng (**Giọng hát Vocal** & **Nhạc nền Beat**). Tự dùng **AI Demucs** nếu máy tính có cài Python Demucs, hoặc dùng **Smart Studio DSP** tức thì.
- **Khử vang sâu & Làm sạch chuẩn phòng thu:**
  - **Deep De-reverb:** Cắt cộng hưởng hộp phòng ngủ + downward expansion + gate mềm ép nhỏ đuôi vang thừa giữa các câu hát.
  - **Deep Denoise:** Kết hợp `afftdn` + `anlmdn` giảm tiếng quạt, điều hòa, tiếng xì nền.
  - **De-clip / De-click:** Phục hồi tiếng vỡ/lép bép khi hát cao quá gần mic điện thoại.
  - **5 Preset 1 chạm:** *Ballad Ấm Áp*, *Bolero Ngọt Ngào*, *Acoustic Mộc*, *Pop / R&B Hiện Đại*, *Sân Khấu Live*.
  - Chuẩn hóa âm lượng mạng xã hội **`-14 LUFS`** (TikTok, Reels, YouTube) & cắt đoạn nhanh (Trim).
- **Cập nhật trực tiếp trong app (Android):**
  - Tự động kiểm tra bản Release mới nhất trên GitHub khi mở app.
  - Tải thẳng file `Vocal-Studio-vX.Y.apk` có thanh tiến trình và tự mở trình cài đặt Android.
- **Nghe thử 15 giây (Trước / Sau)** & xuất `MP4 Video`, `MP3 320k`, `WAV Studio`.

---

## 📲 Cài đặt & Cập nhật ứng dụng Android (APK)

1. Lần đầu: mở trang [**Releases**](https://github.com/congdu28/Vocal-Studio/releases), tải file **`Vocal-Studio-v1.1.apk`** và cài đặt.
2. Từ `v1.1` trở đi: khi có bản mới, app sẽ hiện thông báo ngay đầu màn hình — bấm **Cập nhật → Tải & Cài đặt ngay** để tự tải và cài đè bản mới.

---

## 🖥️ Chạy Bộ Xử Lý (Server) & Bản Web trên máy tính

Yêu cầu: **Node.js 18+** (đã tích hợp sẵn FFmpeg qua `ffmpeg-static`).

```bash
# 1. Cài dependencies cho server & app
npm run install:all

# 2. Build bản Web (tùy chọn, mở web trực tiếp trên trình duyệt)
npm run build:web

# 3. Khởi động Vocal Studio Server
npm start
```

### (Tuỳ chọn) Nâng cấp lên AI Python tách giọng & khử vang cao cấp hơn
Server tự động phát hiện nếu máy bạn có cài:
```bash
pip install demucs          # AI tách giọng & beat chất lượng phòng thu
pip install deepfilternet   # AI khử ồn & vang sâu
```
Nếu không cài Python, server vẫn hoạt động đầy đủ ngay lập tức bằng bộ **Smart Studio DSP**.

---

## 🚀 Quy trình nâng Version & tự động Release APK mới

```bash
# Ví dụ nâng lên v1.2
npm run release:bump -- v1.2

git add -A
git commit -m "release: v1.2"
git tag -a v1.2 -m "Vocal Studio v1.2"
git push origin main --tags
```

GitHub Actions sẽ tự động build **`Vocal-Studio-v1.2.apk`** và đăng lên GitHub Releases — mọi điện thoại đang cài app sẽ nhận thông báo cập nhật ngay!

---

## 🧪 Chạy kiểm thử backend

```bash
npm run test:server
```
