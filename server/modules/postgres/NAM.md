# Kiểm thử SmartSales với PostgreSQL cho Nam

## Chạy ngay trên máy Windows x64

1. Dùng Node.js 22.22.0 kèm npm để khớp với CI. Giải nén ZIP vào thư mục mới, có quyền ghi. Lần đầu cần mạng để npm cài thư viện và PostgreSQL 17 cục bộ.
2. Nhấp đúp `NAM.cmd` ở thư mục gốc ZIP. Với mã nguồn Git, dùng `server\modules\postgres\NAM.cmd`. Nếu đã có thư mục node_modules cũ, chạy `npm.cmd ci` tại gốc dự án trước.
3. Đợi dòng **OK**, mở địa chỉ 127.0.0.1 hiện trong cửa sổ và đăng nhập bằng email cùng mật khẩu vừa in. Giữ cửa sổ mở.
4. Tại `/inventory`, kiểm tra kho có 5 SKU, 5 đơn hàng và 9 dòng sổ kho. Một đơn đã trả 1 sản phẩm. Thử xác nhận đơn nháp, xuất hàng, trả một phần rồi đối chiếu tồn và sổ kho. Đơn mẫu được tạo trong kho, Dashboard bán hàng có thể hiển thị 0 đơn.
5. Nhấn Ctrl+C để dừng và dọn cụm PostgreSQL tạm. Lần chạy local sau sẽ tạo dữ liệu và mật khẩu mới.

Ứng dụng chạy Live trên máy Nam. Chỉ dùng dữ liệu giả, tránh nhập thông tin khách thật hay khóa tích hợp. Nếu bị chặn tải npm, kiểm tra mạng và quyền ghi. Có thể đặt `SMARTSALES_PG_BIN` trỏ đến thư mục bin của PostgreSQL 17 đã cài.

Các lệnh PowerShell dưới đây chạy từ gốc ZIP.

```powershell
.\NAM.cmd --check
.\NAM.cmd --large --check
.\NAM.cmd --large
```

`--check` kiểm tra API qua giao diện Live và tự thoát. `--large` tạo 10.000 SKU, 50.000 đơn và 100.000 dòng sổ kho trong cụm tạm. Đây là kiểm tra dữ liệu, chưa đo tải đồng thời. Xem kết quả đo trong `server/modules/postgres/benchmark.md`.

## Khi có database staging riêng

Dùng PostgreSQL 17, database trống tên `smartsales_staging` và role riêng có quyền tạo bảng, chạy migration. Kiểm tra đúng máy chủ trước khi nhập URI. Kết nối ngoài máy cần TLS với chứng chỉ hợp lệ. Nếu dùng CA nội bộ, đặt `NODE_EXTRA_CA_CERTS` trỏ đến file CA được cấp.

Mẫu URI là `postgresql://USER:PASSWORD@HOST:5432/smartsales_staging?sslmode=verify-full`. Mã hóa ký tự đặc biệt trong user và mật khẩu theo URL. Nhập URI và mật khẩu **tài khoản ứng dụng** riêng qua hai lời nhắc ẩn. Mật khẩu ứng dụng dài 12–128 ký tự, không chứa khoảng trắng.

```powershell
function Read-StagingSecret([string]$Prompt) {
  $secure = Read-Host -Prompt $Prompt -AsSecureString
  [System.Net.NetworkCredential]::new('', $secure).Password
}
try {
  $env:SMARTSALES_STAGING_URL = Read-StagingSecret 'URI PostgreSQL'
  $env:SMARTSALES_STAGING_PASSWORD = Read-StagingSecret 'Mật khẩu ứng dụng cho Nam'
  .\NAM.cmd --connect
} finally {
  Remove-Item Env:SMARTSALES_STAGING_URL, Env:SMARTSALES_STAGING_PASSWORD -ErrorAction SilentlyContinue
}
```

Lần đầu, chương trình chạy migration và nhập dữ liệu giả. Các lần sau giữ dữ liệu, áp dụng migration còn thiếu và đăng nhập bằng `nam@staging.example.test` với mật khẩu đã tạo lần đầu. Lỗi HTTP 401 cần kiểm tra lại mật khẩu. `--connect --check` cũng ghi dữ liệu khởi tạo lần đầu. Không dùng `--large` với `--connect`.

Chế độ này chạy web và API trên máy Nam. Khi triển khai web và API lên máy chủ, làm theo `server/modules/postgres/staging.md`.

## Chạy lại kiểm thử nghiệp vụ sau khi đã chạy local

```powershell
node.exe server/modules/postgres/nam-test.mjs
```

Lệnh chạy toàn bộ Vitest với các database tạm riêng, gồm kiểm thử API, chuyển dữ liệu và phục hồi. Cần tar trong PATH và vài GB trống. Xem `server/modules/postgres/recovery.md`.

## Đo lại tải PostgreSQL

Sau lần chạy local đầu tiên, mở PowerShell ở gốc dự án và chạy riêng lệnh sau.

```powershell
node.exe server/modules/postgres/nam-test.mjs --benchmark
```

Lệnh tạo PostgreSQL tạm trên máy, nạp 10.000 SKU, 50.000 đơn và 100.000 dòng sổ rồi đo 10, 25 và 50 phiên. Kết quả in theo từng mức tải. Đọc `all.p95` theo mili giây, `rps` theo yêu cầu/giây và `maxBytes` theo byte. Các mục `over15s` và `over500KB` phải bằng 0. Công cụ kiểm tra thêm 100 trang số dư và các màn hình phụ trước khi tự dọn dữ liệu. Xem kết quả đối chiếu trong `server/modules/postgres/benchmark.md`.

## Theo dõi khi diễn tập

Chạy `node.exe server/modules/postgres/nam-test.mjs --soak` để đo cả ba đợt trên rồi duy trì 50 phiên trong ít nhất 60 giây. Có 10 phiên xác nhận đơn, một phiên tìm kiếm không dấu, một quản lý bị giới hạn quyền và 38 phiên luân phiên đọc. Chờ mã thoát 0 sau khi hoàn tất đối soát. Kiểm tra `errors`, `over15s` và `over500KB` đều bằng 0 trong dòng có `"sustained":true`.

Khi chạy `NAM.cmd` hoặc `--soak`, mỗi API in đường dẫn log riêng. Mở PowerShell thứ hai tại gốc dự án và dùng đường dẫn của lượt đang chạy.

```powershell
Get-Content -LiteralPath 'var/staging-logs/api-THAY-TEN-TEP.log' -Tail 20 -Wait
```

Đối chiếu `X-Request-ID` trong phản hồi với trường `id` của log khi báo lỗi. Ghi lại thời điểm, màn hình, vai trò, thao tác, kết quả mong đợi và thực tế. Không gửi cookie, mật khẩu hoặc dữ liệu khách. Mã 0 biểu thị kết nối bị đóng trước khi gửi xong. Với 403, kiểm tra quyền và Origin. Nếu giao dịch ghi bị ngắt, kiểm tra kết quả trước, giữ nguyên mã chống trùng khi thử lại và đối soát sổ.

`ms` tính từ khi API nhận yêu cầu đến khi gửi xong. Mỗi 50 yêu cầu và khi dừng, API báo p95 của tối đa 1.000 yêu cầu gần nhất. Benchmark phía client đo cả thời gian chờ và nhận dữ liệu. Các tệp log nằm trong `var` trên máy chạy thử và không có trong ZIP.
