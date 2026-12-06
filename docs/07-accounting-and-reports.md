# 07. Kế Toán Sổ Cái, Dashboard & Báo Cáo (Accounting Ledger, Dashboard & Reports)

## 1. Tổng quan chức năng

Bao gồm 2 mảng cốt lõi:

1. **Kế toán ghi sổ kép bất biến (Double-Entry Accounting Ledger):** Quản lý hệ thống tài khoản kế toán (Chart of Accounts), lập bút toán nhật ký cân đối Nợ = Có, lập bút toán đảo (reversal) khi cần điều chỉnh, và xuất bảng cân đối thử (Trial Balance).
2. **Dashboard & Báo cáo Quản trị:** Tổng hợp KPI doanh thu, đơn đã giao, so sánh kỳ trước (date-range comparison), hiệu suất chăm sóc khách hàng, báo cáo công việc và không gian làm việc riêng cho Kế toán (`AccountantWorkspace`).

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (Dashboard, Reports & Admin)"]
    UI1["AccountantWorkspace.tsx + AccountingLedger.tsx"]
    UI2["ReportsPage.tsx + DashboardPage.tsx + AdminPage.tsx"]
    MET["src/lib/dashboardMetrics.ts (Tính KPI & so sánh kỳ)"]
    SVC1["src/modules/reports/accountingService.ts"]
    SVC2["operations/service.ts & inventory/service.ts"]
    UI1 --> SVC1
    UI2 --> MET
    UI2 --> SVC2
  end

  subgraph ROUTES["Auto-Loaded Backend Routes"]
    R1["server/modules/accounting/accounting.routes.mjs (/api/v1/accounting/...)"]
    R2["server/modules/business/business.routes.mjs & server/http.mjs"]
  end

  subgraph BE["Backend Services & Repositories"]
    ACC["server/modules/accounting/service.mjs (Zod Schema + Nợ = Có)"]
    REPO["server/modules/accounting/repository.mjs"]
    ACC --> REPO
  end

  subgraph DB["SQLite WAL (Immutable Triggers)"]
    T1[("accounting_accounts - Chart of Accounts")]
    T2[("accounting_journals & accounting_journal_lines - BEFORE UPDATE/DELETE RAISE ABORT")]
    T3[("operations_orders, sales_orders, tickets & work_jobs")]
  end

  SVC1 --> R1
  SVC2 --> R2
  R1 --> ACC
  REPO --> T1
  REPO --> T2
  R2 --> T3
```

## 3. Thành phần tham gia

| Tầng                           | File chính                                                                                                                                                             | Trách nhiệm                                                                  |
| :----------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| **Frontend UI**                | `src/modules/reports/AccountantWorkspace.tsx`, `AccountingLedger.tsx`, `ReportsPage.tsx`, `src/modules/dashboard/DashboardPage.tsx`, `src/modules/admin/AdminPage.tsx` | Không gian kế toán, sổ nhật ký, bảng cân đối thử, biểu đồ & báo cáo quản trị |
| **Frontend Service & Metrics** | `src/modules/reports/accountingService.ts`, `src/lib/dashboardMetrics.ts`                                                                                              | Gọi API kế toán, tính chỉ số so sánh theo khoảng ngày và đơn đã giao         |
| **Backend Route**              | `server/modules/accounting/accounting.routes.mjs`                                                                                                                      | Điều phối 5 endpoint kế toán, kiểm tra filter phân trang & khoảng ngày       |
| **Backend Service & Repo**     | `server/modules/accounting/service.mjs`, `schema.mjs`, `repository.mjs`                                                                                                | Validate Zod, đảm bảo cân bằng Nợ = Có (INTEGER VNĐ), tạo bút toán đảo       |

## 4. Hợp đồng API chính

| Method | Endpoint                                     | Quyền             | Mô tả                                                                |
| :----- | :------------------------------------------- | :---------------- | :------------------------------------------------------------------- |
| `GET`  | `/api/v1/accounting/accounts`                | `accounting.read` | Lấy danh mục tài khoản kế toán của tenant                            |
| `GET`  | `/api/v1/accounting/trial-balance?from=&to=` | `accounting.read` | Tính bảng cân đối phát sinh & số dư theo khoảng ngày                 |
| `GET`  | `/api/v1/accounting/journals`                | `accounting.read` | Tra cứu sổ nhật ký (lọc theo ngày, `accountCode`, `limit`, `offset`) |
| `POST` | `/api/v1/accounting/journals`                | `accounting.post` | Ghi sổ bút toán kép mới (bắt buộc tổng Nợ = tổng Có > 0)             |
| `POST` | `/api/v1/accounting/journals/:id/reverse`    | `accounting.post` | Tạo bút toán đảo bù trừ cho bút toán đã ghi sổ                       |

## 5. Quy tắc nghiệp vụ & toàn vẹn cốt lõi

- **Bất biến tuyệt đối:** `accounting_journals` và `accounting_journal_lines` có trigger cấm sửa/xóa; mọi điều chỉnh bắt buộc thực hiện bằng `POST /reverse`.
- **Số nguyên an toàn:** Toàn bộ số tiền Nợ/Có lưu `INTEGER` VNĐ, không dùng số thực.
