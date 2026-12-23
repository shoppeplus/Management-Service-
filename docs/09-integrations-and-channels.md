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

## 5. Facebook Messenger: nhận tin và cập nhật Inbox

- Chạy webhook riêng bằng `node --env-file-if-exists=.env --experimental-sqlite server/facebook-webhook.mjs`; mặc định lắng nghe cổng `3003`, path `/webhooks/facebook`. Tiến trình API và webhook phải cùng trỏ tới một SQLite database.
- Cấu hình Meta Webhooks bằng URL HTTPS công khai, verify token và app secret tương ứng; đăng ký `messages` và `messaging_postbacks`. Nếu API đang chạy cổng `3002`, cần reverse proxy/tunnel đưa path webhook tới đúng tiến trình cổng `3003`.
- Khi Inbox ở Live Mode và tab đang hiển thị, giao diện poll mỗi 3 giây bằng `knownCursor`; nếu cursor không đổi, backend trả `{ unchanged: true, cursor }` mà không tải lại snapshot hội thoại/tin nhắn. Poll tạm ngừng khi tab ẩn hoặc đang gửi mutation và tự giãn thời gian thử lại nếu API lỗi.
- Webhook tra tên hồ sơ Messenger bằng Page token khi khách chưa có tên thật đã lưu. Nếu Graph API không trả tên, tin nhắn vẫn được nhập với tên dự phòng `Facebook customer ...`.

## 6. Quy tắc bảo mật & toàn vẹn cốt lõi

- **Không lộ khóa:** Credentials mã hóa bằng `AES-256-GCM` với khóa 32-byte `INTEGRATION_ENCRYPTION_KEY`, nonce ngẫu nhiên 12-byte và AAD gắn `tenantId:provider`.
- **OAuth an toàn:** `state` băm SHA-256, dùng 1 lần và hết hạn sau 10 phút. Facebook chỉ bypass session authentication tại đúng `GET /callback`; state được tiêu thụ nguyên tử và đối chiếu user/tenant cùng role owner/admin đang active. Popup callback escape XSS và chỉ `postMessage` tới origin đã lưu từ lần authorize đã xác thực. Frontend chỉ chấp nhận callback từ đúng popup và callback origin do API trả về.
- **Bảo vệ TikTok credentials:** App Secret và access token không được lưu trong localStorage; cấu hình tích hợp được lưu mã hóa phía máy chủ. Luồng OAuth gọi `/api/v1/integrations/settings/:provider/authorize`, không dùng các route TikTok legacy đã bị gỡ.
- **Chống giao nhầm webhook xuyên tenant:** service từ chối tra cứu (`409 AMBIGUOUS_WEBHOOK_TENANT`) nếu một `page_id` xuất hiện ở nhiều tenant. Webhook ghi mã đối soát và trả 503 với entry mơ hồ chứa tin nhắn để bên gửi có thể thử lại. Entry mơ hồ chỉ có metadata vẫn nhận 202. Dừng liên kết Page mới nếu đã có chủ sở hữu khác. Giữ liên kết đúng, gỡ liên kết sai sau khi xác minh và đồng bộ lại từ Page để phục hồi tin nếu nhà cung cấp đã hết lượt gửi lại.
