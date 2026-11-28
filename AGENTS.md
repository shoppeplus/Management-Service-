# SMARTSALES SUITE — ENGINEERING STANDARDS & AI AGENT RULES

> **Mục đích tài liệu:** Đây là bộ quy chuẩn bắt buộc (System Prompt / Workspace Rules) dành cho AI Coding Assistants (Cursor, Copilot, Windsurf, Cline...) và toàn bộ lập trình viên khi sinh mã nguồn, thiết kế kiến trúc, viết SQL hoặc tạo Pull Request trong dự án **Management-Service-**.

---

## 1. TỔNG QUAN DỰ ÁN & TECH STACK BẮT BUỘC

- **Repository:** `https://github.com/shoppeplus/Management-Service-`
- **Kiến trúc tổng thể:** Modular Monolith (Backend) + Vertical Slice Architecture / Feature Slices (Frontend).
- **Nguyên tắc kế thừa:**
  - Kế thừa kiến trúc cốt lõi từ `business1` (Feature Slices, Strict TS, Dual-Mode Adapter, SQLite WAL ACID, Sổ cái kho WMS, mã hóa AES-256-GCM, Vitest suites).
  - Port có chọn lọc nghiệp vụ từ `business` (GHTK API, 63 tỉnh/thành, Webhook Facebook/TikTok, Order FSM) sang TypeScript chuẩn Adapter Pattern.

### Ma Trận Công Nghệ (Tech Stack)

| Tầng              | Công nghệ                                                     | Quy tắc bắt buộc đối với AI                                                                                    |
| :---------------- | :------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------- |
| **Frontend Core** | TypeScript 5.8+, React 19.x, Vite 6.x, React Router DOM v7    | **CẤM tuyệt đối `any`**. Bắt buộc `strict: true`. Hỗ trợ lazy-loading và nested routes.                        |
| **Styling & UI**  | Tailwind CSS v4 (`@tailwindcss/vite`), Lucide Icons, `fflate` | Không viết CSS global tùy tiện. Dùng Lucide Icons đồng bộ. Dùng `fflate` xuất PDF client-side.                 |
| **Backend Core**  | Node.js 22.12+ (LTS) ESM, Zod, Native HTTP                    | Tận dụng native `node:sqlite`, `crypto`, `--env-file`. **Validate 100% payload bằng Zod**. Không dùng Express. |
| **Database**      | SQLite (WAL mode - Dev), PostgreSQL (Staging/Prod)            | Sử dụng Append-Only SQL Migrations đánh số tuần tự (`001_name.sql`), chạy trong Transaction.                   |
| **Testing & QA**  | Vitest 4.x, React Testing Library, `jsdom`                    | Mọi hàm nghiệp vụ trong `domain.ts` và API mới đều phải có Unit/Integration test.                              |
| **Code Style**    | ESLint 9 (Flat Config), Prettier                              | Nháy đơn `'`, thụt lề **2 dấu cách**, **KHÔNG dấu chấm phẩy `;`**.                                             |

---

## 2. CẤU TRÚC THƯ MỤC & RANH GIỚI MODULE (ZERO-CONFLICT)

```text
Management-Service-/
├── .github/
│   ├── CODEOWNERS               # Phân quyền duyệt code tự động
│   └── workflows/ci.yml         # CI Pipeline: Lint -> Typecheck -> Test
├── docs/                        # Tài liệu kiến trúc, ERD & API Contract
├── var/                         # SQLite local (BẮT BUỘC nằm trong .gitignore - CẤM COMMIT)
├── server/                      # BACKEND TIER (Modular Monolith)
│   ├── index.mjs                # [CẤM SỬA] Server entry point
│   ├── http.mjs                 # [CẤM SỬA] Fast HTTP router & Auto Route Loader
│   ├── database.mjs             # Database connection, WAL, Transactions
│   ├── access-control.mjs       # RBAC & Token validation
│   ├── integration-settings.mjs # AES-256-GCM encrypted credentials manager
│   ├── migrations/              # Append-only SQL migrations (001_..., 015_...)
│   └── modules/                 # VÙNG LÀM VIỆC CỦA BACKEND DEV / AI
│       └── <feature>/           # routes.mjs, schema.mjs, service.mjs, repository.mjs
└── src/                         # FRONTEND TIER (Feature Slices)
    ├── App.tsx                  # [CẤM SỬA] Thin Shell: Auto-Discovery Router & Layout
    ├── types/                   # Shared DTOs & Contracts
    ├── i18n/                    # Đa ngôn ngữ (vi / en)
    ├── lib/                     # Utilities thuần (PDF, Crypto, Format VND)
    ├── components/              # Shared UI components dùng chung toàn app
    └── modules/                 # VÙNG LÀM VIỆC CỦA FRONTEND DEV / AI
        └── <feature>/
            ├── types.ts         # 1. Interface, Types, Enums
            ├── domain.ts        # 2. Nghiệp vụ thuần: State Machine, tính toán (KHÔNG React/DB)
            ├── service.ts       # 3. Điều phối API/Storage, quản lý Snapshot và Mutation
            ├── manifest.ts      # 4. Khai báo Route, Menu Item & Quyền truy cập tự động
            ├── ui/              # 5. React components nội bộ (<Feature>Page.tsx, components/)
            └── <feature>.test.ts# 6. Unit test & Component test
```

### 3 Quy Tắc "Thép" Chống Xung Đột Mã Nguồn

1. **Cấm Import Ngang:** `src/modules/A` **TUYỆT ĐỐI KHÔNG** import trực tiếp component hay file nội bộ từ `src/modules/B`. Giao tiếp chỉ được thực hiện thông qua `types.ts`, hàm Public Service được `export`, hoặc đưa UI dùng chung vào `src/components/`.
2. **Cấm Sửa File Lõi (Zero-Touch App Shell):**
   - **KHÔNG BAO GIỜ** chỉnh sửa `src/App.tsx`, `server/http.mjs`, `server/index.mjs`.
   - Thêm màn hình/route frontend mới: Chỉ khai báo trong `src/modules/<feature>/manifest.ts` (tự động nạp qua `import.meta.glob`).
   - Thêm API backend mới: Chỉ khai báo trong `server/modules/<feature>/*.routes.mjs`.
3. **Không Tạo "God Object":** Tách bạch rõ ràng logic thuần túy (`domain.ts`) với tầng gọi API/DB (`service.ts` / `repository.mjs`). Không viết file dịch vụ khổng lồ ôm đồm mọi thứ.

---

## 3. QUY CHUẨN DATABASE, BẢO MẬT & TOÀN VẸN DỮ LIỆU

### 3.1. Multi-Tenant & Bảo Mật Dữ Liệu

- **Cô lập `tenant_id`:** 100% bảng nghiệp vụ **BẮT BUỘC** có cột `tenant_id TEXT NOT NULL REFERENCES tenants(id)`.
- **Khóa & Index:** Khóa chính tổng hợp hoặc Unique Index phải luôn bao gồm `tenant_id` (VD: `PRIMARY KEY (tenant_id, id)` hoặc `UNIQUE(tenant_id, code)`).
- **Truy vấn SQL an toàn:** **CẤM TUYỆT ĐỐI** viết câu lệnh `SELECT`, `UPDATE`, `DELETE` thiếu điều kiện `WHERE tenant_id = ?` (lấy từ token xác thực).
- **Ràng buộc toàn vẹn:**
  - Dùng `CHECK(status IN (...))` cho mọi cột trạng thái/phân loại.
  - Dùng `FOREIGN KEY ... ON DELETE RESTRICT` để chống dữ liệu mồ côi.
  - Đánh index không phân biệt hoa thường cho trường tìm kiếm: `CREATE INDEX idx_name ON table(tenant_id, email COLLATE NOCASE)`.

### 3.2. Tiền Tệ, Kho Vận & Môi Trường

- **An toàn tiền tệ (Safe Integer VND):** Số tiền VNĐ và số lượng tồn kho **BẮT BUỘC** lưu dưới dạng số nguyên (`INTEGER`). **CẤM** dùng số thực (`REAL` / `FLOAT`).
- **Chống Race-Condition:** Mọi luồng nghiệp vụ kho (`Xác nhận đơn -> Giữ kho -> Xuất kho -> Hoàn kho`) phải bọc trong transaction nguyên tử: `BEGIN IMMEDIATE ... COMMIT`.
- **Sổ cái kho bất biến (Ledger-based Inventory):** Mọi biến động tồn kho phải ghi nhận 1 dòng mới vào `inventory_ledger` (`inbound`, `outbound`, `reserved`, `returned`). Chứng từ đã ghi sổ (`POSTED`) **không được phép sửa/xóa**; nếu sai phải tạo chứng từ bù trừ.
- **Secrets & Local DB:** Không bao giờ hardcode API Key/Token. File `.env` và `var/*.sqlite` không được commit.

### 3.3. Quản Lý Migration (Append-Only)

- **TUYỆT ĐỐI KHÔNG** chỉnh sửa hoặc xóa các file migration đã tồn tại/đã merge vào `develop` hoặc `main`.
- Mọi thay đổi schema phải tạo file mới với số thứ tự kế tiếp (VD: `016_alter_orders_add_discount.sql`).

---

## 4. CHIẾN LƯỢC MỞ RỘNG & DUAL-MODE

1. **Adapter Pattern cho Tích hợp Bên Ngoài:**
   - Không gọi trực tiếp API của GHTK, GHN, Shopee, Facebook, TikTok bên trong luồng xử lý đơn hàng cốt lõi.
   - Phải thiết kế thông qua Interface chuẩn (VD: `LogisticsCarrierAdapter` tại `src/modules/logistics/types.ts`).
2. **Mở rộng linh hoạt:**
   - Dùng cột `metadata_json TEXT NOT NULL DEFAULT '{}'` cho các bảng lõi (`orders`, `items`, `customers`) để lưu dữ liệu đặc thù từng sàn TMĐT.
   - Dùng Feature Flag qua `tenants.config_json` cho tính năng thử nghiệm.
3. **Quy Tắc Cốt Tử Khi Vận Hành Dual-Mode (Demo Mode vs. Live API Mode):**
   - Khi hệ thống đang chạy ở **Live Mode**, nếu API Backend gặp lỗi (`401`, `500`, mất mạng...), ứng dụng **BẮT BUỘC** hiển thị thông báo lỗi rõ ràng cho người dùng.
   - **TUYỆT ĐỐI CẤM** tự động fallback ngầm về dữ liệu Demo trong `localStorage` (gây sai lệch nghiêm trọng dữ liệu đơn hàng và tồn kho thật).

---

## 5. QUY TRÌNH GIT, COMMIT & CHECKLIST TRƯỚC KHI HOÀN THÀNH TASK

### 5.1. Quy Ước Git & Pull Request

- **Nhánh:** `main` (Production), `develop` (Staging), `feat/<domain>-<task>`, `fix/<domain>-<bug>`. Cấm push trực tiếp lên `main` và `develop`.
- **Kích thước PR:** Tối đa **400 LOC** (chia nhỏ thành PR Schema/Domain -> PR API -> PR UI).
- **Chiến lược Merge:** `Squash and Merge` vào `develop`. Giải quyết conflict bằng VS Code/Cursor 3-Way Merge Editor sau khi chạy `git rebase origin/develop`.
- **Conventional Commits:** `<type>(<scope>): <description>`
  - _Ví dụ:_ `feat(logistics): add GHTK fee calculation adapter`, `fix(orders): prevent duplicate quotation conversion`.

### 5.2. Checklist 8 Điểm Bắt Buộc (AI Tự Kiểm Tra Trước Khi Trả Kết Quả)

Trước khi kết thúc bất kỳ nhiệm vụ viết code nào, AI phải tự xác nhận 8 tiêu chí sau:

- [ ] **1. Ranh giới module:** Code chỉ nằm trong thư mục module được chỉ định (`src/modules/<feature>` hoặc `server/modules/<feature>`). Không import chéo trái phép.
- [ ] **2. Bảo vệ App Shell:** Không chạm vào `src/App.tsx`, `server/http.mjs`, `server/index.mjs`.
- [ ] **3. An toàn Repo:** Không chứa API Key cứng, không đụng chạm file `.env` hay `*.sqlite`.
- [ ] **4. Bảo mật Tenant:** 100% câu lệnh SQL có điều kiện lọc `tenant_id`.
- [ ] **5. Kiểu dữ liệu & Style:** Tiền VNĐ & tồn kho dùng `INTEGER`; TypeScript không dùng `any`; format đúng chuẩn Prettier (nháy đơn `'`, 2 spaces, không `;`).
- [ ] **6. Dual-Mode an toàn:** Không viết logic tự động fallback ngầm sang dữ liệu giả khi Live API lỗi.
- [ ] **7. Cổng kiểm thử CI:** Đảm bảo code vượt qua `npm run typecheck`, `npm run lint`, `npm run format:check` và `npm test`.
- [ ] **8. Tiêu chuẩn PR & Test:** Đã viết Unit Test cho logic mới trong `domain.ts` / backend service và gợi ý commit message đúng chuẩn Conventional Commits.
