# 02. Hộp Thư Đa Kênh & Trợ Lý AI (Omnichannel Inbox & AI Assistant)

## 1. Tổng quan chức năng

Tập trung toàn bộ hội thoại khách hàng từ các kênh bán (**Telegram**, **TikTok Shop Customer Service**, **Facebook Messenger**) về một màn hình Inbox duy nhất. Tích hợp **Trợ lý AI (Copilot & Auto-Reply)** sử dụng Gemini API để gợi ý câu trả lời hoặc phản hồi tự động dựa trên dữ liệu tồn kho/sản phẩm thực tế trong phạm vi danh mục được phép, có cơ chế debounce, tạm dừng khi nhân viên nhắn tay và chuyển cấp (escalation) lên Leader.

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (src/modules/inbox)"]
    UI["InboxPage.tsx + ConversationWorkspace.tsx"]
    SVC1["src/services/inboxService.ts"]
    SVC2["src/modules/inbox/service.ts (AI Assistant & Polling backoff)"]
    UI --> SVC1
    UI --> SVC2
  end

  subgraph ROUTES["Auto-Loaded Backend Routes"]
    R1["server/modules/business/business.routes.mjs (/api/v1/inbox, /conversations/..., /channels/...)"]
    R2["server/modules/inbox-assistant/inbox-assistant.routes.mjs (/api/v1/inbox-assistant/...)"]
  end

  subgraph BE["Backend Services"]
    BIZ["server/modules/business/service.mjs (Inbox, Messages, Channel Sync)"]
    AI["server/modules/inbox-assistant/service.mjs (Copilot, Debounce, Escalation)"]
    GEM["server/modules/inbox-assistant/gemini.mjs (Header x-goog-api-key)"]
    CS["integrations/tiktokshop-customer-service.mjs & facebook-messenger/inbox.mjs"]
    AI --> GEM
    AI --> BIZ
    BIZ --> CS
  end

  subgraph EXT["External APIs & Database"]
    API_EXT["Gemini API / Telegram Bot API / TikTok Shop CS / Facebook Graph"]
    DB[("SQLite: conversations, messages, ai_inbox_settings, ai_inbox_jobs, ai_inbox_events")]
  end

  SVC1 --> R1
  SVC2 --> R2
  R1 --> BIZ
  R2 --> AI
  GEM --> API_EXT
  CS --> API_EXT
  BIZ --> DB
  AI --> DB
```

## 3. Thành phần tham gia

| Tầng                 | File chính                                                                                                 | Trách nhiệm                                                                                        |
| :------------------- | :--------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------- |
| **Frontend UI**      | `src/modules/inbox/ui/InboxPage.tsx`, `src/components/ConversationWorkspace.tsx`                           | Danh sách hội thoại, khung chat, bảng gợi ý AI Copilot, trạng thái escalation                      |
| **Frontend Service** | `src/services/inboxService.ts`, `src/modules/inbox/service.ts`                                             | Tải snapshot inbox, gửi tin nhắn, bật/tắt AI, poll `processDueJobs` có `document.hidden` + backoff |
| **Backend Routes**   | `server/modules/business/business.routes.mjs`, `server/modules/inbox-assistant/inbox-assistant.routes.mjs` | Điều phối REST API hộp thư và AI assistant (cached service theo `WeakMap(db)`)                     |
| **Backend Services** | `server/modules/business/service.mjs`, `server/modules/inbox-assistant/service.mjs`, `gemini.mjs`          | Đồng bộ tin nhắn đa kênh, kiểm chứng SKU/tồn kho trước khi AI trả lời, quản lý hàng đợi debounce   |

## 4. Hợp đồng API chính

| Method    | Endpoint                                            | Mô tả                                                                            |
| :-------- | :-------------------------------------------------- | :------------------------------------------------------------------------------- |
| `GET`     | `/api/v1/inbox`                                     | Tải toàn bộ hội thoại, tin nhắn, khách hàng theo phạm vi shop/danh mục của actor |
| `PATCH`   | `/api/v1/conversations/:id`                         | Cập nhật trạng thái, người phụ trách, chế độ handover                            |
| `POST`    | `/api/v1/conversations/:id/messages`                | Gửi tin nhắn tới khách hàng (tự động tạm dừng AI queued reply)                   |
| `POST`    | `/api/v1/integrations/channels/:channel/sync`       | Kéo tin nhắn mới từ kênh đã kết nối (Telegram / TikTok Shop)                     |
| `GET/PUT` | `/api/v1/inbox-assistant/settings`                  | Cấu hình chế độ AI (`off` / `copilot` / `auto_reply`) và knowledge base          |
| `POST`    | `/api/v1/inbox-assistant/conversations/:id/suggest` | Sinh câu trả lời gợi ý từ Gemini dựa trên catalog được cấp quyền                 |
| `POST`    | `/api/v1/inbox-assistant/jobs/process`              | Xử lý các job phản hồi tự động đến hạn và escalation                             |
| `GET`     | `/api/v1/inbox-assistant/escalations`               | Danh sách hội thoại cần Leader/Member xử lý                                      |

## 5. Quy tắc nghiệp vụ & toàn vẹn cốt lõi

- **Chống AI bịa đặt sản phẩm:** Mọi mã sản phẩm hoặc khẳng định còn hàng từ Gemini đều bị kiểm tra lại với danh mục tồn kho thuộc phạm vi danh mục/shop của actor trước khi xuất ra.
- **Ưu tiên con người:** Khi nhân viên gửi tin nhắn thủ công hoặc bật handover, hàng đợi trả lời tự động của hội thoại đó lập tức bị tạm dừng.
- **Bảo mật API Key:** Khóa Gemini được đọc từ kho mã hóa AES-256-GCM ở backend và gửi qua header `x-goog-api-key` (không gắn lên URL).
