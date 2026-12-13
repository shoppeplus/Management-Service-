# 04. Đơn Hàng, Bán Hàng & Báo Giá PDF (Orders, Sales & Quotation)

## 1. Tổng quan chức năng

Quản lý toàn bộ luồng bán hàng từ khâu **tạo báo giá PDF phía trình duyệt** (`fflate`), **lên đơn bán hàng**, **giữ kho (reservation)**, **xuất kho phân bổ (fulfillment)**, theo dõi thanh toán cho đến **trả hàng một phần hoặc toàn phần**. Đảm bảo tính toàn vẹn giá bán (lấy giá từ bảng giá kho của tenant, từ chối giá bị sửa từ client) và không âm tồn kho.

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (Orders & Quotation)"]
    UI1["OrdersPage.tsx + BusinessOrderCreateForm.tsx"]
    UI2["SalesOrderPanel.tsx (Gắn với tồn kho thực)"]
    UI3["QuotationBuilder.tsx + quotationPdf.ts (Xuất PDF fflate)"]
    SVC1["operations/service.ts"]
    SVC2["inventory/service.ts & services/quotationCatalog.ts"]
    UI1 --> SVC1
    UI2 --> SVC2
    UI3 --> SVC2
  end

  subgraph ROUTES["Backend Routes"]
    R1["server/modules/business/business.routes.mjs (/api/v1/operations/orders/...)"]
    R2["server/modules/quotation-catalog/quotation-catalog.routes.mjs (/api/v1/inventory/quotation-catalog)"]
    R3["server/http.mjs (/api/v1/inventory/commands)"]
  end

  subgraph BE["Backend Services (Atomic Transaction)"]
    BIZ["server/modules/business/service.mjs (Operations Orders)"]
    QCAT["server/modules/quotation-catalog/service.mjs (Read-only Catalog & Stock)"]
    INV["server/modules/inventory/service.mjs (BEGIN IMMEDIATE + Idempotency)"]
    SALES["server/modules/sales/service.mjs (Reserve → Allocate → Fulfill → Return)"]
    INV --> SALES
  end

  subgraph DB["SQLite WAL (INTEGER VND)"]
    T1[("sales_orders & sales_order_lines")]
    T2[("reservations & reservation_allocations")]
    T3[("inventory_skus, balances & ledger")]
    T4[("operations_orders & audit_events")]
  end

  SVC1 --> R1
  SVC2 --> R2
  SVC2 --> R3
  R1 --> BIZ
  R2 --> QCAT
  R3 --> INV
  BIZ --> T4
  QCAT --> T3
  SALES --> T1
  SALES --> T2
  SALES --> T3
```

## 3. Thành phần tham gia

| Tầng                  | File chính                                                                                                                | Trách nhiệm                                                                 |
| :-------------------- | :------------------------------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------- |
| **Frontend UI**       | `src/modules/orders/OrdersPage.tsx`, `src/components/SalesOrderPanel.tsx`, `src/components/QuotationBuilder.tsx`          | Tạo/xử lý đơn hàng, theo dõi thanh toán, dựng và tải báo giá PDF tiếng Việt |
| **Frontend Services** | `src/modules/operations/service.ts`, `src/services/quotationCatalog.ts`, `src/services/quotationPdf.ts`                   | Gọi API đơn hàng, nạp danh mục báo giá theo kho, sinh file PDF client-side  |
| **Backend Routes**    | `business.routes.mjs`, `quotation-catalog.routes.mjs`, `http.mjs`                                                         | Điều phối đơn vận hành, danh mục báo giá chỉ đọc và lệnh bán hàng kho       |
| **Backend Services**  | `server/modules/sales/service.mjs`, `server/modules/quotation-catalog/service.mjs`, `server/modules/business/service.mjs` | Xử lý FSM đơn bán, giữ kho nguyên tử, đối soát hoàn hàng và bảo vệ giá vốn  |

## 4. Hợp đồng API chính

| Method | Endpoint                                              | Mô tả                                                                                                            |
| :----- | :---------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/inventory/quotation-catalog?warehouseId=...` | Lấy danh sách SKU đang hoạt động, tồn khả dụng (trừ giữ chỗ/tạm giữ QC) & giá bán cho báo giá (không lộ giá vốn) |
| `POST` | `/api/v1/operations/orders`                           | Tạo đơn vận hành mới                                                                                             |
| `POST` | `/api/v1/operations/orders/:id/status`                | Chuyển trạng thái đơn theo Order FSM (`draft → confirmed → packing → shipped → delivered`)                       |
| `POST` | `/api/v1/operations/orders/:id/payment`               | Cập nhật trạng thái thanh toán (`unpaid`, `paid`, `refunded`)                                                    |
| `POST` | `/api/v1/inventory/commands`                          | Thực thi lệnh bán hàng kho có `Idempotency-Key` (`salesOrder.create`, `confirm`, `fulfill`, `cancel`, `return`)  |

## 5. Quy tắc nghiệp vụ & toàn vẹn cốt lõi

- **Tiền tệ an toàn:** 100% đơn giá, chiết khấu, phí ship và tổng tiền lưu dạng số nguyên `INTEGER` (VNĐ), chống tràn `Number.MAX_SAFE_INTEGER`.
- **Nguyên tử hóa giữ kho:** Xác nhận đơn nhiều dòng bọc trong `BEGIN IMMEDIATE`; nếu 1 dòng thiếu tồn kho, toàn bộ giữ chỗ trước đó được rollback sạch.
- **Bảo mật báo giá:** `quotation-catalog` chỉ trả metadata trình bày đã duyệt, tuyệt đối không trả giá vốn hoặc metadata nội bộ.
- **Snapshot bảo hành theo dòng hàng:** đơn lưu số tháng khách được cam kết tại thời điểm bán (có thể điều chỉnh trên từng dòng), không đổi khi cấu hình SKU được sửa về sau. Hạn khách bắt đầu từ ngày giao thực tế có chứng từ và không sớm hơn hạn NCC của hàng thực giao. Nếu một dòng lấy hàng từ nhiều lô, áp dụng hạn NCC muộn nhất cho toàn dòng (`one_line_max`).
- **Thiếu căn cứ giao hàng:** nếu chưa ghi nhận ngày giao thực tế, dòng đơn ở trạng thái `reconciliation_required`; không dùng ngày nhập hay ngày ước tính để kết luận thời hạn bảo hành khách. Khi tiếp nhận claim, thiết bị serial phải khớp dòng bán đã xuất; hàng không serial truy theo dòng đơn và số lượng.
