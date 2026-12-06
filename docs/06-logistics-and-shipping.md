# 06. Vận Chuyển & Vận Đơn (Logistics & Carrier Adapter)

## 1. Tổng quan chức năng

Quản lý vận đơn gắn với từng đơn hàng, theo dõi hành trình giao nhận (tracking events), chuyển trạng thái vận đơn theo FSM (`ready → in_transit → delivered / exception / returned / cancelled`) và ước tính cước vận chuyển thông qua chuẩn **Adapter Pattern** (`LogisticsCarrierAdapter`), tách biệt DTO dùng chung tại `src/types/logistics.ts` để không tạo phụ thuộc vòng với `operations`.

## 2. Sơ đồ luồng dữ liệu (Frontend → Backend)

```mermaid
flowchart TD
  subgraph FE["Frontend (src/modules/logistics & operations)"]
    UI["LogisticsPage.tsx (Danh sách vận đơn & hành trình)"]
    ADAPT["logistics/service.ts (LogisticsCarrierAdapter & Fee Quote)"]
    DTO["src/types/logistics.ts (CarrierId, ShipmentStatus)"]
    SVC["operations/service.ts (OperationsProvider Context)"]
    UI --> ADAPT
    UI --> SVC
    ADAPT --> DTO
    SVC --> DTO
  end

  subgraph ROUTES["Auto-Loaded Backend Route"]
    R1["server/modules/business/business.routes.mjs"]
  end

  subgraph BE["Backend Business Service"]
    BIZ["server/modules/business/service.mjs (createShipment, advanceShipment)"]
  end

  subgraph DB["SQLite WAL"]
    T1[("operations_shipments")]
    T2[("operations_tracking_events")]
    T3[("operations_orders - Cập nhật trạng thái giao, không tự đánh dấu đã thu tiền")]
  end

  SVC -->|"POST /api/v1/operations/shipments"| R1
  SVC -->|"POST /api/v1/operations/shipments/:id/events"| R1
  R1 --> BIZ
  BIZ --> T1
  BIZ --> T2
  BIZ --> T3
```

## 3. Thành phần tham gia

| Tầng                        | File chính                                                                                                      | Trách nhiệm                                                                            |
| :-------------------------- | :-------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------- |
| **Shared DTOs**             | `src/types/logistics.ts`                                                                                        | Định nghĩa `CarrierId`, `ShipmentStatus` dùng chung cho cả `logistics` và `operations` |
| **Frontend UI & Adapter**   | `src/modules/logistics/LogisticsPage.tsx`, `src/modules/logistics/types.ts`, `src/modules/logistics/service.ts` | Màn hình quản lý vận đơn, interface `LogisticsCarrierAdapter` và bộ tính cước Demo     |
| **Frontend Service**        | `src/modules/operations/service.ts`                                                                             | Gửi lệnh tạo vận đơn và cập nhật sự kiện vận chuyển                                    |
| **Backend Route & Service** | `server/modules/business/business.routes.mjs`, `server/modules/business/service.mjs`                            | Kiểm tra ràng buộc 1 đơn tối đa 1 vận đơn đang hoạt động, ghi nhận tracking events     |

## 4. Hợp đồng API chính

| Method | Endpoint                                  | Mô tả                                                   |
| :----- | :---------------------------------------- | :------------------------------------------------------ |
| `GET`  | `/api/v1/operations`                      | Tải danh sách vận đơn kèm lịch sử hành trình của tenant |
| `POST` | `/api/v1/operations/shipments`            | Tạo vận đơn cho đơn hàng hợp lệ                         |
| `POST` | `/api/v1/operations/shipments/:id/events` | Chuyển trạng thái vận đơn và thêm mốc tracking mới      |

## 5. Quy tắc nghiệp vụ & toàn vẹn cốt lõi

- Mỗi đơn hàng chỉ có tối đa **một vận đơn chưa hủy** tại cùng thời điểm.
- Ghi nhận tiến trình giao hàng (`delivered`) **không tự động đánh dấu thanh toán `paid`** (tránh sai lệch đối soát COD).
- Mọi hãng vận chuyển thực (GHTK, GHN...) mở rộng sau này phải cài đặt qua interface `LogisticsCarrierAdapter` thay vì gọi trực tiếp trong luồng đơn hàng.
