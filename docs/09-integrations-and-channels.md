# 09. Tích Hợp Kênh Bán & Mã Hóa Credentials (Integrations & Channels)

## 1. Tổng quan chức năng

Quản lý kết nối bảo mật với các nền tảng bên ngoài (**TikTok Shop**, **Shopee**, **Lazada**, **Telegram**, **Gemini AI**, và nền tảng **Facebook Messenger**):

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
    R1["server/http.mjs (/api/v1/integrations/settings/... & Public OAuth /callback)"]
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
    PLAT["TikTok Shop API / Shopee / Lazada / Telegram / Gemini / Facebook Graph"]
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

| Tầng                 | File chính                                                                                                        | Trách nhiệm                                                                                                   |
| :------------------- | :---------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| **Frontend UI**      | `src/components/IntegrationSettingsPanel.tsx`, `TikTokShop*Manager.tsx`, `ChannelConnections.tsx`                 | Cấu hình credentials, mở popup OAuth TikTok Shop, map SKU, đồng bộ đơn và phân công shop                      |
| **Frontend Service** | `src/modules/settings/service.ts`                                                                                 | Gọi REST API cấu hình tích hợp và quản lý shop                                                                |
| **Backend Routes**   | `server/http.mjs`, `server/modules/integrations/integrations.routes.mjs`                                          | Xử lý OAuth callback an toàn (escape inline JSON, giới hạn `postMessage` origin) và toàn bộ route TikTok Shop |
| **Backend Services** | `server/modules/integrations/{service,repository,order-import,schema}.mjs`, `server/modules/facebook-messenger/*` | Mã hóa AES-256-GCM, kiểm tra kết nối, đồng bộ sản phẩm/đơn/tin nhắn và xác thực webhook                       |

## 4. Hợp đồng API chính

| Method            | Endpoint                                                                                        | Mô tả                                                                        |
| :---------------- | :---------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| `GET`             | `/api/v1/integrations/settings`                                                                 | Trạng thái kết nối các nhà cung cấp (không bao giờ trả raw secret về client) |
| `PUT/POST/DELETE` | `/api/v1/integrations/settings/:provider` (`/test`)                                             | Kiểm tra, mã hóa lưu và ngắt kết nối credentials                             |
| `POST`            | `/api/v1/integrations/settings/tiktokshop/authorize`                                            | Tạo OAuth state dùng 1 lần (TTL 10 phút) và trả URL ủy quyền                 |
| `GET`             | `/api/v1/integrations/settings/tiktokshop/callback`                                             | Nhận `code` & `state`, đổi token, lưu mã hóa theo đúng tenant và đóng popup  |
| `GET/DELETE`      | `/api/v1/integrations/settings/tiktokshop/accounts`                                             | Quản lý danh sách shop đã kết nối                                            |
| `POST/GET/PUT`    | `/api/v1/integrations/settings/tiktokshop/accounts/:shopId/catalog/*`                           | Đồng bộ sản phẩm sàn và ánh xạ SKU sàn ↔ SKU kho nội bộ                      |
| `POST`            | `/api/v1/integrations/settings/tiktokshop/accounts/:shopId/orders/sync`                         | Đồng bộ đơn hàng TikTok Shop về kho được chọn (idempotent)                   |
| `PUT/POST/DELETE` | `/api/v1/integrations/settings/tiktokshop/accounts/:shopId/(products\|categories\|assignments)` | Gán sản phẩm, danh mục và nhân sự phụ trách từng shop                        |

## 5. Quy tắc bảo mật & toàn vẹn cốt lõi

- **Không lộ khóa:** Credentials mã hóa bằng `AES-256-GCM` với khóa 32-byte `INTEGRATION_ENCRYPTION_KEY`, nonce ngẫu nhiên 12-byte và AAD gắn `tenantId:provider`.
- **OAuth an toàn:** `state` băm SHA-256, dùng 1 lần và hết hạn sau 10 phút; popup callback escape XSS và chỉ `postMessage` tới `allowedOrigins` hợp lệ.
- **Chống giao nhầm webhook xuyên tenant:** `facebook-messenger` từ chối (`409 AMBIGUOUS_WEBHOOK_TENANT`) nếu một `page_id` xuất hiện ở nhiều hơn 1 tenant.
