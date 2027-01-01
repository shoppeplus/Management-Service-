# 09. Tích Hợp Kênh Bán & Mã Hóa Credentials (Integrations & Channels)

## 1. Tổng quan chức năng

Quản lý kết nối bảo mật với các nền tảng bên ngoài (**TikTok Shop**, **Shopee**, **Lazada**, **Gemini AI**, và nền tảng **Facebook Messenger**):

- Mã hóa 100% API Key / OAuth Token phía máy chủ bằng **AES-256-GCM** kèm AAD theo `tenantId:provider`.
- Hỗ trợ luồng **TikTok Shop OAuth đa shop**, đồng bộ danh mục sản phẩm, ánh xạ SKU sàn ↔ SKU nội bộ, đồng bộ đơn hàng về kho, gắn danh mục và phân công nhân sự phụ trách từng shop.

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (Settings & Channel Connections)"]
    UI1["src/components/IntegrationSettingsPanel.tsx"]
    UI2["TikTokShopProductManager.tsx, TikTokShopSyncManager.tsx & TikTokShopAssignmentManager.tsx"]
    SVC["src/modules/settings/service.ts"]
    UI1 --> SVC
    UI2 --> SVC
  end

  subgraph ROUTES["HTTP Router & Integration Routes"]
    R1["server/http.mjs (TikTok callbacks + state-authenticated Facebook callback)"]
    R2["server/modules/integrations/integrations.routes.mjs (/tiktokshop/accounts/...)"]
    WH["server/facebook-webhook.mjs (HMAC-SHA256 x-hub-signature-256)"]
  end

  subgraph BE["Backend Integration Services"]
    INT["server/modules/integrations/service.mjs (AES-256-GCM + OAuth State + Multi-Shop)"]
    ORD["server/modules/integrations/order-import.mjs (Draft Order Sync)"]
    FB["server/modules/facebook-messenger/service.mjs (AMBIGUOUS_WEBHOOK_TENANT Guard)"]
    INT --> ORD
  end

  subgraph EXT["External Platforms & SQLite WAL"]
    PLAT["TikTok Shop API / Shopee / Lazada / Gemini / Facebook Graph"]
    DB[("SQLite: integration_credentials, oauth_states, tiktokshop_shop_registry, tiktokshop_catalog_skus, tiktokshop_order_imports, facebook_pages")]
  end

  SVC --> R1
  SVC --> R2
  R1 --> INT
  R2 --> INT
  WH --> FB
  INT --> PLAT
  FB --> PLAT
  INT --> DB
  ORD --> DB
  FB --> DB
```

## 3. Thành phần tham gia

| Tầng            | File chính                                                                                                                     | Trách nhiệm                                                                                      |
| :-------------- | :----------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| **Frontend UI** | `src/components/IntegrationSettingsPanel.tsx`, `TikTokShop*Manager.tsx`, `ChannelConnections.tsx`, `navigation/ChannelBar.tsx` | Kết nối Facebook Messenger, lọc các kênh live đã hỗ trợ, cấu hình TikTok Shop và đồng bộ dữ liệu |

Các bản ghi và dữ liệu hội thoại Telegram được lưu từ phiên bản trước vẫn được giữ nguyên; ứng dụng hiện không còn hỗ trợ kết nối, đồng bộ hoặc gửi tin qua Telegram.
| **Frontend Service** | `src/modules/settings/service.ts` | Gọi REST API cấu hình tích hợp và quản lý shop |
| **Backend Routes** | `server/http.mjs`, `server/modules/integrations/integrations.routes.mjs`, `server/modules/facebook-messenger/facebook-messenger.routes.mjs` | OAuth callback TikTok/Facebook an toàn, giới hạn `postMessage` origin và route TikTok Shop/Facebook |
| **Backend Services** | `server/modules/integrations/{service,repository,order-import,schema}.mjs`, `server/modules/facebook-messenger/*` | Mã hóa AES-256-GCM, kiểm tra kết nối, đồng bộ sản phẩm/đơn/tin nhắn và xác thực webhook |

## 4. Hợp đồng API chính

| Method            | Endpoint                                                                                        | Mô tả                                                                                         |
| :---------------- | :---------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| `GET`             | `/api/v1/integrations/settings`                                                                 | Trạng thái kết nối các nhà cung cấp (không bao giờ trả raw secret về client)                  |
| `PUT/POST/DELETE` | `/api/v1/integrations/settings/:provider` (`/test`)                                             | Kiểm tra, mã hóa lưu và ngắt kết nối credentials                                              |
| `POST`            | `/api/v1/integrations/settings/tiktokshop/authorize`                                            | Tạo OAuth state dùng 1 lần (TTL 10 phút) và trả URL ủy quyền                                  |
| `GET`             | `/api/v1/integrations/settings/tiktokshop/callback`                                             | Nhận `code` & `state`, đổi token, lưu mã hóa theo đúng tenant và đóng popup                   |
| `POST`            | `/api/v1/integrations/settings/facebook/authorize`                                              | Owner/admin tạo OAuth state dùng một lần, gắn với user và tenant                              |
| `GET`             | `/api/v1/integrations/settings/facebook/callback`                                               | Callback public cho redirect cross-site; xác thực state, user đang active và role owner/admin |
| `GET`             | `/api/v1/integrations/settings/facebook/pages`                                                  | Owner/admin xem danh sách Facebook Page đã kết nối                                            |
| `POST`            | `/api/v1/integrations/settings/facebook/pages/:pageId/sync`                                     | Owner/admin đồng bộ lịch sử Messenger của Page                                                |
| `POST`            | `/api/v1/integrations/settings/facebook/conversations/:conversationId/messages`                 | Gửi tin nhắn văn bản Messenger; chỉ ghi vào Inbox sau khi Facebook xác nhận                   |
| `DELETE`          | `/api/v1/integrations/settings/facebook/pages/:pageId`                                          | Owner/admin ngắt kết nối Page và webhook                                                      |
| `GET/DELETE`      | `/api/v1/integrations/settings/tiktokshop/accounts`                                             | Quản lý danh sách shop đã kết nối                                                             |
| `POST/GET/PUT`    | `/api/v1/integrations/settings/tiktokshop/accounts/:shopId/catalog/*`                           | Đồng bộ sản phẩm sàn và ánh xạ SKU sàn ↔ SKU kho nội bộ                                       |
| `POST`            | `/api/v1/integrations/settings/tiktokshop/accounts/:shopId/orders/sync`                         | Đồng bộ đơn hàng TikTok Shop về kho được chọn (idempotent)                                    |
| `PUT/POST/DELETE` | `/api/v1/integrations/settings/tiktokshop/accounts/:shopId/(products\|categories\|assignments)` | Gán sản phẩm, danh mục và nhân sự phụ trách từng shop                                         |

## 5. Facebook Messenger: nhận tin, SSE Realtime và đồng bộ Dev/Prod

- Chạy webhook riêng bằng `npm run server:facebook-webhook` (`server/facebook-webhook.mjs`, cổng `3003`, path `/webhooks/facebook` và `/health`). Tiến trình API (`3002`) và webhook (`3003`) phải dùng chung một cơ sở dữ liệu (`var/inventory.sqlite` ở local, `DATABASE_URL` PostgreSQL ở staging/production).
- **SSE Realtime (`GET /api/v1/realtime/events`):**
  - Giao diện Inbox ở Live Mode mở kết nối SSE (EventSource, dùng chung cookie phiên `inventory_session`) thay vì poll liên tục mỗi 3 giây.
  - Trên **PostgreSQL (Production)**, `server/facebook-webhook.mjs` phát `pg_notify('smartsales_realtime', ...)` sau khi ghi tin nhắn mới; tiến trình API lắng nghe `LISTEN smartsales_realtime` và đẩy sự kiện `inbox.updated` tới trình duyệt cùng tenant.
  - Trên **SQLite (Local Dev)**, hub theo dõi thay đổi file WAL qua `fs.watch` (debounce 120ms) và đẩy `inbox.updated` ngay khi `server/facebook-webhook.mjs` ghi tin mới.
  - Trình duyệt tự reconnect theo exponential backoff (`1s -> 30s`) khi mất kết nối, tự đồng bộ lại cursor khi nhận `ready` hoặc khi quay lại tab, và cập nhật đồng thời chuông thông báo (`ommi:inbox-updated`).
- **Webhook Relay cho Local Dev (`FACEBOOK_WEBHOOK_RELAY_URLS`):**
  - Vì 1 Meta App chỉ có duy nhất 1 Webhook URL (đặt tại `https://app.ommi-x.com/webhooks/facebook`), máy chủ production có thể tùy chọn cấu hình `FACEBOOK_WEBHOOK_RELAY_URLS=https://<dev-tunnel>/webhooks/facebook` để chuyển tiếp bản sao bất đồng bộ (không chặn `200 EVENT_RECEIVED` của Meta, giữ nguyên `rawBody` và chữ ký `X-Hub-Signature-256`, có header chống lặp `X-SmartSales-Webhook-Relay: 1`) về môi trường local dev độc lập.
- **Cấu hình Reverse Proxy mẫu (Nginx cho `app.ommi-x.com`):**
  - `/api/v1/realtime/events` → `http://127.0.0.1:3002` với `proxy_buffering off; proxy_cache off; proxy_read_timeout 3600s; proxy_http_version 1.1; proxy_set_header Connection "";`
  - `/api/v1/` → `http://127.0.0.1:3002`
  - `/webhooks/facebook` → `http://127.0.0.1:3003`
- Webhook tra tên và ảnh đại diện hồ sơ Messenger bằng Page token khi khách chưa có tên thật/ảnh đã lưu. Nếu Graph API không trả về, tin nhắn vẫn được nhập với tên dự phòng `Facebook customer ...`.

## 6. Quy tắc bảo mật & toàn vẹn cốt lõi

- **Không lộ khóa:** Credentials mã hóa bằng `AES-256-GCM` với khóa 32-byte `INTEGRATION_ENCRYPTION_KEY`, nonce ngẫu nhiên 12-byte và AAD gắn `tenantId:provider`.
- **OAuth an toàn:** `state` băm SHA-256, dùng 1 lần và hết hạn sau 10 phút. Facebook chỉ bypass session authentication tại đúng `GET /callback`; state được tiêu thụ nguyên tử và đối chiếu user/tenant cùng role owner/admin đang active. Popup callback escape XSS và chỉ `postMessage` tới origin đã lưu từ lần authorize đã xác thực. Frontend chỉ chấp nhận callback từ đúng popup và callback origin do API trả về.
- **Bảo vệ TikTok credentials:** App Secret và access token không được lưu trong localStorage; cấu hình tích hợp được lưu mã hóa phía máy chủ. Luồng OAuth gọi `/api/v1/integrations/settings/:provider/authorize`, không dùng các route TikTok legacy đã bị gỡ.
- **Chống giao nhầm webhook xuyên tenant:** service từ chối tra cứu (`409 AMBIGUOUS_WEBHOOK_TENANT`) nếu một `page_id` xuất hiện ở nhiều tenant. Webhook ghi mã đối soát và trả 503 với entry mơ hồ chứa tin nhắn để bên gửi có thể thử lại. Entry mơ hồ chỉ có metadata vẫn nhận 202. Dừng liên kết Page mới nếu đã có chủ sở hữu khác. Giữ liên kết đúng, gỡ liên kết sai sau khi xác minh và đồng bộ lại từ Page để phục hồi tin nếu nhà cung cấp đã hết lượt gửi lại.
