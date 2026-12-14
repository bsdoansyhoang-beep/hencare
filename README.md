# 🫁 HenCare PWA

**Đồng hành cùng phụ huynh kiểm soát hen cho trẻ mỗi ngày.**

---

## 🚀 Hướng dẫn Deploy lên Vercel (miễn phí, 10 phút)

### Bước 1 — Tạo tài khoản GitHub
1. Vào **github.com** → Sign up (miễn phí)
2. Tạo repository mới tên `hencare`
3. Upload toàn bộ thư mục này lên (kéo thả vào GitHub)

### Bước 2 — Deploy lên Vercel
1. Vào **vercel.com** → Sign up bằng tài khoản GitHub
2. Bấm **"Add New Project"**
3. Chọn repository `hencare`
4. Vercel tự nhận biết Vite → bấm **Deploy**
5. Chờ ~2 phút → nhận link dạng `hencare-abc123.vercel.app`

### Bước 3 — Thêm API Key
Chatbot AI và tính năng **tạo hồ sơ bệnh nhân từ ảnh** gọi Claude qua hàm máy chủ `/api/claude`
(Vercel: `api/claude.js`, Netlify: `netlify/functions/claude.mjs`, logic chung ở `server/claude-handler.mjs`),
nên API key chỉ nằm trên máy chủ, không lộ ra trình duyệt.
1. Vào **console.anthropic.com** → lấy API key
2. Vercel → Settings → Environment Variables (hoặc Netlify → Project configuration → Environment variables)
3. Thêm: `ANTHROPIC_API_KEY` = (API key của bạn). Biến cũ `VITE_ANTHROPIC_API_KEY` vẫn được chấp nhận.
4. Redeploy

## 🧑‍⚕️ Hồ sơ bệnh nhân từ ảnh
Trang chủ → **Hồ sơ bệnh nhân** → **Tải ảnh để tạo hồ sơ mới**:
- AI đọc ảnh và tự điền thông tin hành chính (họ tên, ngày sinh, giới tính, mã KCB, địa chỉ,
  điện thoại, đối tượng, số thẻ/hạn thẻ BHYT, chẩn đoán). Ô tự điền được tô xanh để kiểm tra lại.
- Phần điều trị do bác sĩ tự nhập: ngày khám, ngày tái khám (có nút hẹn nhanh 1 tuần / 2 tuần /
  1 tháng / 3 tháng), thuốc (tên, liều mỗi lần, cách dùng, số ngày), lời dặn, tiền sử, ghi chú.
- Danh sách xếp theo ngày tái khám gần nhất, có cảnh báo quá hẹn và ô tìm kiếm.
- Dữ liệu lưu trên chính thiết bị (localStorage).

### Bước 4 — Cài app trên điện thoại

**Android (Chrome):**
- Mở link trên Chrome
- Bấm menu (⋮) → "Thêm vào màn hình chính"
- App xuất hiện như icon thật ✅

**iPhone (Safari):**
- Mở link trên Safari
- Bấm nút chia sẻ (□↑) → "Thêm vào màn hình chính"
- App xuất hiện như icon thật ✅

---

## 📁 Cấu trúc project

```
hencare/
├── index.html          ← Trang chính
├── vite.config.js      ← Cấu hình PWA
├── package.json        ← Dependencies
├── vercel.json         ← Cấu hình deploy
├── public/
│   └── icons/          ← Icon app
└── src/
    ├── main.jsx        ← Entry point
    └── App.jsx         ← Toàn bộ app
```

## 🛠 Chạy local (để test)

```bash
npm install
npm run dev
```
Mở http://localhost:5173

## 📦 Build production

```bash
npm run build
```
