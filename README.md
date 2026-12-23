# Ommi-X

**Nền tảng quản lý và vận hành bán hàng đa kênh** — xây dựng với React, TypeScript và Node.js, hỗ trợ giao diện tiếng Việt và tiếng Anh.

> Dự án hiện có chế độ Demo chạy độc lập và backend Live dùng Node.js với SQLite ở local và PostgreSQL ở staging/production. Một số tích hợp kênh bán hàng và chức năng nâng cao vẫn đang được phát triển.

## Tính năng

- **Vận hành bán hàng:** tổng quan, khách hàng, hộp thư, chăm sóc, đơn hàng và vận chuyển.
- **Quản trị:** báo cáo, tài khoản nhân viên và phân quyền.
- **Kho & báo giá:** quản lý SKU, nhập/xuất/chuyển/kiểm kê và xuất báo giá PDF.
- **Phân tích thị trường:** Gemini tự tìm kiếm web và trả về bản phân tích tóm tắt.
- **Tích hợp:** cấu hình Gemini, Shopee, Lazada và TikTok Shop trong phần Cài đặt; kết nối Facebook Messenger trong Inbox.

Trước khi dùng dữ liệu thật, xem [hướng dẫn cài đặt](docs/SETUP_GUIDE.md) và tài liệu của tính năng liên quan trong `docs/`.

## Công nghệ

| Thành phần          | Công nghệ               |
| ------------------- | ----------------------- |
| Giao diện           | React, TypeScript, Vite |
| API                 | Node.js                 |
| Cơ sở dữ liệu local | SQLite                  |
| Kiểm thử            | Vitest, Testing Library |

## Yêu cầu

- Node.js **22.12 trở lên**
- npm

## Bắt đầu nhanh — Demo

```powershell
git clone <repository-url>
cd <project-folder>
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Trong `.env`, đặt:

```env
VITE_APP_MODE=demo
```

Chạy ứng dụng:

```powershell
npm run dev
```

Mở [http://127.0.0.1:5173](http://127.0.0.1:5173). Demo lưu dữ liệu trong trình duyệt; không dùng dữ liệu khách hàng thật.

## Chạy backend Live

Đặt `VITE_APP_MODE=live` trong `.env`, sau đó mở hai terminal:

```powershell
# Terminal 1 — API
npm run server:inventory
```

```powershell
# Terminal 2 — giao diện
npm run dev
```

Tạo tài khoản tại `/register` rồi đăng nhập bằng owner/admin. API mặc định chạy tại `http://127.0.0.1:3002`; Vite chuyển tiếp các yêu cầu `/api/v1` trong môi trường phát triển.

### Cấu hình AI và kết nối

Trong **Cài đặt**, nhập và kiểm tra API key Gemini hoặc thông tin kết nối sàn. Để lưu credentials mã hóa phía máy chủ, tạo `INTEGRATION_ENCRYPTION_KEY` một lần:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Giữ khóa này bí mật và ổn định để máy chủ giải mã được credentials đã lưu. Gemini có thể dùng biến môi trường phía máy chủ. Các bản ghi và lịch sử Telegram cũ được giữ nguyên trong cơ sở dữ liệu nhưng không còn trình kết nối trong ứng dụng.

TikTok Shop hỗ trợ OAuth seller thật, lưu nhiều shop theo tenant, làm mới token và đồng bộ hội thoại/sản phẩm/đơn hàng qua backend. Cần cấu hình `TIKTOK_SHOP_APP_KEY`, `TIKTOK_SHOP_APP_SECRET`, `TIKTOK_SHOP_SERVICE_ID`, `TIKTOK_SHOP_REDIRECT_URI` cùng `INTEGRATION_ENCRYPTION_KEY` ở API server; callback HTTPS phải được đăng ký chính xác trong TikTok Shop Partner Center. OAuth token được mã hóa AES-256-GCM ở backend, không trả về trình duyệt. Shopee và Lazada hiện hỗ trợ nhập credentials, kiểm tra API seller chỉ đọc, lưu và ngắt kết nối.

## Triển khai

Vercel được cấu hình sẵn để triển khai **giao diện Demo**: `vercel.json` chạy `npm run build:vercel` (typecheck và build với mode Demo), xuất bản thư mục `dist` và hỗ trợ các đường dẫn SPA. Không cần thêm biến môi trường để chạy Demo.

Chế độ Live cần API được triển khai riêng trên máy chủ có lưu trữ dữ liệu bền vững. Cấu hình DATABASE_URL cho PostgreSQL trước khi dùng Docker. Nếu đang dùng SQLite, đọc [hướng dẫn chuyển dữ liệu](docs/11-postgres-rollout.md) trước khi khởi động API. Backend không tự chuyển dữ liệu từ volume cũ.

```bash
docker compose up -d --build
```

Không triển khai API này như serverless function tạm thời trên Vercel. Nếu cấu hình giao diện Live, đặt các URL API production phù hợp trong Environment Variables của Vercel và bảo đảm chúng dùng HTTPS.

## Lệnh thường dùng

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

## Bảo mật và giới hạn

- Không commit `.env`, API keys, access tokens hoặc dữ liệu khách hàng.
- Không đưa secrets vào biến `VITE_*`; các biến này được đóng gói vào trình duyệt.
- Hộp thư không tự đồng bộ theo chu kỳ; đồng bộ khi người dùng chủ động thao tác.
- Demo và một số kênh/tính năng còn mô phỏng hoặc chưa hoàn thiện; xem tài liệu từng chức năng trong thư mục `docs/`.

## Tài liệu

- [Hướng dẫn cài đặt (SETUP_GUIDE)](docs/SETUP_GUIDE.md)
- [01. Xác thực, Tài khoản & Phân quyền](docs/01-auth-and-rbac.md)
- [02. Hộp thư Đa kênh & Trợ lý AI](docs/02-inbox-and-ai-assistant.md)
- [03. Quản lý Khách hàng & Chăm sóc (CRM & Care)](docs/03-crm-and-customer-care.md)
- [04. Đơn hàng, Bán hàng & Báo giá PDF](docs/04-orders-and-quotation.md)
- [05. Quản lý Kho vận & Nhập danh mục (WMS)](docs/05-inventory-and-wms.md)
- [06. Vận chuyển & Vận đơn (Logistics)](docs/06-logistics-and-shipping.md)
- [07. Kế toán Sổ cái, Dashboard & Báo cáo](docs/07-accounting-and-reports.md)
- [08. Phân cấp Đội nhóm, Giao việc & Kế hoạch Nhân sự](docs/08-team-jobs-and-employee-plans.md)
- [09. Tích hợp Kênh bán & Mã hóa Credentials](docs/09-integrations-and-channels.md)
- [10. Nghiên cứu Thị trường AI](docs/10-market-intelligence.md)
