# 05. Quản lý kho vận (Inventory WMS)

## 1. Tổng quan chức năng

Hệ thống kho sử dụng **sổ cái bất biến (Ledger-based WMS)**. Danh mục thương mại, giá bán và thuộc tính SKU được quản lý độc lập tại `/products`; `/inventory` dành cho tồn, chứng từ, mua hàng, hoàn hàng QC, kiểm kê, Serial và sổ cái. Cả hai màn hình dùng chung định danh SKU, nhưng không phụ thuộc trực tiếp vào component nội bộ của nhau.

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend"]
    CAT["src/modules/products — /products"]
    UI["src/modules/inventory — /inventory WMS"]
    SVC["src/modules/inventory/service.ts (Idempotency-Key Generator)"]
    UI --> SVC
  end

  subgraph HTTP["HTTP Entry (server/http.mjs)"]
    SNAP["GET /api/v1/inventory/snapshot (Phân trang ledgerLimit & beforeSequence)"]
    CMD["POST /api/v1/inventory/commands (Bắt buộc Idempotency-Key 8-128 ký tự)"]
  end

  subgraph BE["Backend WMS Core"]
    INV["server/modules/inventory/service.mjs (Command Dispatcher + BEGIN IMMEDIATE)"]
    IMP["server/modules/catalog-import/service.mjs (Zod Schema Validate)"]
    RBAC["server/access-control.mjs (Kiểm tra quyền từng action)"]
    INV --> IMP
    INV --> RBAC
  end

  subgraph DB["SQLite WAL (Immutable Triggers)"]
    T1[("warehouses, locations & inventory_skus")]
    T2[("documents, purchase_orders & stock_restock_requests")]
    T3[("balances, reservations & expiry")]
    T4[("ledger & audit_events - BEFORE UPDATE/DELETE RAISE ABORT")]
    T5[("idempotency_keys")]
  end

  SVC -->|"Read Snapshot"| SNAP
  SVC -->|"Write Command + Idempotency-Key"| CMD
  SNAP --> INV
  CMD --> INV
  INV --> T1
  INV --> T2
  INV --> T3
  INV --> T4
  INV --> T5
```

## 3. Thành phần tham gia

| Tầng                 | File chính                                                                                | Trách nhiệm                                                                       |
| :------------------- | :---------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- |
| **Product UI**       | `src/modules/products/`                                                                   | Danh mục thương mại, giá bán, thuộc tính và cấu hình Combo                        |
| **Frontend WMS**     | `src/modules/inventory/InventoryPage.tsx`, `InventoryForms.tsx`, `PurchaseOrderForms.tsx` | Tồn, kho/vị trí, nhập xuất, fulfillment, kiểm định hàng hoàn, kiểm kê             |
| **Frontend Service** | `src/modules/inventory/service.ts`, `returnValuation.ts`                                  | Gửi snapshot/command kèm `Idempotency-Key`, kiểm tra giá vốn hoàn trả             |
| **Backend Router**   | `server/http.mjs`                                                                         | Kiểm tra filter hợp lệ (`ledgerLimit <= 1000`), kiểm tra header `Idempotency-Key` |
| **Backend Services** | `server/modules/inventory/`, `server/modules/sales/`, `server/modules/catalog-import/`    | Giao dịch kho/đơn bán trong `BEGIN IMMEDIATE`, ghi sổ cái và kiểm tra trùng lệnh  |

## 4. Quy trình vận hành WMS

1. **Danh mục và nhập Excel:** `/products` quản lý thông tin thương mại. File Excel được kiểm tra và gửi vào hàng đợi staging; người có quyền duyệt xem trước rồi mới xác nhận tạo SKU/chứng từ mở tồn.
2. **Tồn sàn TikTok Shop:** đồng bộ tồn/giá thật vào dữ liệu tích hợp; trang kho hiển thị cảnh báo lệch tồn và chính sách tồn đệm. Dựng kho ban đầu từ sàn đi qua lô staging/chứng từ, không sửa trực tiếp `balances`.
3. **Đơn Combo:** xác nhận đơn giữ tồn theo từng SKU thành phần của BOM; xuất đơn tạo phiếu issue cho SKU vật lý, còn dòng hiển thị trên đơn giữ nguyên Combo.
4. **Pre-order:** xác nhận đơn giữ phần tồn hiện có và ghi phần thiếu vào yêu cầu bổ sung tồn. Khi đủ hàng, thao tác fulfillment giữ thêm phần còn thiếu rồi mới ghi sổ phiếu xuất.
5. **Giữ hàng quá hạn:** reservation có `expires_at` theo `reservationExpiryHours`; lệnh `reservation.expireStale` giải phóng lượng chưa tiêu thụ trong cùng transaction và ghi audit.
6. **Hàng hoàn & QC:** mỗi dòng trả chọn `restock_good`, `damaged` hoặc `warranty_hold`. Hàng hỏng/bảo hành được chuyển khỏi khả dụng qua `quality.reclassify`, có ledger quality event riêng.
7. **Điều hướng `/inventory`:** Tổng quan & cảnh báo → Đóng gói đơn & hàng hoàn → Tồn kho & phiếu kho → Mua hàng & bổ sung tồn → Kiểm kê, Serial & sổ cái.

## 5. Hợp đồng API chính

| Method | Endpoint                     | Mô tả                                                                                                                               |
| :----- | :--------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/inventory/snapshot` | Trả trạng thái kho, SKU, chứng từ, tồn kho, PO, sổ cái có phân trang (`warehouseId`, `skuId`, `ledgerLimit`, `beforeSequence`)      |
| `POST` | `/api/v1/inventory/commands` | Thực thi mọi mutation kho (`sku.*`, `document.*`, `purchaseOrder.*`, `count.*`, `warranty.*`, `restockRequest.*`, `catalog.import`) |

## 6. Quy tắc nghiệp vụ & toàn vẹn cốt lõi

- **Sổ cái bất biến:** Bảng `ledger` và `audit_events` có SQLite trigger chặn hoàn toàn `UPDATE`/`DELETE`. Chứng từ đã ghi sổ (`POSTED`) không được sửa/xóa; sai sót phải lập chứng từ bù trừ.
- **Chống lặp lệnh (Idempotency):** Mọi mutation bắt buộc truyền `Idempotency-Key`; nếu gửi lại cùng key + cùng payload sẽ trả kết quả cũ, khác payload sẽ từ chối.
- **Chống Race-Condition:** Toàn bộ luồng kiểm tra tồn → trừ kho → ghi sổ cái chạy nguyên tử trong `BEGIN IMMEDIATE ... COMMIT`.
- **Bảo toàn tồn:** reservation chỉ chuyển lượng giữa khả dụng/đã giữ; mọi nhập, xuất, điều chỉnh và phân loại chất lượng được thực hiện qua chứng từ hoặc nghiệp vụ ledger tương ứng.
- **Hàng trả:** không tự động coi hàng hoàn là hàng tốt; chỉ `restock_good` trở lại khả dụng, còn `damaged` và `warranty_hold` bị khóa bán.
- **Tách hạn bảo hành:** `supplier_warranty_ends_at` của lô/serial là dữ liệu bảo hành NCC; snapshot `customer_warranty_months` trên dòng đơn là cam kết bán cho khách. Hạn khách chỉ được xác lập khi có ngày bàn giao thực tế; nếu chưa có căn cứ, trạng thái là `reconciliation_required`. Theo quyết định nghiệp vụ `one_line_max`, dòng bán lấy hàng từ nhiều lô áp dụng hạn NCC muộn nhất cho toàn dòng.
- **Tiếp nhận bảo hành:** thiết bị theo serial liên kết với `serial_issues`; hàng không serial liên kết với dòng đơn đã xuất và số lượng nhận. Hồ sơ cũ sau migration 043 ở trạng thái `pending_reconciliation`; ngày ước tính từ migration 041 không xác nhận quyền lợi khách hàng.
