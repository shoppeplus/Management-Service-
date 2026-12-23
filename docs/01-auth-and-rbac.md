# 01. Xác Thực, Tài Khoản & Phân Quyền (Auth, Accounts & RBAC)

## 1. Tổng quan chức năng

Quản lý vòng đời đăng ký doanh nghiệp (tenant), đăng nhập/đăng xuất, phiên làm việc (HTTP-only Cookie & Bearer Token), đổi/đặt lại mật khẩu, chống brute-force (khóa sau 5 lần sai), quản lý nhân sự và phân quyền đa cấp **F0 (Owner/Admin) → F1 (Manager/Leader) → F2 (Staff/Accountant/Warehouse)** kèm ghi đè quyền theo từng nhân sự (`user_permission_overrides`).

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (React 19 + TS)"]
    UI1["InventoryAuthPage.tsx (Đăng nhập / Đăng ký)"]
    UI2["EmployeeManagement.tsx (Quản lý nhân sự & quyền)"]
    SVC["authSession.ts / inventory/service.ts"]
    UI1 --> SVC
    UI2 --> SVC
  end

  subgraph API["HTTP Router & Middleware (server/http.mjs)"]
    RL["Rate Limiter (10 req/phút/IP) & Origin Check"]
    AUTH["authenticate() (Cookie / Bearer SHA-256 hash)"]
    LOGOUT["POST /api/v1/auth/logout & DELETE /session (Thu hồi Cookie + Bearer)"]
    ENDPOINTS["/api/v1/auth/register, /login, /me, /password, /users/..., /permissions, /login-events"]
    RL --> ENDPOINTS
    AUTH --> ENDPOINTS
  end

  subgraph BE["Backend Services & RBAC"]
    ACC["server/modules/accounts/service.mjs (scrypt + timingSafeEqual + Lockout)"]
    RBAC["server/access-control.mjs (DEFAULT_ROLE_PERMISSIONS + Overrides)"]
    ACC --> RBAC
  end

  subgraph DB["SQLite WAL (BEGIN IMMEDIATE)"]
    T1[("tenants & users")]
    T2[("account_credentials & access_tokens")]
    T3[("user_permission_overrides")]
    T4[("login_events & audit_events")]
  end

  SVC -->|"HTTPS JSON + Credentials"| RL
  SVC -->|"Cookie / Bearer"| AUTH
  SVC -->|"Logout"| LOGOUT
  ENDPOINTS --> ACC
  LOGOUT --> T2
  ACC --> T1
  ACC --> T2
  ACC --> T3
  ACC --> T4
```

## 3. Thành phần tham gia

| Tầng                 | File chính                                                                                   | Trách nhiệm                                                                        |
| :------------------- | :------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| **Frontend UI**      | `src/modules/inventory/InventoryAuthPage.tsx`, `src/modules/admin/ui/EmployeeManagement.tsx` | Form đăng ký/đăng nhập, danh sách nhân sự, gán vai trò & ghi đè quyền              |
| **Frontend Service** | `src/services/authSession.ts`, `src/modules/inventory/service.ts`                            | Gọi API auth, phát sự kiện hết phiên `401`                                         |
| **HTTP Router**      | `server/http.mjs`                                                                            | Rate limit đăng nhập, cấp/thu hồi session cookie & Bearer token, kiểm tra `Origin` |
| **Backend Service**  | `server/modules/accounts/service.mjs`, `server/access-control.mjs`                           | Hash mật khẩu `scrypt`, khóa brute-force, tính tập quyền hiệu lực theo tenant      |

## 4. Hợp đồng API chính

| Method     | Endpoint                             | Quyền                                  | Mô tả                                                             |
| :--------- | :----------------------------------- | :------------------------------------- | :---------------------------------------------------------------- |
| `POST`     | `/api/v1/auth/register`              | Public (tắt được qua env)              | Tạo `tenant`, `owner`, kho mặc định và cấp session                |
| `POST`     | `/api/v1/auth/login`                 | Public                                 | Xác thực email/mật khẩu, ghi `login_events`, cấp HTTP-only cookie |
| `POST`     | `/api/v1/auth/logout`                | Session / Bearer                       | Thu hồi cả Cookie token và Bearer token trong `access_tokens`     |
| `GET`      | `/api/v1/auth/me`                    | Authenticated                          | Trả thông tin actor, tenant, vai trò và danh sách quyền hiệu lực  |
| `POST`     | `/api/v1/auth/password`              | Authenticated                          | Đổi mật khẩu và thu hồi toàn bộ phiên cũ                          |
| `GET/POST` | `/api/v1/auth/users`                 | Owner / Admin (`account.users.manage`) | Xem danh sách và tạo nhân sự trong cùng tenant                    |
| `PATCH`    | `/api/v1/auth/users/:id/permissions` | Owner / Admin (`account.users.manage`) | Ghi đè quyền trong tenant và thu hồi mọi phiên của người được sửa |
| `GET`      | `/api/v1/auth/users/:id/activity`    | Owner / Admin (F0)                     | Nhật ký hoạt động theo nhân sự                                    |

Không được tự sửa quyền hoặc sửa Owner. Admin không thể sửa Admin khác. Manager, Staff và Viewer bị từ chối. Giá trị null khôi phục quyền kế thừa.

## 5. Quy tắc bảo mật & toàn vẹn cốt lõi

- Mật khẩu hash bằng `scrypt` (`N=32768, r=8, p=1`) với 16-byte salt ngẫu nhiên, so sánh `timingSafeEqual` và thực hiện dummy derivation khi email không tồn tại.
- Khóa tài khoản tự động sau 5 lần đăng nhập sai; chỉ cấp F0 mới có quyền mở khóa.
- Mọi truy vấn dữ liệu bắt buộc lọc theo `actor.tenantId` lấy từ token xác thực, không nhận `tenantId` từ client.
