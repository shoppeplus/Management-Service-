# 10. Nghiên Cứu Thị Trường AI (AI Market Intelligence)

## 1. Tổng quan chức năng

Cung cấp công cụ nghiên cứu thị trường theo yêu cầu dành riêng cho quản trị viên (**Owner / Admin**), sử dụng **Google Gemini với Web Grounding** để tổng hợp phân tích ngắn gọn, kèm danh sách nguồn trích dẫn thực tế (grounding sources), lưu lịch sử nghiên cứu cô lập theo `tenant_id` và hỗ trợ `Idempotency-Key` chống gọi trùng API tốn phí.

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (src/modules/market-intelligence)"]
    UI["MarketIntelligencePage.tsx (Form truy vấn & Lịch sử phân tích)"]
    SVC["src/modules/market-intelligence/service.ts"]
    UI --> SVC
  end

  subgraph ROUTES["Auto-Loaded Backend Route"]
    R1["server/modules/market-intelligence/market-intelligence.routes.mjs"]
  end

  subgraph BE["Backend Service & Repository"]
    MI["server/modules/market-intelligence/service.mjs (Admin-only + Zod + Idempotency)"]
    REPO["server/modules/market-intelligence/repository.mjs"]
    INT["server/modules/integrations/service.mjs (Đọc Gemini Key mã hóa)"]
    MI --> REPO
    MI --> INT
  end

  subgraph EXT["External AI & Database"]
    GEM["Google Gemini API (Web Grounding Search)"]
    DB[("SQLite: market_intelligence_runs - Scoped by tenant_id + idempotency_key")]
  end

  SVC -->|"GET /status & /runs"| R1
  SVC -->|"POST /research + Idempotency-Key"| R1
  R1 --> MI
  MI --> GEM
  REPO --> DB
```

## 3. Thành phần tham gia

| Tầng                       | File chính                                                           | Trách nhiệm                                                                              |
| :------------------------- | :------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- |
| **Frontend UI**            | `src/modules/market-intelligence/MarketIntelligencePage.tsx`         | Giao diện nhập chủ đề/sản phẩm nghiên cứu, hiển thị phân tích & nguồn trích dẫn          |
| **Frontend Service**       | `src/modules/market-intelligence/service.ts`                         | Gọi API trạng thái, lịch sử và khởi chạy phân tích kèm `Idempotency-Key`                 |
| **Backend Route**          | `server/modules/market-intelligence/market-intelligence.routes.mjs`  | Điều phối 3 endpoint `/api/v1/market-intelligence/*`                                     |
| **Backend Service & Repo** | `server/modules/market-intelligence/{service,repository,schema}.mjs` | Kiểm tra quyền admin, validate payload bằng Zod, gọi Gemini Web Grounding và lưu kết quả |

## 4. Hợp đồng API chính

| Method | Endpoint                               | Quyền         | Mô tả                                                     |
| :----- | :------------------------------------- | :------------ | :-------------------------------------------------------- |
| `GET`  | `/api/v1/market-intelligence/status`   | Admin / Owner | Kiểm tra trạng thái cấu hình Gemini provider & model      |
| `GET`  | `/api/v1/market-intelligence/runs`     | Admin / Owner | Lấy lịch sử các lượt nghiên cứu của tenant                |
| `POST` | `/api/v1/market-intelligence/research` | Admin / Owner | Chạy nghiên cứu thị trường mới (hỗ trợ `Idempotency-Key`) |

## 5. Quy tắc nghiệp vụ & toàn vẹn cốt lõi

- **Chống bịa nguồn:** Phản hồi từ Gemini thiếu grounding sources hoặc nội dung không đạt chuẩn phân tích ngắn gọn sẽ bị từ chối trước khi lưu.
- **Idempotency:** Gửi lại cùng `Idempotency-Key` với cùng payload sẽ tái sử dụng kết quả đã lưu mà không gọi lại Gemini; cùng key nhưng khác payload sẽ trả lỗi xung đột.
- **Cô lập quyền & dữ liệu:** Chỉ Owner/Admin được truy cập; 100% lịch sử lọc theo `tenant_id`.
