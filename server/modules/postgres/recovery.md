# Kiểm thử phục hồi PostgreSQL và an toàn tồn kho · 17/12/2026

[Bài thử](./recovery.test.mjs) tự tạo một cụm PostgreSQL tạm trên loopback,
dùng một doanh nghiệp giả, 10.000 SKU, 50.000 đơn và 100.000 dòng sổ kho.
[Công cụ tạo cụm](./recovery-cluster.mjs) chỉ dùng thư mục tạm riêng. Sau
khi kiểm tra, công cụ dừng cụm và xóa dữ liệu thử cùng tệp sao lưu.

## Chạy lại

Cần `tar` trong PATH và thư mục chứa `initdb`, `pg_ctl` và `postgres`.
Đặt `SMARTSALES_PG_BIN` trỏ tới thư mục đó. Ví dụ cho PowerShell với
bộ PostgreSQL 17 đã dùng trên máy thử nghiệm.

```powershell
$env:SMARTSALES_PG_BIN="$env:TEMP/smartpg1612/node_modules/@embedded-postgres/windows-x64/native/bin"
npm.cmd test -- server/modules/postgres/recovery.test.mjs --maxWorkers=1 --hookTimeout=90000 --reporter=verbose
```

## Kết quả trên PostgreSQL 17.12 local

| Phép thử                                                  | Kết quả                                                                    |
| --------------------------------------------------------- | -------------------------------------------------------------------------- |
| Dừng sạch, lưu toàn bộ thư mục dữ liệu và tính SHA-256    | 852.851.712 byte trong 6,579 giây                                          |
| Cung cấp SHA-256 sai                                      | Từ chối trước khi giải nén                                                 |
| Kiểm tra SHA-256, giải nén sang thư mục mới và khởi động  | 3,133 giây đến khi PostgreSQL sẵn sàng                                     |
| So sánh dữ liệu trước và sau phục hồi                     | Khớp số dòng và SHA-256 nội dung trên 15 bảng                              |
| Gây lỗi ràng buộc sau thao tác xuất trong cùng giao dịch  | Lỗi 23514, cả 15 bảng giữ nguyên                                           |
| Ngắt phiên ngay trước commit                              | 100.000 dòng sổ, vẫn giữ 6 sản phẩm, không lưu mã chống trùng của lần xuất |
| Thử lại rồi ngắt phiên sau commit, trước khi tải màn hình | Lỗi 503, thử lại cùng mã trả đúng phiếu cũ, chỉ thêm 1 phiếu và 3 dòng sổ  |

Tại cả bốn mốc đối soát, 10.000 số dư khớp với số lượng và giá trị trên sổ,
số lượng còn lại của các lô và lượng giữ hàng. Kết thúc có 100.003 dòng sổ,
không còn hàng giữ. Thời gian khởi động chưa bao gồm đối soát nghiệp vụ.

Đây là sao lưu vật lý ngoại tuyến trên cùng máy. Chưa kiểm thử sao lưu
trực tuyến, phục hồi đến một thời điểm hoặc lỗi mạng kéo dài. Sau khi ngắt
phiên PostgreSQL thật bằng `pg_terminate_backend`, bài thử dùng kết nối còn
hoạt động hoặc kết nối mới để thử lại. Chưa kiểm tra API tự kết nối lại.
