# 03. Quản Lý Khách Hàng & Chăm Sóc (CRM 360° & Customer Care)

## 1. Tổng quan chức năng

Quản lý hồ sơ khách hàng hợp nhất 360° (liên kết xuyên suốt với Hội thoại, Đơn hàng, Vận đơn và Ticket chăm sóc), phân loại vòng đời (`lead`, `active`, `inactive`), gắn thẻ (tags), ghi chú nội bộ và quy trình xử lý Ticket chăm sóc khách hàng kèm mức ưu tiên, SLA và bình luận nội bộ.

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (CRM & Care Slices)"]
    UI1["CustomersPage.tsx (Hồ sơ CRM 360)"]
    UI2["CarePage.tsx (Ticket & SLA)"]
    PROV["OperationsProvider.tsx (Memoized Context + ToastHost)"]
    SVC["operations/service.ts & inboxService.ts"]
    UI1 --> PROV
    UI2 --> PROV
    PROV --> SVC
  end

  subgraph ROUTES["Auto-Loaded Backend Routes"]
    R1["server/modules/business/business.routes.mjs"]
  end

  subgraph BE["Backend Business Service"]
    BIZ["server/modules/business/service.mjs (Customers, Profiles, Notes, Tickets, Comments)"]
    RBAC["server/access-control.mjs (customers.manage / crm.manage / care.manage)"]
    BIZ --> RBAC
  end

  subgraph DB["SQLite WAL"]
    T1[("customers & customer_profiles")]
    T2[("customer_notes")]
    T3[("tickets & ticket_comments")]
    T4[("audit_events")]
  end

  SVC -->|"GET /api/v1/operations"| R1
  SVC -->|"POST/PATCH /customers & /operations/customers/..."| R1
  SVC -->|"POST/PATCH /operations/tickets/..."| R1
  R1 --> BIZ
  BIZ --> T1
  BIZ --> T2
  BIZ --> T3
  BIZ --> T4
```

## 3. Thành phần tham gia

| Tầng                | File chính                                                                                                       | Trách nhiệm                                                                      |
| :------------------ | :--------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- |
| **Frontend UI**     | `src/modules/customers/CustomersPage.tsx`, `src/modules/care/CarePage.tsx`, `src/components/CustomerDetails.tsx` | Giao diện hồ sơ 360°, lọc/tìm khách, bảng ticket chăm sóc & timeline             |
| **Frontend State**  | `src/modules/operations/OperationsProvider.tsx`, `src/modules/operations/service.ts`                             | Đồng bộ snapshot dùng chung, tránh gọi trùng `inboxService.load()`, cô lập toast |
| **Backend Route**   | `server/modules/business/business.routes.mjs`                                                                    | Tiếp nhận và điều phối toàn bộ endpoint CRM & Ticket                             |
| **Backend Service** | `server/modules/business/service.mjs`                                                                            | Kiểm tra quyền, validate trạng thái chuyển đổi ticket, ghi nhận audit            |

## 4. Hợp đồng API chính

| Method  | Endpoint                                   | Mô tả                                                          |
| :------ | :----------------------------------------- | :------------------------------------------------------------- |
| `GET`   | `/api/v1/operations`                       | Tải snapshot vận hành (profiles, orders, shipments, tickets)   |
| `POST`  | `/api/v1/customers`                        | Tạo khách hàng mới trong tenant                                |
| `PATCH` | `/api/v1/customers/:id`                    | Cập nhật thông tin liên hệ cơ bản                              |
| `PATCH` | `/api/v1/operations/customers/:id/profile` | Cập nhật vòng đời CRM, người phụ trách, nguồn và tags          |
| `POST`  | `/api/v1/operations/customers/:id/notes`   | Thêm ghi chú chăm sóc gắn với khách hàng                       |
| `POST`  | `/api/v1/operations/tickets`               | Tạo ticket chăm sóc liên kết khách hàng / đơn hàng / hội thoại |
| `PATCH` | `/api/v1/operations/tickets/:id`           | Cập nhật trạng thái ticket, mức ưu tiên, người xử lý           |
| `POST`  | `/api/v1/operations/tickets/:id/comments`  | Thêm trao đổi xử lý trên ticket                                |

## 5. Quy tắc nghiệp vụ & toàn vẹn cốt lõi

- `Customer` là thực thể chuẩn duy nhất; `CustomerProfile` chỉ mở rộng thông tin CRM, không sao chép tên/SĐT/email.
- Ở Live Mode, mọi lỗi HTTP/mạng đều báo lỗi tường minh cho người dùng, không tự fallback sang dữ liệu Demo.
