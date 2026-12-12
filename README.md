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
Để chatbot AI hoạt động:
1. Vào **console.anthropic.com** → lấy API key
2. Trong Vercel → Settings → Environment Variables
3. Thêm: `VITE_ANTHROPIC_API_KEY` = (API key của bạn)
4. Redeploy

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
