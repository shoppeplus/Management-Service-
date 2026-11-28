# ACCOUNT MANAGEMENT & ROLE-BASED ACCESS CONTROL (RBAC)

> **Trạng thái tài liệu:** Đã rà soát và chuẩn hóa theo quy chuẩn kỹ thuật tại `AGENTS.md` và kiến trúc hiện tại của **SmartSales Suite** (Modular Monolith Backend + Feature Slices Frontend, Multi-Tenant SQLite WAL / PostgreSQL).

---

## 1. Tổng quan chức năng & Tích hợp kiến trúc hiện tại (Overview)

Mở rộng hệ thống quản lý tài khoản và phân quyền hiện có (`server/modules/accounts`, `server/access-control.mjs`, `src/modules/admin`, `src/lib/access.ts`) để hỗ trợ **3 cấp bậc phân cấp dữ liệu (Hierarchy Tier)** kết hợp với hệ thống quyền chi tiết (Granular Permissions) đang vận hành:

| Cấp độ | Vai trò chuẩn hóa | Ánh xạ với Role hiện có trong hệ thống                                                              | Mô tả                                                      |
| ------ | ----------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **F0** | Admin / Owner     | `owner`, `admin`                                                                                    | Quản trị viên toàn doanh nghiệp (Tenant)                   |
| **F1** | Leader            | `manager`                                                                                           | Trưởng nhóm quản lý danh mục sản phẩm & nhân sự thuộc nhóm |
| **F2** | Member            | `staff` (và các role vận hành: `receiver`, `issuer`, `counter`, `approver`, `viewer`, `accountant`) | Nhân viên thực hiện nhiệm vụ trong phạm vi được giao       |

> **Nguyên tắc tương thích ngược:** Tái sử dụng trực tiếp hệ thống 10 vai trò hiện có (`owner`, `admin`, `manager`, `accountant`, `staff`, `receiver`, `issuer`, `counter`, `approver`, `viewer`) — không tạo thêm role mới `leader`/`member` — và giữ nguyên bảng `user_permission_overrides` (`009_permission_overrides.sql`) để đảm bảo tương thích tuyệt đối với các phân hệ Inventory, Orders, Accounting, Inbox đang hoạt động.

### Nguyên tắc quản lý tài khoản

- Tất cả tài khoản người dùng được lưu trữ tập trung trong Database và **cô lập tuyệt đối theo `tenant_id`** (Multi-Tenant).
- Không lưu tài khoản, mật khẩu hoặc API Key trực tiếp trong Source Code hay biến `VITE_*`.
- Chỉ tài khoản cấp **F0 (`owner` / `admin`)** mới có quyền tạo tài khoản nhân viên mới trong doanh nghiệp (không cho phép nhân viên F1/F2 tự tạo tài khoản).
- **Chính sách đăng ký Public:** Không cho phép người dùng tự đăng ký tài khoản nhân viên công khai. Với endpoint khởi tạo doanh nghiệp (`POST /api/v1/auth/register` hiện có), kiểm soát tắt/bật qua biến môi trường/cấu hình tại `server/modules/accounts/service.mjs` (không sửa file lõi `server/http.mjs`).
- Mỗi tài khoản phải được gán một `role` (thuộc cấp F0, F1 hoặc F2) và phạm vi dữ liệu (Data Scope) rõ ràng.
- Quyền truy cập API và dữ liệu trả về bắt buộc kiểm soát tại **Backend**; Frontend chỉ hiển thị/ẩn UI tương ứng.
- Mọi thao tác quản trị tài khoản phải chạy trong **Transaction nguyên tử** (`BEGIN IMMEDIATE ... COMMIT`) và ghi vết vào bảng bất biến **`audit_events`**.

---

## 2. Chi tiết phân quyền (Role Permissions & Data Scope)

### 2.1. F0 – Admin (`owner`, `admin`)

**Vai trò:** Quản trị viên doanh nghiệp (Tenant Administrator).

- `owner`: Toàn quyền cao nhất trong Tenant, bao gồm tạo/chỉnh sửa tài khoản `admin`.
- `admin`: Quản trị vận hành và nhân sự (không được sửa/khóa/reset mật khẩu của `owner` hoặc `admin` khác, tuân thủ logic hiện có trong `server/modules/accounts/service.mjs`).

**Các chức năng:**

1. Truy cập toàn bộ chức năng được cấp quyền trong Tenant.
2. Xem và quản lý toàn bộ Dashboard Overview của doanh nghiệp.
3. Xem toàn bộ danh mục sản phẩm, kho vận và trạng thái hoạt động của doanh nghiệp.
4. Tạo tài khoản mới cho cấp **F1 – Leader** và **F2 – Member** (chỉ `owner` mới được cấp vai trò `admin`; không cho phép tạo thêm `owner` qua luồng tạo nhân viên).
5. Quản lý thông tin tài khoản trong Tenant:
   - Xem danh sách tài khoản, trạng thái online và lịch sử hoạt động.
   - Chỉnh sửa thông tin tài khoản (họ tên, vai trò, cấp độ, permission overrides).
   - Khóa / tạm ngưng / mở khóa tài khoản (`active` / `inactive` / `locked`) — tự động thu hồi toàn bộ phiên đăng nhập (`access_tokens`).
   - Đặt lại mật khẩu — tự động thu hồi phiên đăng nhập hiện tại của tài khoản đích.
6. Phân công nhóm (gán Member F2 cho Leader F1) và gán phạm vi danh mục sản phẩm cho Leader/Member.
7. Phân công và đẩy Job (Task Assignment) cho F1 và F2.
8. Theo dõi trạng thái công việc, hiệu suất và tiến độ của từng nhóm và nhân viên.

**Phạm vi dữ liệu:** Toàn bộ dữ liệu thuộc `tenant_id` của doanh nghiệp.

### 2.2. F1 – Leader (`manager`)

**Vai trò:** Trưởng nhóm quản lý (Team Leader).

Leader chịu trách nhiệm quản lý danh mục sản phẩm được F0 phân công và giám sát các Member (F2) thuộc nhóm mình.

**Các chức năng:**

1. Đăng nhập và truy cập Dashboard của nhóm mình.
2. Chỉ xem được Dashboard Overview, số liệu và báo cáo thuộc **danh mục sản phẩm và nhóm được phân công**.
3. Xem danh sách thành viên (F2) thuộc nhóm mình quản lý (dựa trên bảng `user_assignments`).
4. Xem và quản lý sản phẩm trong phạm vi danh mục được giao.
5. Nhận Job từ F0 – Admin.
6. Phân công lại (delegate) hoặc đẩy Job cho các Member (F2) **thuộc nhóm mình** (khi có quyền `jobs.assign_team`).
7. Theo dõi tiến độ thực hiện công việc của các Member trong nhóm.
8. Cập nhật trạng thái và gửi báo cáo kết quả công việc cho Admin.

**Giới hạn quyền hạn:**

- Không được truy cập Dashboard tổng thể toàn doanh nghiệp.
- Không được tạo, chỉnh sửa, khóa hoặc đổi quyền tài khoản (F0, F1, F2).
- Không được xem dữ liệu sản phẩm, Job hoặc nhân sự thuộc nhóm Leader khác.
- Không được thay đổi cấu hình hệ thống (`config.update`) hay thiết lập tích hợp.

**Phạm vi dữ liệu:** Chỉ các danh mục sản phẩm, công việc và Member (F2) được F0 phân công trong cùng `tenant_id`.

### 2.3. F2 – Member (`staff` và các role vận hành)

**Vai trò:** Nhân viên thực hiện công việc (Team Member).

**Các chức năng:**

1. Đăng nhập vào hệ thống.
2. Xem danh sách Job được giao trực tiếp cho mình.
3. Tiếp nhận và thực hiện nhiệm vụ.
4. Xem và cập nhật thông tin sản phẩm trong phạm vi được phân công trực tiếp.
5. Cập nhật trạng thái công việc theo State Machine chuẩn:
   - `pending` – Chờ xử lý.
   - `in_progress` – Đang thực hiện.
   - `completed` – Hoàn thành.
   - `failed` – Thất bại.
6. Gửi báo cáo kết quả công việc cho Leader/Admin.
7. Xem lịch sử các nhiệm vụ bản thân đã thực hiện.

**Giới hạn quyền hạn:**

- Không được truy cập Dashboard tổng thể hoặc Dashboard nhóm.
- Không được xem dữ liệu, công việc hoặc báo cáo của Member khác.
- Không được tạo/sửa tài khoản hay thay đổi quyền hạn.
- Không được phân công Job cho người khác.
- Không được truy cập danh mục sản phẩm ngoài phạm vi được giao.

**Phạm vi dữ liệu:** Chỉ các sản phẩm và nhiệm vụ được phân công trực tiếp cho `user_id` của mình trong cùng `tenant_id`.

---

## 3. Bảng phân quyền tổng hợp (Permission Matrix)

| Chức năng                                | F0 – Admin (`owner`/`admin`) |      F1 – Leader (`manager`)       | F2 – Member (`staff`/vận hành) |
| ---------------------------------------- | :--------------------------: | :--------------------------------: | :----------------------------: |
| Đăng nhập hệ thống                       |              ✓               |                 ✓                  |               ✓                |
| Xem Dashboard tổng thể Tenant            |              ✓               |                 ✗                  |               ✗                |
| Xem Dashboard nhóm (theo Data Scope)     |              ✓               |                 ✓                  |               ✗                |
| Xem danh sách tài khoản                  |         Toàn Tenant          |     Chỉ Member thuộc nhóm mình     |               ✗                |
| Tạo / Sửa / Khóa / Mở khóa tài khoản     |              ✓               |                 ✗                  |               ✗                |
| Phân quyền / Permission Overrides        |              ✓               |                 ✗                  |               ✗                |
| Gán Member vào nhóm Leader               |              ✓               |                 ✗                  |               ✗                |
| Đẩy Job cho Leader                       |              ✓               |                 ✗                  |               ✗                |
| Đẩy Job cho Member                       |              ✓               | Chỉ Member thuộc nhóm (theo quyền) |               ✗                |
| Nhận & cập nhật trạng thái Job           |              ✓               |                 ✓                  |        ✓ (Job của mình)        |
| Quản lý sản phẩm toàn Tenant             |              ✓               |                 ✗                  |               ✗                |
| Quản lý sản phẩm trong phạm vi được giao |              ✓               |                 ✓                  |               ✓                |
| Theo dõi tiến độ nhóm                    |              ✓               |                 ✓                  |               ✗                |
| Báo cáo công việc                        |              ✓               |                 ✓                  |               ✓                |

---

## 4. Quy trình tạo tài khoản (Account Registration Flow)

Chức năng tạo tài khoản nhân viên được thực hiện nội bộ bởi F0 (`owner` / `admin`) tại màn hình **Admin → Tài khoản & phân quyền (`/admin/team`)**.

### Quy trình:

1. F0 đăng nhập vào hệ thống bằng phiên hợp lệ (Cookie `HttpOnly`).
2. Truy cập mục Quản lý tài khoản (`/admin/team`).
3. Chọn **Tạo tài khoản mới** và nhập:
   - `email` (định danh đăng nhập duy nhất, `COLLATE NOCASE`).
   - `name` (Họ và tên).
   - `password` (Mật khẩu khởi tạo tối thiểu 10 ký tự, tối đa 128 ký tự).
   - `role` (thuộc nhóm F1 hoặc F2; chỉ `owner` mới được tạo `admin`).
   - `leaderId` (tùy chọn, nếu tạo F2 và gán ngay vào nhóm F1).
4. Backend validate 100% payload bằng **Zod** (`server/modules/accounts/schema.mjs`).
5. Backend kiểm tra quyền F0, tính duy nhất của `email` và tính hợp lệ của `leaderId` trong cùng `tenant_id`.
6. Backend băm mật khẩu bằng **`node:crypto` `scrypt` (`N=32768, r=8, p=1`, salt ngẫu nhiên 16 byte, key 64 byte)** — tận dụng thư viện native của Node.js 22+ theo chuẩn dự án.
7. Trong cùng một `transaction(db, ...)`:
   - Tạo bản ghi trong `users` và `account_credentials`.
   - Tạo bản ghi trong `user_assignments` (nếu có `leaderId`).
   - Ghi lịch sử vào `audit_events` (`account.user.create`).
8. Trả về HTTP `201 Created` với DTO tài khoản (tuyệt đối không trả `password_hash`).

### Quy tắc bảo mật:

- Không cho phép đăng ký tài khoản nhân viên qua giao diện Public.
- Không cho phép người dùng tự chọn hoặc nâng cấp `role` / `tenant_id` qua request payload (`tenant_id` và `actor_id` luôn lấy từ phiên xác thực).
- Không lưu mật khẩu dạng Plain Text; không trả mật khẩu hoặc `password_hash` về Client.
- Không cho phép tạo tài khoản `owner` thông qua API tạo nhân viên; `admin` không được tạo hoặc chỉnh sửa `admin`/`owner` khác.
- Mọi thao tác tạo, chỉnh sửa, khóa/mở khóa, đổi quyền, đặt lại mật khẩu và phân công nhóm đều ghi vào bảng bất biến `audit_events`.

---

## 5. Quy tắc phân quyền & Kiến trúc triển khai (Authorization & Architecture Rules)

### 5.1. Ràng buộc kiến trúc theo `AGENTS.md` (Zero-Conflict)

- **Zero-Touch App Shell:** **KHÔNG chỉnh sửa** `src/App.tsx`, `server/http.mjs`, `server/index.mjs`.
- **Backend Modular Monolith:**
  - Tái sử dụng `server/access-control.mjs` và `server/modules/accounts/` cho quản lý tài khoản & RBAC.
  - Các API mới cho phân công nhóm (`user_assignments`), phạm vi dữ liệu (Data Scope) và Job Management phải đặt trong module riêng `server/modules/<feature>/` với đầy đủ `*.routes.mjs` (auto-loaded bởi `server/route-loader.mjs`), `schema.mjs` (Zod), `service.mjs`, `repository.mjs`.
- **Frontend Feature Slices:**
  - Mọi màn hình/logic mới đặt trong `src/modules/<feature>/` gồm `types.ts`, `domain.ts` (thuần nghiệp vụ, không React/DB), `service.ts`, `manifest.tsx`, `ui/`, `<feature>.test.ts`.
  - **Cấm import ngang** trực tiếp file nội bộ giữa các `src/modules/*`; giao tiếp qua public exports hoặc `src/components/` / `src/types/`.
  - TypeScript `strict: true`, **cấm tuyệt đối `any`**, format đúng Prettier (nháy đơn `'`, 2 spaces, không `;`).
- **Dual-Mode an toàn (Demo vs Live):**
  - Ở **Live Mode**, khi API trả `401`, `403`, `500` hoặc mất mạng, bắt buộc hiển thị thông báo lỗi rõ ràng (và kích hoạt `notifyAuthenticationExpired()` với `401`). **Tuyệt đối cấm** tự động fallback ngầm về dữ liệu Demo trong `localStorage`.

### 5.2. Kiểm soát truy cập tại Backend

- Xác thực phiên (`401 Unauthorized`) và kiểm tra quyền (`403 Forbidden`) trên **100% API bảo vệ**.
- Mọi câu lệnh SQL (`SELECT`, `UPDATE`, `DELETE`) bắt buộc có điều kiện lọc `WHERE tenant_id = ?` lấy từ `actor.tenantId`.
- Kiểm tra **Data Scope** ở tầng Service/Repository trước khi trả về hoặc cập nhật tài nguyên:
  - F0: truy cập mọi bản ghi thuộc `actor.tenantId`.
  - F1: chỉ truy cập bản ghi thuộc danh mục sản phẩm được gán (`user_category_scopes`) hoặc thuộc các Member trong `user_assignments` của mình.
  - F2: chỉ truy cập bản ghi được phân công trực tiếp cho `actor.userId`.

### 5.3. Kiểm soát hiển thị tại Frontend

- Sử dụng `useAppAccess()` và `canAccessModule()` trong `src/lib/access.ts` để hiển thị menu, nút thao tác và điều hướng trang mặc định theo Role/Permissions.
- Chặn điều hướng trực tiếp vào route quản trị khi không đủ quyền (chuyển về `/access-denied` hoặc trang mặc định).

---

## 6. Cấu trúc dữ liệu chuẩn hóa (Database Design — Append-Only Migrations)

> **Quy tắc bắt buộc:** Không chỉnh sửa các file migration đã tồn tại (`001`–`020`). Mọi thay đổi schema phải tạo file migration mới tuần tự (bắt đầu từ `server/migrations/021_*.sql`), tương thích SQLite WAL (`TEXT` cho UUID/ISO-8601, `INTEGER` cho boolean/số nguyên, `CHECK(...)`, `FOREIGN KEY ... ON DELETE RESTRICT`) và sẵn sàng chuyển đổi sang PostgreSQL.

### 6.1. Bảng hiện có cần tái sử dụng (không tạo trùng)

1. **`users`** (`001_inventory.sql`, `016_user_activity.sql`, `019_accountant_role.sql`):
   - Đã có: `id TEXT PRIMARY KEY`, `tenant_id TEXT NOT NULL REFERENCES tenants(id)`, `name TEXT NOT NULL`, `role TEXT NOT NULL CHECK(...)`, `active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1))`, `last_activity_at TEXT`, `UNIQUE(tenant_id, id)`.
   - _Mở rộng đề xuất (Migration mới):_ Bổ sung cột `status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive','locked'))`, `locked_until TEXT`, `failed_login_count INTEGER NOT NULL DEFAULT 0 CHECK(failed_login_count >= 0)`, `created_by TEXT`, `updated_at TEXT` (và đồng bộ với `active` để tương thích ngược).
2. **`account_credentials`** (`007_accounts.sql`):
   - Đã có: `user_id`, `tenant_id`, `email TEXT NOT NULL COLLATE NOCASE UNIQUE`, `password_hash`, `created_at`, `updated_at`.
3. **`access_tokens`** (`001_inventory.sql`):
   - Đã có: lưu `token_hash` (SHA-256), `user_id`, `tenant_id`, `expires_at`, `created_at`.
4. **`user_permission_overrides`** (`009_permission_overrides.sql`):
   - Đã có: ghi đè quyền chi tiết theo từng `user_id` trong `tenant_id`.
5. **`audit_events`** (`001_inventory.sql`) & **`login_events`** (`008_auth_activity.sql`):
   - **Tái sử dụng `audit_events` thay vì tạo bảng `audit_logs` mới.** Bảng này đã có `tenant_id`, `actor_id`, `action`, `entity_id`, `details_json`, `created_at` và trigger bất biến (`audit_no_update`, `audit_no_delete`).

### 6.2. Bảng mới cần bổ sung qua Migration (`021_team_hierarchy_and_scopes.sql`)

#### Table: `user_assignments` (Phân công Member F2 cho Leader F1 — quan hệ 1 Member thuộc tối đa 1 Leader duy nhất)

| Field           | SQLite Type & Constraints                                                                                                                                                                                                                                                                                                                               | Description                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| `id`            | `TEXT PRIMARY KEY`                                                                                                                                                                                                                                                                                                                                      | UUID bản ghi phân công                          |
| `tenant_id`     | `TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT`                                                                                                                                                                                                                                                                                               | Cô lập Multi-Tenant                             |
| `user_id`       | `TEXT NOT NULL`                                                                                                                                                                                                                                                                                                                                         | ID Member (F2) được phân công                   |
| `leader_id`     | `TEXT NOT NULL`                                                                                                                                                                                                                                                                                                                                         | ID Leader (F1) quản lý (`user_id <> leader_id`) |
| `assigned_by`   | `TEXT NOT NULL`                                                                                                                                                                                                                                                                                                                                         | ID Admin (F0) thực hiện phân công               |
| `created_at`    | `TEXT NOT NULL`                                                                                                                                                                                                                                                                                                                                         | Thời điểm phân công (ISO-8601)                  |
| **Constraints** | `UNIQUE(tenant_id, id)`, `UNIQUE(tenant_id, user_id)` (1 Member thuộc 1 Leader), `FOREIGN KEY(tenant_id, user_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT`, `FOREIGN KEY(tenant_id, leader_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT`, `FOREIGN KEY(tenant_id, assigned_by) REFERENCES users(tenant_id, id) ON DELETE RESTRICT` | Bảo toàn toàn vẹn tham chiếu theo Tenant        |

#### Table: `user_product_scopes` (Phạm vi danh mục sản phẩm cho F1 / F2)

| Field           | SQLite Type & Constraints                                                                                                                                                                                              | Description                                 |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `id`            | `TEXT PRIMARY KEY`                                                                                                                                                                                                     | UUID bản ghi phạm vi                        |
| `tenant_id`     | `TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT`                                                                                                                                                              | Cô lập Multi-Tenant                         |
| `user_id`       | `TEXT NOT NULL`                                                                                                                                                                                                        | ID Leader (F1) hoặc Member (F2)             |
| `category`      | `TEXT NOT NULL`                                                                                                                                                                                                        | Tên/mã danh mục sản phẩm (`COLLATE NOCASE`) |
| `assigned_by`   | `TEXT NOT NULL`                                                                                                                                                                                                        | ID F0 (hoặc F1 được ủy quyền) gán phạm vi   |
| `created_at`    | `TEXT NOT NULL`                                                                                                                                                                                                        | Thời điểm gán (ISO-8601)                    |
| **Constraints** | `UNIQUE(tenant_id, user_id, category)`, `FOREIGN KEY(tenant_id, user_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT`, `FOREIGN KEY(tenant_id, assigned_by) REFERENCES users(tenant_id, id) ON DELETE RESTRICT` | Tránh trùng lặp phạm vi                     |

#### Table: `work_jobs` (Phân công & theo dõi Job giữa F0 -> F1 -> F2)

| Field           | SQLite Type & Constraints                                                                                                                                                                                   | Description                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `id`            | `TEXT PRIMARY KEY`                                                                                                                                                                                          | UUID công việc                                                                          |
| `tenant_id`     | `TEXT NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT`                                                                                                                                                   | Cô lập Multi-Tenant                                                                     |
| `title`         | `TEXT NOT NULL`                                                                                                                                                                                             | Tiêu đề nhiệm vụ                                                                        |
| `description`   | `TEXT NOT NULL DEFAULT ''`                                                                                                                                                                                  | Mô tả chi tiết                                                                          |
| `category`      | `TEXT NOT NULL DEFAULT ''`                                                                                                                                                                                  | Danh mục sản phẩm liên quan (phục vụ lọc Data Scope)                                    |
| `assignee_id`   | `TEXT NOT NULL`                                                                                                                                                                                             | ID F1 hoặc F2 được giao                                                                 |
| `assigned_by`   | `TEXT NOT NULL`                                                                                                                                                                                             | ID F0 hoặc F1 tạo/đẩy Job                                                               |
| `status`        | `TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed','failed'))`                                                                                                           | Trạng thái Job (State Machine)                                                          |
| `report_note`   | `TEXT NOT NULL DEFAULT ''`                                                                                                                                                                                  | Báo cáo kết quả công việc                                                               |
| `metadata_json` | `TEXT NOT NULL DEFAULT '{}'`                                                                                                                                                                                | Dữ liệu mở rộng (product IDs, deadline, attachments)                                    |
| `created_at`    | `TEXT NOT NULL`                                                                                                                                                                                             | Thời điểm tạo (ISO-8601)                                                                |
| `updated_at`    | `TEXT NOT NULL`                                                                                                                                                                                             | Thời điểm cập nhật cuối (ISO-8601)                                                      |
| **Constraints** | `UNIQUE(tenant_id, id)`, `FOREIGN KEY(tenant_id, assignee_id) REFERENCES users(tenant_id, id) ON DELETE RESTRICT`, `FOREIGN KEY(tenant_id, assigned_by) REFERENCES users(tenant_id, id) ON DELETE RESTRICT` | Đánh index `(tenant_id, assignee_id, status)` và `(tenant_id, category COLLATE NOCASE)` |

---

## 7. Yêu cầu bảo mật (Security Requirements)

1. **Xác thực phiên an toàn:** Sử dụng Opaque Session Token (32 bytes random, lưu SHA-256 hash trong `access_tokens`) qua Cookie **`HttpOnly; SameSite=Strict; Path=/api/v1`** (thêm `Secure` ở production) — không lưu token nhạy cảm trong `localStorage`.
2. **Băm mật khẩu chuẩn hệ thống:** Sử dụng **`node:crypto` `scrypt` (`N=32768, r=8, p=1`) + `timingSafeEqual`** (đã có sẵn trong `server/modules/accounts/service.mjs`, không cần cài native addon bên ngoài).
3. **RBAC + Data Scope tại Backend:** Mọi API đều xác thực danh tính, kiểm tra `role`/permissions và lọc theo `tenant_id` + Data Scope (`user_assignments`, `user_product_scopes`).
4. **Chống leo thang đặc quyền:** Từ chối mọi trường không hợp lệ bằng Zod `.strict()`; không tin tưởng `role`, `tenantId` hay `actorId` từ Client gửi lên.
5. **Thu hồi phiên tức thì:** Khi khóa tài khoản, đổi role, đổi quyền hoặc đặt lại mật khẩu, xóa toàn bộ bản ghi `access_tokens` của tài khoản đó trong cùng transaction.
6. **Chống Brute-Force & Khóa tài khoản bất thường:** Kết hợp Rate Limiting theo IP hiện có với cơ chế đếm số lần đăng nhập sai (`failed_login_count`) và tự động khóa tạm thời (`locked_until` / `status = 'locked'`), cho phép F0 mở khóa chủ động.
7. **Audit Log bất biến:** Ghi đầy đủ lịch sử đăng nhập vào `login_events` và mọi thao tác quản trị/phân công vào `audit_events` (được bảo vệ bằng trigger cấm `UPDATE`/`DELETE`).
8. **Chống rò rỉ thông tin:** Thông báo lỗi đăng nhập đồng nhất (`401 INVALID_CREDENTIALS`) không phân biệt sai email, sai mật khẩu hay tài khoản bị khóa.

---

## 8. Kế hoạch chia PR, Kiểm thử & Đầu ra kỳ vọng (Delivery & Expected Result)

### 8.1. Lộ trình chia PR (Tối đa 400 LOC / PR theo `AGENTS.md`)

1. **PR 1 (`feat(accounts): add hierarchy schema and scope migrations`):**
   - Tạo migration `021_team_hierarchy_and_scopes.sql` (`users` lock/status columns, `user_assignments`, `user_product_scopes`, `work_jobs`).
   - Cập nhật `server/access-control.mjs` bổ sung permissions cho team/jobs và unit tests cho migration + domain logic.
2. **PR 2 (`feat(accounts): enforce team scope and lock policy in API`):**
   - Bổ sung Zod schemas, service/repository và routes trong `server/modules/<feature>/*.routes.mjs` (không chạm `server/http.mjs`).
   - Viết Integration Test đầy đủ cho kịch bản F0/F1/F2, cross-tenant isolation, `401`/`403` và brute-force lock.
3. **PR 3 (`feat(admin): add team assignment and job dashboard UI`):**
   - Cập nhật UI quản lý nhóm/phạm vi sản phẩm trong `src/modules/admin/` và Dashboard/Job theo Data Scope.
   - Đảm bảo không lỗi Dual-Mode fallback, vượt qua đầy đủ `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`.

### 8.2. Kết quả đầu ra (Expected Result)

- F0 (`owner`/`admin`) quản lý toàn bộ tài khoản, phân nhóm Leader–Member và phạm vi sản phẩm trong Tenant.
- Chỉ F0 được tạo tài khoản nhân viên; mọi thao tác lưu Database và ghi nhận trong `audit_events`.
- F1 (`manager`) chỉ xem và điều phối dữ liệu sản phẩm, Dashboard và công việc của nhóm được giao.
- F2 (`staff`/vận hành) chỉ tiếp nhận, cập nhật trạng thái (`pending` → `in_progress` → `completed`/`failed`) và báo cáo cho các Job/sản phẩm được giao trực tiếp.
- Toàn bộ API kiểm soát RBAC + `tenant_id` + Data Scope nhất quán; các phân hệ Products, Job Management và Dashboard dùng chung cơ chế phân quyền nền tảng này.
