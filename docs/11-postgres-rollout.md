# Triển khai bốn giai đoạn sửa P1

Triển khai theo thứ tự dưới đây. Hãy dừng ở từng giai đoạn nếu tiêu chí kiểm tra chưa đạt. Dùng dữ liệu giả hoặc bản sao đã ẩn danh khi diễn tập.

## 1. Quản trị và migration SQLite · P1.5, P1.6

- Cập nhật script quản trị trước khi phát hành. Các lệnh sau dùng ID doanh nghiệp đã đối chiếu với người quản lý. Truyền token bằng biến môi trường bí mật `INVENTORY_BOOTSTRAP_TOKEN` khi cấp hoặc thu hồi. Không ghi token vào lịch sử lệnh.
- Chạy thử sai tenant trên dữ liệu giả. Phải báo lỗi, giữ nguyên tài khoản và phiên. Cập nhật mọi tác vụ định kỳ còn dùng cú pháp cũ.
- Với SQLite, nếu kiểm tra khóa ngoại thất bại, giữ bản sao và dừng nâng cấp. Migration đang thực thi sẽ rollback cùng checksum. Lỗi từ một phiên bản đã commit trước đây cần phục hồi từ bản tốt hoặc sửa dữ liệu có đối soát. Không bỏ kiểm tra hoặc sửa lịch sử migration.

```text
npm run inventory:admin -- disable-user <tenantId> <userId>
npm run inventory:admin -- issue-token <tenantId> <userId>
npm run inventory:admin -- revoke-token <tenantId>
```

## 2. Duyệt lô và xuất kho · P1.2

Admin mặc định được duyệt lô, quyền ghi sổ trực tiếp vẫn tách riêng. Từ chối rõ ràng quyền duyệt hoặc ghi sổ sẽ chặn duyệt và từ chối lô. Vai trò khác phải có đủ hai quyền. Nếu một thao tác trong lô bị thu hồi, cả lô phải rollback. Đối chiếu trạng thái lô, SKU, số dư, ledger và khóa chống lặp. Kiểm tra cả danh sách xuất trên giao diện và API theo quyền có hiệu lực.

## 3. Kênh bán hàng · P1.3, P1.4

- Quy ước mỗi Facebook Page chỉ gắn với một doanh nghiệp khi kết nối mới qua ứng dụng. HTTP 409 yêu cầu xác nhận chủ sở hữu. Liên kết cũ được giữ nguyên. Chặn ghi trực tiếp ngoài ứng dụng vì khóa bảng cũ vẫn theo tenant.
- Webhook chứa tin nhắn có nhiều chủ trả 503 và ghi mã tham chiếu đã băm. Kiểm tra quyền sở hữu, gỡ liên kết thừa đã xác minh, đồng bộ lại Page và đối chiếu tin theo mã nhà cung cấp. Không dựa hoàn toàn vào việc nhà cung cấp gửi lại. Sự kiện chỉ có metadata mơ hồ vẫn trả 202.
- Kiểm tra hai luồng đổi mã và đổi token Facebook bằng POST trên ứng dụng thử nghiệm trước khi phát hành. Kiểm tra timeout và từ chối chuyển hướng.
- Một số yêu cầu TikTok Shop, Shopee và Lazada vẫn có tham số xác thực trên URL. Với proxy, APM và log truy vết, chỉ cho phép tên dịch vụ, đường dẫn bỏ query, trạng thái và mã tham chiếu. Loại cả header, body và lỗi gốc. Dùng chuỗi giả kiểm tra log khi thành công và lỗi. Nếu có dấu vết bí mật thật, hạn chế truy cập và xoay khóa bị ảnh hưởng.

## 4. PostgreSQL · P1.1

### Cấu hình và diễn tập

- Local và test mặc định dùng SQLite. Staging và production yêu cầu `DATABASE_URL` trỏ tới PostgreSQL, bỏ `ALLOW_SQLITE_IN_PRODUCTION`. Áp dụng cùng cấu hình cho API, webhook và CLI. Compose cần máy chủ PostgreSQL bên ngoài. Giữ nguyên volume SQLite cũ.
- Mốc thử nghiệm là PostgreSQL 17 với cơ sở dữ liệu riêng, schema mặc định trống, tài khoản có quyền tạo bảng, hàm và trigger. Dùng URL có tên database, TLS xác thực máy chủ ngoài loopback. Chỉ tùy chọn `sslmode=verify-full` được chấp nhận. Giữ nguyên khóa mã hóa ứng dụng qua kho bí mật.
- Chạy `npm test -- server/postgres.test.mjs` với `SMARTSALES_TEST_POSTGRES_URL` trỏ tới database điều phối tạm trên loopback, tên dạng `smartsales_test_<chuỗi chữ thường và số>`, không tham số URL. Chỉ dùng tài khoản có quyền `CREATEDB` trên cụm kiểm thử riêng. Mỗi ca tạo và dọn database riêng để cô lập cả khóa ghi. Các tiến trình có thể dùng chung URL điều phối. Thiếu biến này, các ca tích hợp PostgreSQL trong tệp sẽ được bỏ qua.
- Job `postgres` chạy đồng thời hai tiến trình Vitest trên PostgreSQL 17, yêu cầu cả hai thành công rồi kiểm tra khôi phục trên database trống riêng qua `SMARTSALES_TEST_RESTORE_URL`.
- SQLite 049–053 chuyển 40 khóa nghiệp vụ sang khóa ghép theo tenant và ràng buộc OAuth với đúng người dùng của doanh nghiệp. Dừng ghi, sao lưu và dự trù dung lượng cho bản sao bảng, chỉ mục và WAL. Diễn tập trên bản sao trước khi nâng cấp. Đối chiếu số dòng theo tenant và chạy `PRAGMA integrity_check` cùng `PRAGMA foreign_key_check` trước khi mở lại dịch vụ. Nếu phát hiện liên kết OAuth sai tenant, dừng và đối soát trước khi chạy lại.
- Giữ khóa toàn cục cho hash token, hai hash OAuth, ID sự kiện đăng nhập chưa xác định tenant và bốn số thứ tự tự tăng của sổ kho, nhật ký kiểm toán, sự kiện AI và xuất serial. Email đăng nhập và bot Telegram đang kết nối vẫn phải duy nhất trên hệ thống.
- SQLite 048 tương ứng PostgreSQL 010–011 cho lịch sử giữ hàng. Nâng cấp nguồn SQLite trước khi tạo bản sao chuyển đổi. Khi nhập vào PostgreSQL trống, công cụ chuẩn bị cột ở 010 trước khi sao chép và kiểm tra khóa ngoại ở 011. Không sửa migration cũ.
- Dòng `reservation_opening` ghi phần còn giữ tại thời điểm nâng cấp, với người tạo yêu cầu gốc. Không dựng lại các lần nhả đã kết thúc. Mỗi lần giữ, nhả, hết hạn hoặc sử dụng hàng giữ đều có `reservation_id`, `reserved_delta` và tổng `reserved_after` theo doanh nghiệp, kho, vị trí và SKU. Các dòng này có lượng vật lý và giá trị thay đổi bằng 0. Khi xuất, dòng `issue` ghi giảm tồn vật lý riêng.
- Chỉ định danh trước đăng nhập và ràng buộc sở hữu duy nhất kế thừa phạm vi toàn hệ thống, gồm email đăng nhập, hash token, trạng thái OAuth và bot Telegram đang kết nối. Sự kiện đăng nhập có thể thiếu tenant trước khi nhận diện. Không dùng các định danh này thay cho tenant khi đọc hoặc ghi nghiệp vụ.

### Chuyển từ SQLite

1. Dừng mọi nguồn ghi, gồm API, webhook và tác vụ nền. Tạo bản sao nhất quán bằng công cụ backup SQLite có xử lý WAL. Kiểm tra phục hồi trên môi trường riêng. Đối chiếu danh sách tất cả tenant cần chuyển.
2. Dùng database đích **trống trước lần khởi động API đầu tiên**. Nếu khởi động trước, migration sẽ tạo schema và công cụ sẽ từ chối nhập. Đặt `DATABASE_URL` trong môi trường tiến trình và chạy một lần cho toàn bộ danh sách.

```text
node --experimental-sqlite server/modules/postgres/restore.mjs <bản-sao-ngoại-tuyến> <tenantId-1> <tenantId-2>
```

3. Công cụ đọc nguồn ở chế độ chỉ đọc. Nó kiểm tra checksum đến SQLite 053, khóa ngoại, tenant, từng giá trị sao chép, số dòng và tổng lượng vật lý, lượng giữ và giá trị ledger so với số dư theo tenant, kho, vị trí và SKU. Lỗi sẽ hủy transaction đích. Chỉ chuyển tenant được liệt kê. Phiên, token truy cập, trạng thái OAuth đang chờ và sự kiện đăng nhập chưa nhận diện tenant được loại trừ. Đăng nhập lại, cấp lại token cần thiết và khởi động lại các luồng OAuth dang dở.
4. Đối chiếu danh sách tenant, đơn mở, hàng giữ, lô, serial, hạn bảo hành, công nợ và chứng từ. Không chấp nhận chênh lệch chưa giải thích. Thử nhập, xuất, trả và gửi lặp trên bản diễn tập. Đo thời gian chuyển, độ trễ và tranh chấp với tải đại diện.
5. Chỉ mở một nguồn ghi sau nghiệm thu. Trước khi có ghi mới có thể dừng bản mới và khởi động bản cũ trên nguồn đã đóng băng. Sau khi có ghi mới, dừng ghi, sao lưu PostgreSQL, đối soát và chuyển đủ phần phát sinh trước khi quay lại. Chưa có công cụ tự động chuyển ngược.

### Giới hạn cần theo dõi

Adapter giữ giao diện đồng bộ, mỗi handle dùng một kết nối riêng qua worker. Luồng Node chính chờ kết quả từng câu SQL. Các transaction ghi qua `BEGIN IMMEDIATE` dùng chung khóa advisory trên database. Kiểm tra độ trễ, timeout và khả năng phục hồi khi đứt kết nối. Nếu kết quả commit chưa rõ, đối chiếu theo khóa chống lặp trước khi gửi lại. Cần thử riêng SQL động và các tích hợp thật. Không coi việc dịch cú pháp SQL là chứng nhận tương đương toàn bộ hai hệ quản trị.
