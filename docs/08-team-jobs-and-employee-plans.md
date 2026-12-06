# 08. Phân Cấp Đội Nhóm, Giao Việc & Kế Hoạch Nhân Sự (Team Jobs, Leader Plans & Employee Overview)

## 1. Tổng quan chức năng

Vận hành mô hình phân cấp 3 tầng **F0 (Owner/Admin) → F1 (Leader/Manager) → F2 (Member/Staff)**:

- **Team & Scopes (`team-jobs`):** Gán nhân viên vào 1 Leader duy nhất, phân vùng danh mục sản phẩm (`user_product_scopes`) và giao việc/theo dõi tiến độ (`work_jobs`).
- **Leader Plans & Employee Overview (`leader-plans`, `employee-overview`):** Leader lập kế hoạch tháng/tuần, gắn công việc vào kế hoạch, theo dõi deadline, chu kỳ hoàn thành và báo cáo hiệu suất theo nhân viên (Admin xem toàn công ty ở chế độ chỉ đọc).

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (Team Jobs, Leader Plans & Employee Overview)"]
    UI1["TeamJobsPage.tsx (Phân nhóm, phạm vi danh mục & giao việc)"]
    UI2["LeaderPlansPage.tsx & AdminLeaderPlanReportPage.tsx (Kế hoạch tháng/tuần)"]
    UI3["EmployeeOverviewPage.tsx, AdminEmployeeOverviewPage.tsx & EmployeeProfilePage.tsx"]
    SVC1["src/modules/team-jobs/service.ts"]
    SVC2["src/modules/employee-overview/service.ts"]
    UI1 --> SVC1
    UI2 --> SVC2
    UI3 --> SVC2
  end

  subgraph ROUTES["Auto-Loaded Backend Routes (WeakMap Cached)"]
    R1["server/modules/team-jobs/team-jobs.routes.mjs (/api/v1/team/..., /api/v1/jobs/...)"]
    R2["server/modules/employee-overview/employee-overview.routes.mjs (/api/v1/employee-overview/...)"]
    R3["server/modules/business/team-operations.routes.mjs (/api/v1/operations/team-snapshot)"]
  end

  subgraph BE["Backend Services & Repositories"]
    TJ["server/modules/team-jobs/service.mjs & repository.mjs (Zod Schema)"]
    EO["server/modules/employee-overview/service.mjs, repository.mjs & plan-repository.mjs"]
    SCOPE["server/access-control.mjs (getUserDataScope, canAccessCategoryScope)"]
    TJ --> SCOPE
    EO --> SCOPE
  end

  subgraph DB["SQLite WAL"]
    T1[("user_assignments - 1 Member ≤ 1 Leader")]
    T2[("user_product_scopes")]
    T3[("work_jobs")]
    T4[("employee_plans & employee_plan_jobs")]
  end

  SVC1 --> R1
  SVC2 --> R2
  R1 --> TJ
  R2 --> EO
  TJ --> T1
  TJ --> T2
  TJ --> T3
  EO --> T3
  EO --> T4
```

## 3. Thành phần tham gia

| Tầng                          | File chính                                                                                                                                  | Trách nhiệm                                                                                |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ | :----------------------------------------------------------------------------------------- |
| **Frontend UI**               | `src/modules/team-jobs/ui/TeamJobsPage.tsx`, `src/modules/leader-plans/ui/*`, `src/modules/employee-overview/ui/*`                          | Giao diện phân công đội nhóm, quản lý kế hoạch tháng/tuần và phân tích hiệu suất nhân viên |
| **Frontend Domain & Service** | `src/modules/team-jobs/{domain,service}.ts`, `src/modules/leader-plans/domain.ts`, `src/modules/employee-overview/{performance,service}.ts` | Tính chỉ số tiến độ, tỷ lệ đúng hạn, gọi REST API                                          |
| **Backend Routes**            | `team-jobs.routes.mjs`, `employee-overview.routes.mjs`, `team-operations.routes.mjs`                                                        | Auto-loaded routes kèm early-return URL và cache service theo `WeakMap(db)`                |
| **Backend Services**          | `server/modules/team-jobs/*`, `server/modules/employee-overview/*`                                                                          | Kiểm tra chặt phân cấp F0/F1/F2, validate lịch kế hoạch bằng Zod, tổng hợp hiệu suất       |

## 4. Hợp đồng API chính

| Method                  | Endpoint                                 | Quyền                              | Mô tả                                            |
| :---------------------- | :--------------------------------------- | :--------------------------------- | :----------------------------------------------- |
| `GET`                   | `/api/v1/team/scope`                     | Authenticated                      | Trả phạm vi dữ liệu (nhóm + danh mục) của actor  |
| `GET/POST/DELETE`       | `/api/v1/team/assignments`               | F0 (`team.manage`)                 | Xem, gán hoặc gỡ Member khỏi Leader              |
| `GET/PUT`               | `/api/v1/team/users/:id/scopes`          | F0 / F1                            | Xem và cập nhật phạm vi danh mục sản phẩm        |
| `GET/POST/PATCH`        | `/api/v1/jobs`                           | `jobs.read` / `assign` / `execute` | Quản lý danh sách và thực thi công việc          |
| `GET`                   | `/api/v1/employee-overview`              | F0 / F1                            | Tổng quan hiệu suất nhân sự theo kỳ (tháng/tuần) |
| `POST/GET/PATCH/DELETE` | `/api/v1/employee-overview/plans/*`      | Leader (Admin read-only)           | Quản lý kế hoạch tháng/tuần và gắn `work_jobs`   |
| `GET`                   | `/api/v1/employee-overview/plans/report` | F0 / F1                            | Báo cáo tổng hợp kết quả thực hiện kế hoạch      |

## 5. Quy tắc nghiệp vụ & toàn vẹn cốt lõi

- Mỗi nhân sự F2 chỉ thuộc **tối đa 1 Leader F1** và không được tự gán mình làm Leader (ràng buộc ngay ở tầng SQLite).
- Mỗi `work_job` chỉ được gắn vào **1 kế hoạch duy nhất**; không cho xóa kế hoạch đang chứa công việc hoặc kế hoạch con.
- Leader chỉ xem/ghi được nhóm và phạm vi danh mục của mình; Admin xem toàn tenant ở chế độ chỉ đọc đối với kế hoạch của Leader.
