# Diễn tập trước khi triển khai SmartSales lên staging · 17/12/2026

**Trạng thái hiện tại** — Đã kiểm tra local. Chưa xác định được máy chủ staging.
Chưa nghiệm thu để phát hành production.

## Kết nối từ Windows với database staging riêng và dữ liệu giả

Nếu chưa có máy chủ, tạo một VPS Linux riêng trong tài khoản cloud của
doanh nghiệp hoặc nhờ quản trị viên cấp máy staging. Ví dụ dưới đây dùng
Ubuntu, một tài khoản triển khai có quyền cài dịch vụ và SSH bằng khóa.
Nếu đã có máy, mở trang quản trị VPS để xem IP hoặc hostname, cổng SSH
và tên người dùng. Hỏi quản trị viên về VPN nếu là máy nội bộ.

Nếu đã có khóa phù hợp, dùng lại đường dẫn khóa đó và bỏ qua bước tạo.
Máy Windows này có sẵn OpenSSH. Chạy trong PowerShell để tạo khóa riêng
cho staging, nhập cụm mật khẩu khi được hỏi và chỉ sao chép tệp công khai.

```powershell
$key = "$HOME\.ssh\smartsales_staging"
New-Item -ItemType Directory -Force "$HOME\.ssh" | Out-Null
if ((Test-Path $key) -or (Test-Path "$key.pub")) { throw 'Khóa đã tồn tại' }
ssh-keygen.exe -t ed25519 -f $key -C smartsales-staging
Get-Content -LiteralPath "$key.pub"
```

Đưa dòng bắt đầu bằng `ssh-ed25519` vào mục SSH Keys khi tạo VPS, hoặc nhờ
quản trị viên thêm vào `~/.ssh/authorized_keys` của tài khoản triển khai
trên máy có sẵn. Giữ tệp không có đuôi `.pub` trên máy của bạn.
Xem [OpenSSH cho Windows](https://learn.microsoft.com/en-us/windows-server/administration/openssh/openssh_keymanagement)
và [OpenSSH trên Ubuntu](https://documentation.ubuntu.com/server/how-to/security/openssh-server/).

Kiểm tra đăng nhập sau khi thay tên người dùng, máy chủ và cổng bằng
thông tin thật. Nếu được hỏi về khóa máy chủ, đối chiếu dấu vân tay
với bảng điều khiển VPS hoặc quản trị viên trước khi xác nhận.

```powershell
ssh.exe -i "$HOME\.ssh\smartsales_staging" -p 22 deploy@staging.example.com "hostname && whoami"
```

Nếu có tên miền, tạo bản ghi DNS cho tên miền con staging trỏ về máy
thử. Nếu chưa có, ghi rõ điều đó để lên phương án truy cập nội bộ.
Cung cấp tên máy hoặc IP, cổng SSH, tên tài khoản và URL mong muốn.
Không gửi khóa riêng, mật khẩu, token hoặc chuỗi kết nối chứa bí mật.
Tạo database mới `smartsales_staging` và chỉ dùng tài khoản, đơn hàng
và kho giả. Bỏ qua bước nhập SQLite cũ trong trường hợp này.

## Bằng chứng local

- TypeScript và bản build Vite ở chế độ `live` đã đạt. Dùng Node 25.2.1 trên
  Windows. Dockerfile của dự án dùng Node 22.12 trên Alpine, cần chạy lại với image thật.
- [Bài thử HTTP](./staging.test.mjs) tạo PostgreSQL tạm, hai doanh nghiệp,
  bốn phiên và tiến trình API từ `server/index.mjs`. Dùng `NODE_ENV=production`
  theo cấu hình Compose để kiểm tra cờ Secure của cookie. Toàn bộ kết nối
  chạy trên loopback. Bài thử này không nhận URL của máy chủ ngoài.
- 19 ca đạt. Đã kiểm tra đăng nhập, giới hạn Origin, quyền ghi, phạm vi nhóm,
  nhập 8, giữ 3, xuất 3, nhận trả 1, tồn cuối 6, giá trị 6.000 đồng, gửi lại
  lệnh, xuất sổ và đọc 13 màn hình kho. Đã tạo khách hàng, phiếu hỗ trợ,
  ghi bút toán, kiểm tra cân đối và lọc nhật ký theo tài khoản. Các ca đọc
  còn lại kiểm tra phản hồi HTTP, chưa xác minh toàn bộ thao tác trên giao diện.
- Đã sửa lỗi 500 khi đọc nhật ký. PostgreSQL yêu cầu đưa số chứng từ dùng
  trong ORDER BY vào danh sách SELECT DISTINCT.
- [Đo lại sau tối ưu ngày 18/12](./benchmark.md) trên local có 1.762 yêu cầu
  đo thành công, tất cả dưới 500.000 byte và 15 giây. Đợt 50 phiên liên tục
  trong 61,35 giây có p95 là 2,18 giây. Xem [cách theo dõi log](./NAM.md)
  khi diễn tập. [Phục hồi](./recovery.md) đã thử ngoại tuyến trên máy local.

Để chạy lại bài HTTP trên máy thử, đặt `SMARTSALES_PG_BIN` thành đường dẫn
tới thư mục chứa initdb và pg_ctl của PostgreSQL 17 rồi chạy từ gốc dự án.

```sh
npm test -- server/modules/postgres/staging.test.mjs --maxWorkers=1 --hookTimeout=90000
```

## Chuẩn bị trên máy chủ staging

1. Ghi nhận tên môi trường, máy chủ, URL HTTPS, tài khoản triển khai, phiên
   bản ứng dụng đang chạy và nguồn dữ liệu được phép dùng. Xác nhận đích
   PostgreSQL riêng. Lưu bản sao và kiểm tra phục hồi nếu đã có dữ liệu.
2. Xác định mã nguồn để đóng gói, gồm các file PostgreSQL mới trong workspace.
   Ghi mã bản dựng và phiên bản image để có thể quay lại. Không đóng gói
   thư mục tạm, dữ liệu local hay thông tin xác thực vào image.
3. Dùng PostgreSQL 17 với database riêng, role riêng cho ứng dụng và quyền
   chạy migration trong schema đích. Cấp `DATABASE_URL` qua kho bí mật. Với kết
   nối ngoài loopback dùng TLS xác minh máy chủ và CA tin cậy. Không bật
   `ALLOW_SQLITE_IN_PRODUCTION`. Nếu nhập SQLite, thực hiện [quy trình nhập
   ngoại tuyến](../../../docs/11-postgres-rollout.md) trước lần khởi động API đầu tiên.
4. Cấp `INTEGRATION_ENCRYPTION_KEY` ổn định cho staging, đặt
   `ALLOW_PUBLIC_REGISTRATION=false` và giới hạn `INVENTORY_ALLOWED_ORIGINS`
   theo URL HTTPS đã xác nhận. Dùng tài khoản kiểm thử riêng. Chỉ cấu hình
   tích hợp và webhook với tài khoản sandbox được phép sử dụng.
5. Build frontend với `VITE_APP_MODE=live`. Khi cùng origin, chuyển tiếp
   `/api/v1/` tới API và phục vụ frontend tại phần còn lại. Giới hạn cổng
   API phía sau proxy. Kiểm tra HTTPS, cookie, đăng nhập và một truy vấn
   nghiệp vụ đã xác thực sau khi kiểm tra `GET /api/v1/health`.

## Nghiệm thu trên đích thật

- [ ] Ghi lại URL, phiên bản frontend, API, PostgreSQL, migration, giờ và người nghiệm thu.
- [ ] Chạy các luồng trên hai doanh nghiệp thử, kiểm tra quyền và phiên trên trình duyệt.
- [ ] Đối chiếu nhập, xuất, hoàn, đơn mở, chứng từ, serial, lô, bảo hành, hàng giữ và công nợ.
- [ ] Kiểm tra nghiệp vụ khách hàng, hội thoại, vận đơn, tích hợp sandbox, giao việc, nhân viên và báo cáo.
- [ ] Kiểm thử tải đại diện và kiểm tra thời gian chờ, dung lượng phản hồi, lỗi API và log.
- [ ] Diễn tập khôi phục trên bản sao độc lập, kiểm tra kết nối lại và chống ghi trùng.
- [ ] Ghi kết quả từng mục và các lỗi còn mở trước khi quyết định phát hành.

Nếu có sai lệch dữ liệu hoặc lỗi quyền, dừng nguồn ghi và lưu bằng chứng.
Trước khi phát sinh ghi mới, có thể trở về bản ứng dụng và nguồn dữ liệu
đã đóng băng tương thích. Nếu đã có ghi mới, sao lưu và đối chiếu các
thay đổi trước khi quay lại để tránh mất giao dịch.
