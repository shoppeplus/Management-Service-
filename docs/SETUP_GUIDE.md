# Hướng Dẫn Cài Đặt & Chạy Dự Án (SmartSales Suite)

Tài liệu này hướng dẫn từng bước để clone, cấu hình và chạy dự án **SmartSales Suite** trên máy local (hỗ trợ Windows PowerShell và macOS/Linux).

---

## 1. Yêu cầu môi trường

- **Git**
- **Node.js >= 22.12.0** (bắt buộc — dự án sử dụng `node:sqlite` tích hợp sẵn và `--env-file-if-exists`)
- **npm** (đi kèm Node.js)

Kiểm tra phiên bản:

```bash
node -v
npm -v
```

> **Lưu ý trên Windows PowerShell:** Nếu gặp lỗi `running scripts is disabled on this system` khi chạy `npm`, hãy dùng `npm.cmd` thay cho `npm`, hoặc cấp quyền chạy script một lần cho user hiện tại:
>
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
> ```

---

## 2. Clone mã nguồn & cài đặt dependencies

```bash
git clone https://github.com/shoppeplus/Management-Service-.git
cd Management-Service-
npm ci
```

---

## 3. Cấu hình biến môi trường (`.env`)

Tạo file `.env` từ file mẫu `.env.example`:

- **Windows (PowerShell):**
  ```powershell
  if (-not (Test-Path .env)) { Copy-Item .env.example .env }
  ```
- **macOS / Linux:**
  ```bash
  cp -n .env.example .env
  ```

Mở file `.env` và chọn chế độ chạy:

### Chế độ Live (Fullstack: Frontend + Backend API + SQLite)

```env
VITE_APP_MODE=live
```

- **Khóa mã hóa credentials tích hợp (bắt buộc nếu muốn lưu API key trong phần Cài đặt):**
  Sinh một khóa 32-byte ngẫu nhiên và dán vào `INTEGRATION_ENCRYPTION_KEY`:

  ```bash
  node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
  ```

  > Giữ nguyên khóa này sau khi đã lưu credentials; nếu thay đổi, server sẽ không giải mã được dữ liệu tích hợp cũ.

- **Cổng Backend mặc định:** Giữ `INVENTORY_PORT` mặc định là `3002` (không bỏ comment dòng `INVENTORY_PORT=3001` trong `.env.example`) để khớp với proxy `/api/v1 -> http://127.0.0.1:3002` trong `vite.config.ts`.

### Chế độ Demo (Chỉ Frontend, lưu dữ liệu trong trình duyệt)

```env
VITE_APP_MODE=demo
```

> **Bảo mật:** Không commit file `.env`, không chia sẻ API key/token thật và không đặt secret vào các biến có tiền tố `VITE_`.

---

## 4. Khởi chạy dự án

### Cách A: Chế độ Live (Khuyên dùng)

Mở **2 cửa sổ terminal** riêng biệt tại thư mục dự án:

**Terminal 1 — Khởi chạy Backend API (SQLite tại `var/inventory.sqlite`):**

```bash
npm run server:inventory
```

Khởi động thành công khi thấy:

```text
Inventory API: http://127.0.0.1:3002/api/v1
```

**Terminal 2 — Khởi chạy Frontend (Vite):**

```bash
npm run dev
```

Khởi động thành công khi thấy:

```text
Local:   http://127.0.0.1:5173/
```

### Cách B: Chế độ Demo (Chỉ Frontend)

Chỉ cần chạy 1 terminal:

```bash
npm run dev
```

Sau đó truy cập trình duyệt tại: **http://127.0.0.1:5173/**

---

## 5. Tạo tài khoản hoặc seed dữ liệu mẫu (Chế độ Live)

Khi chạy Live, đăng ký tài khoản doanh nghiệp tại trang **/register**.

Bộ tài khoản F0 / F1 / F2 chỉ dùng để kiểm thử. Trong môi trường tạm, đặt **NODE_ENV=test** và cấp **SEED_TEST_PASSWORD** riêng dài 16–128 ký tự qua biến môi trường. Không đặt DATABASE_URL hoặc INVENTORY_DB_PATH khi tạo dữ liệu.

```bash
node --experimental-sqlite server/seed-team-test.mjs
```

Mỗi lần chạy tạo kho dữ liệu mới trong thư mục tạm. Để kiểm thử, trỏ INVENTORY_DB_PATH của tiến trình API local riêng tới đường dẫn vừa in. Dừng tiến trình và dọn thư mục tạm sau khi dùng. Đổi mật khẩu tài khoản thử cũ nếu còn sử dụng.

| Cấp | Vai trò          | Email                         |
| :-- | :--------------- | :---------------------------- |
| F0  | Owner            | `f0.admin@smartsales.local`   |
| F1  | Manager (Leader) | `f1.leader1@smartsales.local` |
| F1  | Manager (Leader) | `f1.leader2@smartsales.local` |
| F2  | Staff (Member)   | `f2.member1@smartsales.local` |
| F2  | Staff (Member)   | `f2.member2@smartsales.local` |

---

## 6. Các lệnh kiểm thử & phát triển

| Mục đích                      | Lệnh                     |
| :---------------------------- | :----------------------- |
| Kiểm tra TypeScript           | `npm run typecheck`      |
| Kiểm tra Lint (ESLint)        | `npm run lint`           |
| Kiểm tra định dạng (Prettier) | `npm run format:check`   |
| Tự động format code           | `npm run format`         |
| Chạy toàn bộ test (Vitest)    | `npm test`               |
| Chạy test module kho & server | `npm run test:inventory` |
| Build bản production          | `npm run build`          |

---

## 7. Xử lý sự cố thường gặp

- **Lỗi `EADDRINUSE` (cổng `3002` hoặc `5173` đang bận):** Tắt tiến trình/terminal đang chạy server cũ rồi khởi động lại.
- **Frontend ở Live Mode báo lỗi kết nối API:**
  - Kiểm tra Terminal 1 đã chạy `npm run server:inventory` ở cổng `3002` chưa.
  - Kiểm tra `.env` đã đặt `VITE_APP_MODE=live` chưa. Sau khi chỉnh sửa `.env`, cần khởi động lại cả Frontend và Backend.
- **Lỗi `ExperimentalWarning: SQLite is an experimental feature`:** Đây chỉ là cảnh báo bình thường của Node.js 22 khi bật `--experimental-sqlite`, không ảnh hưởng tới hoạt động của dự án.
- **Reset cơ sở dữ liệu local:** Dừng Backend, xóa các file trong thư mục `var/` (`var/inventory.sqlite*`), sau đó chạy lại `npm run server:inventory` — hệ thống sẽ tự tạo lại database và chạy toàn bộ migration.
