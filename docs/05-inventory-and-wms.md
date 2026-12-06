# 05. Quản Lý Kho Vận & Nhập Danh Mục (Inventory WMS & Catalog Import)

## 1. Tổng quan chức năng

Hệ thống quản lý kho chuẩn **sổ cái bất biến (Ledger-based WMS)**: quản lý danh mục SKU, kho & vị trí (warehouse/location), nhập hàng loạt từ CSV/JSON (`catalog-import`), đơn mua hàng (Purchase Orders), phiếu nhập/xuất/chuyển kho, kiểm kê (stock counts), tạm giữ chất lượng (QC hold), bảo hành/đổi trả và yêu cầu bổ sung tồn kho (restock requests).

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (src/modules/inventory)"]
    UI["InventoryPage.tsx + Forms (ProductForm, DocumentForm, PurchaseOrderForms, ProductImportForm)"]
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
    T3[("balances & reservations")]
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

| Tầng                 | File chính                                                                                                         | Trách nhiệm                                                                             |
| :------------------- | :----------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| **Frontend UI**      | `src/modules/inventory/InventoryPage.tsx`, `InventoryForms.tsx`, `PurchaseOrderForms.tsx`, `ProductImportForm.tsx` | Quản lý SKU, lập/duyệt/ghi sổ chứng từ kho, nhập hàng loạt, kiểm kê                     |
| **Frontend Service** | `src/modules/inventory/service.ts`, `productImport.ts`, `returnValuation.ts`                                       | Gửi snapshot/command kèm `Idempotency-Key`, tính định giá hoàn trả                      |
| **Backend Router**   | `server/http.mjs`                                                                                                  | Kiểm tra filter hợp lệ (`ledgerLimit <= 1000`), kiểm tra header `Idempotency-Key`       |
| **Backend Services** | `server/modules/inventory/service.mjs`, `server/modules/catalog-import/service.mjs`                                | Thực thi command trong transaction `BEGIN IMMEDIATE`, ghi sổ cái và kiểm tra trùng lệnh |

## 4. Hợp đồng API chính

| Method | Endpoint                     | Mô tả                                                                                                                               |
| :----- | :--------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/inventory/snapshot` | Trả trạng thái kho, SKU, chứng từ, tồn kho, PO, sổ cái có phân trang (`warehouseId`, `skuId`, `ledgerLimit`, `beforeSequence`)      |
| `POST` | `/api/v1/inventory/commands` | Thực thi mọi mutation kho (`sku.*`, `document.*`, `purchaseOrder.*`, `count.*`, `warranty.*`, `restockRequest.*`, `catalog.import`) |

## 5. Quy tắc nghiệp vụ & toàn vẹn cốt lõi

- **Sổ cái bất biến:** Bảng `ledger` và `audit_events` có SQLite trigger chặn hoàn toàn `UPDATE`/`DELETE`. Chứng từ đã ghi sổ (`POSTED`) không được sửa/xóa; sai sót phải lập chứng từ bù trừ.
- **Chống lặp lệnh (Idempotency):** Mọi mutation bắt buộc truyền `Idempotency-Key`; nếu gửi lại cùng key + cùng payload sẽ trả kết quả cũ, khác payload sẽ từ chối.
- **Chống Race-Condition:** Toàn bộ luồng kiểm tra tồn → trừ kho → ghi sổ cái chạy nguyên tử trong `BEGIN IMMEDIATE ... COMMIT`.
