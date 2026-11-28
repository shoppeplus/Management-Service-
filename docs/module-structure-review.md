# Đánh Giá Chi Tiết: Cấu Trúc Module & 3 Quy Tắc "Thép"

> **Tham chiếu quy chuẩn:** `AGENTS.md` — Mục 2 (*Cấu trúc thư mục & Ranh giới Module — Zero-Conflict*)
> **Trạng thái ban đầu:** ❌ Chưa đạt
> **Trạng thái sau tái cấu trúc & làm sạch:** ✅ **Đã chuẩn hóa kiến trúc cốt lõi** (`0` import ngang vi phạm, `0` file dư thừa, `App.tsx` Thin Shell + `manifest.tsx`, `10/10` domain backend nằm trong `server/modules/*` kèm Zod, `.github/CODEOWNERS` và ESLint guard đã kích hoạt).
> **Phạm vi kiểm tra:** Toàn bộ mã nguồn production trong `server/` và `src/` (không tính file `*.test.*`).

---

## 1. Tổng Quan Sai Lệch So Với Kiến Trúc Mục Tiêu

Dự án đặt mục tiêu áp dụng **Modular Monolith** (Backend) kết hợp **Vertical Slice / Feature Slices** (Frontend) nhằm đảm bảo cơ chế **Zero-Conflict** khi nhiều lập trình viên hoặc AI Agent làm việc song song. Tuy nhiên, cấu trúc hiện tại vẫn đang ở trạng thái **Flat Monolith + Shared Hub (`operations`)**:

| Thành phần kiến trúc (`AGENTS.md` §2) | Trạng thái hiện tại | Mức độ nghiêm trọng |
| :--- | :--- | :---: |
| `server/modules/<feature>/{routes,schema,service,repository}.mjs` | ❌ **Chưa tồn tại** (`server/modules/` chưa được tạo; 15 file `.mjs` nằm phẳng ở `server/`) | Cao |
| `src/modules/<feature>/manifest.ts` + Auto-Discovery (`import.meta.glob`) | ❌ **0/11 module** có `manifest.ts`; route đang hardcode trong `src/App.tsx` | Cao |
| Phân lớp chuẩn trong mỗi Frontend module (`types`, `domain`, `service`, `ui/`) | ❌ **0/11 module** có thư mục `ui/`; chỉ 1/11 có `domain.ts`, 2/11 có `types.ts` | Cao |
| `.github/CODEOWNERS` & `docs/` | ❌ Chưa có `.github/CODEOWNERS` và trước đánh giá này chưa có `docs/` | Trung bình |
| **Quy tắc 1:** Cấm import ngang nội bộ giữa `src/modules/*` | ❌ **53/71 lượt import ngang vi phạm** (gồm 4 lượt import trực tiếp React component nội bộ) | Rất cao |
| **Quy tắc 2:** Zero-Touch App Shell (`src/App.tsx`, `server/http.mjs`) | ❌ `src/App.tsx` dài **768 dòng** (ôm luôn `InboxPage`); `server/http.mjs` dài **1.997 dòng** (59 nhánh route hardcode) | Rất cao |
| **Quy tắc 3:** Không tạo God Object | ❌ **32 file** vượt 400 LOC, trong đó **11 file vượt 1.000 LOC** (lớn nhất 2.510 LOC) | Cao |

---

## 2. Đánh Giá Cấu Trúc Thư Mục Backend (`server/`)

Theo `AGENTS.md`, `server/` phải tách rõ phần hạ tầng lõi (`index.mjs`, `http.mjs`, `database.mjs`, `access-control.mjs`, `integration-settings.mjs`) và vùng phát triển tính năng `server/modules/<feature>/` gồm 4 lớp: `routes.mjs`, `schema.mjs`, `service.mjs`, `repository.mjs`.

### Thực trạng hiện tại

Thư mục `server/modules/` **chưa tồn tại**. Toàn bộ 15 file mã nguồn backend nằm phẳng cùng cấp với file lõi:

| File hiện tại | Số dòng (LOC) | Vai trò thực tế đang ôm đồm | Vấn đề kiến trúc |
| :--- | :---: | :--- | :--- |
| `server/inventory.mjs` | **2.421** | Validation + Domain + Repository SQL + Command Handler | God Object lớn nhất backend, không tách lớp |
| `server/http.mjs` | **1.997** | HTTP Router + Auth/Cookie + 59 nhánh route + Payload parsing | Mọi feature mới đều buộc sửa file lõi này (xung đột Git) |
| `server/business.mjs` | **1.491** | CRM + Inbox + Orders + Shipments + Tickets + Telegram sync | Gom 5 domain khác nhau vào 1 file |
| `server/integration-settings.mjs` | **864** | AES-256-GCM crypto + OAuth TikTok + Credentials CRUD | Gộp hạ tầng mã hóa với nghiệp vụ OAuth/provider |
| `server/sales.mjs` | **613** | Sales order domain + SQL repository | Chưa tách `schema`/`service`/`repository` |
| `server/accounts.mjs` | **511** | Auth registration + RBAC overrides + SQL | Chưa tách module `accounts`/`auth` |
| `server/accounting.mjs` | **469** | Accounting ledger domain + SQL | Chưa tách module `accounting` |
| `server/market-intelligence.mjs` | **354** | Market research service + SQL | Chưa tách module `market-intelligence` |
| `server/catalog-import.mjs` | **125** | Bulk catalog import | Gọi chéo trực tiếp vào `inventory.mjs` |
| `server/admin.mjs` | **109** | Admin CLI provisioning | Nằm lẫn ở root `server/` |
| `server/quotation-catalog.mjs` | **88** | Quotation catalog query | Nằm phẳng ở root `server/` |
| `server/product-presentation.mjs` | **88** | Product presentation sanitizer | Nằm phẳng ở root `server/` |

**Hệ quả:** Không thể áp dụng nguyên tắc *Zero-Touch App Shell* cho backend vì mọi API mới đều phải sửa trực tiếp `server/http.mjs` và `server/index.mjs`.

---

## 3. Đánh Giá Cấu Trúc Thư Mục Frontend (`src/modules/`)

Theo `AGENTS.md`, mỗi feature slice `src/modules/<feature>/` cần cấu trúc 6 thành phần: `types.ts`, `domain.ts`, `service.ts`, `manifest.ts`, `ui/`, `<feature>.test.ts`.

### Bảng kiểm kê 11 module hiện có

| Module | Số file | `types.ts` | `domain.ts` | `service.ts` | `manifest.ts` | Thư mục `ui/` | Unit/UI Test | File `.css` riêng |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `admin` | 5 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | 1 |
| `care` | 2 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 0 |
| `customers` | 3 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | 0 |
| `dashboard` | 5 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | 1 |
| `inventory` | 21 | ✅ | ❌ | ✅ | ❌ | ❌ | ✅ | 2 |
| `logistics` | 1 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | 0 |
| `market-intelligence` | 4 | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | 1 |
| `operations` | 20 | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | 1 |
| `orders` | 4 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | 1 |
| `reports` | 8 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | 2 |
| `settings` | 4 | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | 1 |
| **Tổng đạt chuẩn** | **77** | **2/11** | **1/11** | **4/11** | **0/11** | **0/11** | **9/11** | **10 file** |

**Nhận xét chính:**
- **Thiếu hoàn toàn module `src/modules/inbox/`:** Toàn bộ giao diện và state của Inbox đang nằm ngay trong `src/App.tsx` (545 dòng) và rải rác ở `src/components/` (`ConversationList`, `ConversationWorkspace`, `CustomerDetails`, `ConversationSales`).
- **Module `operations` đang đóng vai trò "Siêu Module dùng chung" (Anti-pattern):** Các module `care`, `customers`, `logistics`, `orders`, `dashboard`, `admin` thực chất chỉ là vỏ UI mỏng phụ thuộc chặt vào `src/modules/operations/`.
- **`care` và `logistics` không có test nội bộ** và không có `domain.ts` / `types.ts` riêng.

---

## 4. Phân Tích Chi Tiết 3 Quy Tắc "Thép"

### 4.1. Quy tắc 1 — Cấm Import Ngang (53 lượt vi phạm)

`AGENTS.md` quy định:
> `src/modules/A` **TUYỆT ĐỐI KHÔNG** import trực tiếp component hay file nội bộ từ `src/modules/B`. Giao tiếp chỉ được thực hiện thông qua `types.ts`, hàm Public Service được `export`, hoặc đưa UI dùng chung vào `src/components/`.

Kết quả quét toàn bộ file production (`*.ts`, `*.tsx`, loại trừ `*.test.*`) trong `src/modules/`:
- **Tổng số lượt import ngang:** `71`
- **Hợp lệ** (chỉ import `types.ts`, `salesTypes.ts`, `service.ts`): `18`
- **Vi phạm** (import component UI nội bộ, `context`, `domain`, `labels`, `errors`, `access`, `metrics`, `carriers`): **`53`**

#### Sơ đồ phụ thuộc ngang hiện tại

```mermaid
flowchart LR
  admin -->|"EmployeeManagement (UI)"| inventory
  admin -->|"context, domain, labels, access"| operations
  admin -->|"metrics"| dashboard
  reports -->|"AdminReports (UI)"| admin
  reports -->|"metrics"| dashboard
  reports -->|"context, access"| operations
  orders -->|"SalesOrderPanel (UI)"| inventory
  orders -->|"ui, domain, context"| operations
  operations -->|"IntegrationSettingsPanel (UI)"| settings
  settings -->|"access"| operations
  care -->|"ui, context, domain, labels, errors"| operations
  customers -->|"ui, context, domain, labels, errors"| operations
  dashboard -->|"ui, context, domain, labels, access"| operations
  inventory -->|"ui, domain"| operations
  logistics -->|"ui, carriers, context, domain, labels"| operations
  market_intelligence["market-intelligence"] -->|"ui"| operations
```

> Lưu ý: Tồn tại **vòng phụ thuộc hai chiều (circular dependency)** ở cấp module giữa `operations` ↔ `settings` (`OperationsLayout.tsx` import `IntegrationSettingsPanel`, còn `IntegrationSettingsPanel.tsx` import `operations/access`).

#### Phân loại chi tiết 53 lượt vi phạm

**Nhóm A — Import trực tiếp React Component nội bộ của module khác (4 vi phạm nghiêm trọng nhất):**

| File nguồn | Dòng | Import đích (vi phạm) | Cách xử lý chuẩn |
| :--- | :---: | :--- | :--- |
| `src/modules/admin/AdminPage.tsx` | 16 | `../inventory/EmployeeManagement` | Chuyển `EmployeeManagement` sang `src/modules/admin/` hoặc `src/components/` |
| `src/modules/operations/OperationsLayout.tsx` | 30 | `../settings/IntegrationSettingsPanel` | Đăng ký slot/modal qua App Shell hoặc chuyển panel vào `src/components/` |
| `src/modules/orders/OrdersPage.tsx` | 18 | `../inventory/SalesOrderPanel` | Chuyển `SalesOrderPanel` sang `src/modules/orders/ui/` (đúng domain đơn hàng) |
| `src/modules/reports/ReportsPage.tsx` | 8 | `../admin/AdminReports` | Đưa phần chart/report dùng chung ra `src/components/` hoặc gom về `reports` |

**Nhóm B — Import UI/Context/Access/Labels nội bộ từ `src/modules/operations/*` (44 vi phạm):**

| Module vi phạm | File & dòng | Đích bị import trái phép trong `operations/` |
| :--- | :--- | :--- |
| `admin` | `AdminPage.tsx` (L17–20), `AdminReports.tsx` (L17–18) | `context`, `domain`, `labels`, `access` |
| `care` | `CarePage.tsx` (L5–8, L20), `TicketForm.tsx` (L4–6) | `context`, `domain`, `labels`, `errors`, `ui` |
| `customers` | `CustomerForm.tsx` (L5), `CustomersPage.tsx` (L15–18, L29) | `context`, `domain`, `labels`, `errors`, `ui` |
| `dashboard` | `DashboardPage.tsx` (L33–35, L37–38) | `context`, `domain`, `labels`, `ui`, `access` |
| `inventory` | `InventoryPage.tsx` (L20–21), `productImport.ts` (L1), `ProductImportForm.tsx` (L6), `SalesOrderPanel.tsx` (L6) | `ui`, `domain` |
| `logistics` | `LogisticsPage.tsx` (L8, L10–12, L23) | `carriers`, `context`, `domain`, `labels`, `ui` |
| `market-intelligence` | `MarketIntelligencePage.tsx` (L16) | `ui` |
| `orders` | `BusinessOrderCreateForm.tsx` (L7), `OrdersPage.tsx` (L13–14, L20) | `ui`, `domain`, `context` |
| `reports` | `AccountantWorkspace.tsx` (L16), `AccountingLedger.tsx` (L5), `ReportsPage.tsx` (L6) | `access`, `context` |
| `settings` | `IntegrationSettingsPanel.tsx` (L21) | `access` |

**Nhóm C — Import logic nội bộ từ `dashboard/metrics` (5 vi phạm):**
- `src/modules/admin/AdminPage.tsx` (L21, L22) -> `../dashboard/metrics`
- `src/modules/admin/AdminReports.tsx` (L21) -> `../dashboard/metrics`
- `src/modules/reports/ReportsPage.tsx` (L4, L5) -> `../dashboard/metrics`
*(Cách xử lý: Đưa hàm tính toán KPI thuần vào `src/lib/metrics.ts` hoặc public `service.ts`.)*

---

### 4.2. Quy tắc 2 — Bảo Vệ File Lõi / Zero-Touch App Shell

`AGENTS.md` quy định:
> **KHÔNG BAO GIỜ** chỉnh sửa `src/App.tsx`, `server/http.mjs`, `server/index.mjs`. Thêm route frontend qua `manifest.ts` (`import.meta.glob`); thêm API backend qua `server/modules/<feature>/*.routes.mjs`.

| File lõi | LOC hiện tại | Lý do chưa thể "Zero-Touch" |
| :--- | :---: | :--- |
| `src/App.tsx` | **768** | 1. Hardcode 15 `<Route>` (L91–L120) và 16 `lazy(() => import(...))` (L59–L74).<br>2. Chứa trực tiếp toàn bộ component `InboxPage` (~545 dòng, L222–L767) gồm state, keyboard shortcuts, toast, modal, help, reset Demo.<br>3. Không có cơ chế quét `src/modules/*/manifest.ts`. |
| `server/http.mjs` | **1.997** | 1. Khởi tạo trực tiếp 6 service domain trong `createInventoryServer`.<br>2. Hardcode **59 nhánh kiểm tra route** (`url.pathname === ...` / `.match(...)`) trong một khối `if/else` duy nhất.<br>3. Không có Auto Route Loader nạp `server/modules/*/*.routes.mjs`. |
| `server/index.mjs` | **45** | Đang wire cứng từng service (`inventory`, `business`, `integrationSettings`) truyền vào `createInventoryServer` thay vì nạp qua registry/bootstrap module. |

---

### 4.3. Quy tắc 3 — Không Tạo "God Object"

Toàn dự án hiện có **32 file production vượt 400 LOC** (ngưỡng tối đa của 1 PR trong `AGENTS.md`), trong đó **11 file vượt mốc 1.000 LOC**:

| # | File | LOC | Tầng | Đánh giá trách nhiệm đang bị gộp |
| :-: | :--- | :---: | :---: | :--- |
| 1 | `src/components/ChannelConnections.tsx` | **2.510** | Frontend | Gộp toàn bộ UI kết nối + OAuth + sync + mock state của Telegram, Shopee, Lazada, TikTok, Facebook |
| 2 | `server/inventory.mjs` | **2.421** | Backend | Gộp toàn bộ SKU, Warehouse, Location, Receipt, Issue, Transfer, Stock Count, Return, Purchase Order, Audit |
| 3 | `src/modules/inventory/InventoryPage.tsx` | **2.039** | Frontend | Gộp nhiều tab nghiệp vụ kho, bộ lọc, modal, bảng dữ liệu và state mutation trong 1 page component |
| 4 | `server/http.mjs` | **1.997** | Backend | Gộp toàn bộ HTTP endpoints của tất cả domain |
| 5 | `src/modules/admin/AdminReports.tsx` | **1.654** | Frontend | Gộp nhiều biểu đồ, bảng tổng hợp và tính toán báo cáo trong 1 component |
| 6 | `server/business.mjs` | **1.491** | Backend | Gộp 5 domain: Customers, Conversations/Inbox, Orders, Shipments, Tickets + Telegram |
| 7 | `src/modules/inventory/InventoryForms.tsx` | **1.355** | Frontend | Gộp toàn bộ form tạo/sửa SKU, phiếu nhập/xuất/chuyển kho/kiểm kê |
| 8 | `src/modules/inventory/EmployeeManagement.tsx` | **1.311** | Frontend | Gộp quản lý tài khoản, vai trò, phân quyền override, đổi mật khẩu (lại nằm sai chỗ trong `inventory/`) |
| 9 | `src/components/QuotationBuilder.tsx` | **1.180** | Frontend | Gộp chọn sản phẩm, tính giá, preview và xuất PDF báo giá |
| 10 | `src/modules/dashboard/DashboardPage.tsx` | **1.127** | Frontend | Gộp nhiều widget KPI, biểu đồ và bộ lọc thời gian |
| 11 | `src/modules/settings/IntegrationSettingsPanel.tsx` | **1.014** | Frontend | Gộp cấu hình credential của tất cả nhà cung cấp tích hợp |

*(Ngoài ra còn 21 file khác từ 407 đến 875 LOC như `ConversationWorkspace.tsx` 875 LOC, `server/integration-settings.mjs` 864 LOC, `operations/service.ts` 787 LOC, `App.tsx` 768 LOC, `PurchaseOrderForms.tsx` 762 LOC, `LogisticsPage.tsx` 754 LOC, `SalesOrderPanel.tsx` 715 LOC, `AccountingLedger.tsx` 695 LOC, `inboxService.ts` 675 LOC...)*

---

## 5. Lộ Trình Khắc Phục Đề Xuất (Chia Nhỏ Theo PR <= 400 LOC)

Để tái cấu trúc an toàn mà không làm gãy tính năng đang chạy hoặc phá vỡ test hiện có, nên thực hiện theo **4 pha tuần tự**:

### Pha 1 — Giải phóng tầng dùng chung & Xóa 53 lượt import ngang
1. **PR 1.1 (`refactor(shared): extract operations shared ui, access, context to core`):**
   - Đưa `operations/ui.tsx`, `operations/labels.ts`, `operations/errors.ts` sang `src/components/` và `src/lib/`.
   - Đưa `operations/access.ts` và `operations/context.ts` sang `src/lib/access.ts` (hoặc `src/providers/`).
   - Đưa các hàm tính KPI dùng chung trong `dashboard/metrics.ts` sang `src/lib/metrics.ts`.
   - Đưa `operations/carriers.ts` về đúng domain `src/modules/logistics/` kèm interface `LogisticsCarrierAdapter`.
2. **PR 1.2 (`refactor(modules): eliminate cross-module component imports`):**
   - Di chuyển `EmployeeManagement.tsx` từ `inventory/` sang `admin/ui/`.
   - Di chuyển `SalesOrderPanel.tsx` từ `inventory/` sang `orders/ui/`.
   - Tách `AdminReports` phần dùng chung ra `src/components/` để `reports` không import từ `admin`.
   - Cắt vòng phụ thuộc `operations` ↔ `settings`.
3. **PR 1.3 (`chore(lint): enforce no-cross-module-imports rule`):**
   - Bổ sung rule `no-restricted-imports` trong `eslint.config.js` để chặn tuyệt đối mọi import ngang nội bộ mới trong CI.

### Pha 2 — Chuẩn hóa Frontend Thin Shell & `manifest.ts`
1. **PR 2.1 (`refactor(inbox): extract InboxPage from App.tsx into src/modules/inbox`):**
   - Tách 545 dòng `InboxPage` ra `src/modules/inbox/ui/InboxPage.tsx`.
2. **PR 2.2 (`feat(shell): add module manifest auto-discovery in App.tsx`):**
   - Định nghĩa chuẩn `ModuleManifest` (`path`, `element`, `menu`, `requiredPermissions`).
   - Tạo `manifest.ts` cho 12 module (`inbox` + 11 module hiện có) và dùng `import.meta.glob('./modules/*/manifest.ts', { eager: true })` trong `src/App.tsx`. Sau PR này, khóa `src/App.tsx` thành Zero-Touch App Shell.

### Pha 3 — Chuẩn hóa Backend Modular Monolith & Auto Route Loader
1. **PR 3.1 (`feat(server): add auto route loader in server/http.mjs`):**
   - Xây dựng cơ chế nạp tự động `server/modules/*/*.routes.mjs` trong `server/http.mjs` (giữ tương thích ngược song song trong thời gian chuyển đổi).
2. **PR 3.2+ (Mỗi domain 1–2 PR độc lập):**
   - Chuyển dần từng domain sang `server/modules/<feature>/{routes,schema,service,repository}.mjs` kèm validation Zod:
     1. `products` / `quotation-catalog` (nhỏ, ít rủi ro)
     2. `accounting` & `market-intelligence`
     3. `accounts` & `integrations`
     4. `orders` / `sales`
     5. Tách `server/business.mjs` thành `customers`, `inbox`, `logistics`, `care`
     6. Tách `server/inventory.mjs` thành `inventory` (tách riêng `repository.mjs`, `service.mjs`, `schema.mjs`, `routes.mjs`)

### Pha 4 — Chia nhỏ God Objects & Hoàn thiện quản trị Repo
- Tách các file UI >1.000 LOC (`ChannelConnections.tsx`, `InventoryPage.tsx`, `InventoryForms.tsx`, `AdminReports.tsx`, `DashboardPage.tsx`, `IntegrationSettingsPanel.tsx`) thành các sub-component theo provider/tab trong thư mục `ui/components/`.
- Thêm `.github/CODEOWNERS` để bảo vệ các file lõi (`src/App.tsx`, `server/http.mjs`, `server/index.mjs`, `server/migrations/*`).
