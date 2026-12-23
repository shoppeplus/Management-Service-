# Đo hiệu năng kho trên PostgreSQL local

## Diễn tập trên Windows x64 · 18/12/2026

Chạy `node.exe server/modules/postgres/nam-test.mjs --soak` theo [hướng dẫn cho Nam](./NAM.md) với Node 22.22.0 và PostgreSQL 17. Dữ liệu giả gồm 10.000 SKU, 50.000 đơn và 100.000 dòng sổ. Độ trễ phía client tính đến khi nhận đủ phản hồi.

| Kiểu tải            | Phiên | Yêu cầu | Yêu cầu/s | p95 (ms) | Tối đa (ms) |
| ------------------- | ----: | ------: | --------: | -------: | ----------: |
| Đợt ngắn            |    10 |      10 |     22,59 |   441,57 |      441,57 |
| Đợt ngắn            |    25 |      25 |     26,03 |   899,59 |      958,53 |
| Đợt ngắn            |    50 |      50 |     27,05 | 1.731,85 |    1.843,84 |
| Liên tục 61,35 giây |    50 |   1.677 |     27,34 | 2.183,78 |    2.416,23 |

Trong lượt liên tục, 10 phiên có quyền ghi đã xác nhận 335 đơn. Các phiên đọc gồm một phiên tìm không dấu, một quản lý không được thấy đơn nào và 38 phiên luân phiên mở các màn hình. Lượt thử ban đầu bị 403 do phân thao tác ghi cho tài khoản chỉ đọc. Đã sửa phân công trong bài đo và giữ nguyên quyền nghiệp vụ.

- Cả 1.762 yêu cầu đo đều đạt. Không có yêu cầu vượt 15 giây hay phản hồi từ 500.000 byte. Phản hồi lớn nhất trong lượt liên tục là 148.289 byte. Khi kiểm tra thêm các màn hình và trang sâu, trang chứng từ 4.520 trả 251.949 byte.
- Đọc đủ 100 trang tồn kho, không thiếu hoặc trùng SKU. Sau cả bốn đợt có 352 đơn đã xác nhận, 4.648 đơn nháp và 45.000 đơn đã giao. Số lượng, giá trị và lượng giữ khớp sổ và đơn.
- Hai API ghi nhận 1.928 yêu cầu HTTP 200 tính cả đăng nhập, làm nóng và kiểm tra bổ sung. Màn hình mua hàng mất 2.479 ms phía API trong một lần mở riêng. Cần đo thêm thao tác này trên máy chủ.

Kết quả áp dụng cho tải hỗn hợp trong khoảng một phút trên local. Chưa đo chạy nhiều giờ, xuất toàn bộ dữ liệu, 50 phiên cùng tìm kiếm hoặc độ trễ qua mạng staging.

## Tối ưu phân trang và dữ liệu trả về · 17/12/2026

Đo lại trên máy local với PostgreSQL 17, hai luồng xử lý API bằng Worker và 50 phiên đăng nhập riêng. Mỗi lượt tạo database mới gồm 10.000 SKU, 50.000 đơn, 100.000 dòng sổ. Có ba đợt tải ngắn, mỗi đợt chia đều cho đọc đơn, đọc sổ kho, xem tồn, xác nhận đơn và xem chứng từ. Độ trễ tính đến khi client nhận đủ JSON, p95 tính riêng mỗi đợt. Xem hướng dẫn chạy bằng một lệnh trong [NAM.md](./NAM.md).

| Người | p95 trước (ms) | p95 sau (ms) | Yêu cầu/s trước | Yêu cầu/s sau | Vượt 15 giây trước | Vượt 15 giây sau |
| ----: | -------------: | -----------: | --------------: | ------------: | -----------------: | ---------------: |
|    10 |      10.512,60 |       587,06 |            0,95 |         17,00 |                  0 |                0 |
|    25 |      25.344,24 |     1.301,50 |            0,96 |         18,75 |                  8 |                0 |
|    50 |      43.505,13 |     2.163,15 |            1,06 |         21,48 |                 33 |                0 |

| Thao tác     | JSON lớn nhất trước (byte) | JSON lớn nhất sau (byte) |
| ------------ | -------------------------: | -----------------------: |
| Đọc đơn      |                  4.544.979 |                   43.737 |
| Sổ kho       |                  2.095.145 |                  144.340 |
| Tồn kho      |                  4.940.092 |                   50.718 |
| Xác nhận đơn |                  4.544.268 |                   43.026 |
| Chứng từ     |                  2.003.742 |                   17.247 |

- 85/85 yêu cầu thành công sau tối ưu, không có phản hồi từ 500.000 byte trở lên. Ở mức 50 người, p50 giảm từ 16.987,61 xuống 1.136,63 ms và thời gian lâu nhất giảm từ 46.965,15 xuống 2.319,48 ms.
- Tồn kho trước đây trả cả 10.000 số dư trong một lần. Phiên bản mới trả 100 vị trí mỗi trang. Bài đo so sánh thời gian mở màn hình. Sau đợt đo, công cụ đọc đủ 100 trang, kiểm tra không lặp hay bỏ sót SKU và so sánh tồn thực tế, giữ chỗ với PostgreSQL. Thời gian đọc đủ danh mục nằm ngoài thời gian đo đồng thời.
- Đã xác nhận 17 đơn, còn 4.983 đơn nháp và 100.000 dòng sổ. Sau mỗi đợt, số lượng, giá trị và lượng giữ khớp giữa số dư, sổ và đơn đã xác nhận.
- Kiểm tra riêng sau tải gồm cả số dư danh mục, tổng quan, giữ chỗ, trả hàng, bảo hành, đơn trang 2.400 và chứng từ trang 4.520. Phản hồi lớn nhất là 251.949 byte. Lúc đầu màn hình serial tải cả 45.000 đơn liên quan đến bảo hành và trả 58.633.552 byte. Sau khi tách tra cứu theo trang, màn hình này trả 2.091 byte và trang tra đơn đã giao trả 58.531 byte.
- Hai lượt trung gian có p95 ở mức 50 người lần lượt là 2.654,59 và 7.919,70 ms. Lượt thứ hai trùng với kiểm tra mã và phát hiện lỗi dung lượng ở màn hình serial sau khi kết thúc các đợt đo. Bảng trên dùng lượt chạy sau khi sửa lỗi đó.

Các kết quả chỉ áp dụng cho bộ dữ liệu và các thao tác đã đo. Tìm kiếm không dấu, lọc trạng thái tính từ hàng trả và phân quyền theo nhóm có thể cần xét nhiều đơn trước khi chia trang. Những đường xử lý này chưa được đo ở 50 người. Chưa đo tải kéo dài, staging hay xuất toàn bộ dữ liệu. Khi mở biểu mẫu cần danh mục đầy đủ, trình duyệt tải thêm các trang SKU.

## Các lần đo trước tối ưu

### Chạy lại

Tạo database PostgreSQL 17 trống mới cho mỗi lần chạy. Đặt biến môi trường
`SMARTSALES_BENCH_URL` trỏ tới `postgres://127.0.0.1:5432/smartsales_bench_local`
với thông tin đăng nhập của máy thử nghiệm. Tên database phải bắt đầu bằng
`smartsales_bench_` và kết thúc bằng chữ thường hoặc số. Chạy từ gốc dự án.

```sh
node --experimental-sqlite server/modules/postgres/benchmark.mjs
```

Script tạo nguồn SQLite trong bộ nhớ, nhập dữ liệu bằng hàm `migrate` và
khởi chạy hai API trên loopback. Database đích giữ lại dữ liệu giả sau khi chạy.
Không dùng chung với staging, bản sao thật hoặc các bộ kiểm thử khác.

## Dữ liệu và cách đo

- Windows, Core i5-11400H, RAM 16 GiB, Node 25.2.1, PostgreSQL 17.12 trên cùng máy.
- Hai doanh nghiệp có quy mô bằng nhau. Mỗi bên có 2 kho, 300 SKU, 600 số dư,
  200 chứng từ kho, 960 dòng sổ kho và 300 đơn gồm 600 dòng hàng. Ban đầu có
  180 đơn đã xuất, 60 đơn đã giữ hàng và 60 đơn nháp mỗi bên.
- Mỗi đơn có 1–3 dòng. Bốn trong năm đơn chọn từ nhóm 60 SKU bán chạy.
  Dữ liệu được tạo cùng ngày, chưa mô phỏng lịch sử nhiều tháng, đơn hoàn,
  hàng theo serial hay độ trễ mạng bên ngoài.
- Mỗi API dùng một kết nối PostgreSQL riêng và phục vụ một doanh nghiệp trong
  bài đo. Các luồng dùng chung phiên chủ cửa hàng của doanh nghiệp tương ứng.
  Mỗi luồng gửi yêu cầu tiếp theo ngay khi nhận đủ phản hồi trước đó.
- Sau đăng nhập và một lượt đọc làm nóng mỗi bên, lần lượt chạy 1, 4 và 8 luồng,
  mỗi mức gồm 80 lượt đọc `inventory/snapshot` và 20 lệnh `salesOrder.confirm`.
  Các mức dùng chung dữ liệu, nên số đơn đã xác nhận tăng dần.
- Tính từ lúc gửi đến khi nhận đủ nội dung HTTP, chưa gồm dựng giao diện.
  Mỗi yêu cầu mở kết nối HTTP mới. Lượt thử ban đầu dùng kết nối tái sử dụng
  gặp `ECONNRESET` ở 4 luồng và được tách khỏi bảng so sánh.
  P95 dùng thứ hạng làm tròn lên trên các yêu cầu thành công. Với 20 lệnh
  ghi, p95 là mẫu chậm thứ hai. Thời gian bắt đầu ghi bao gồm cả giao tiếp
  với worker, BEGIN và lấy khóa advisory.

## Trước khi tối ưu

Nhập dữ liệu và đối soát mất 8,02 giây, không tính tạo dữ liệu nguồn.
Tra số dư theo tenant và SKU trả về hai kho. Sau 10 lần làm nóng,
200 lần tra lặp trên hai SKU cố định có p50 0,22 ms và p95 0,48 ms.
Phép đo này dùng trình điều khiển pg trực tiếp.

| Luồng | Yêu cầu/giây | Đọc kho p50 / p95 (giây) | Xác nhận p50 / p95 (giây) | Bắt đầu ghi p50 / p95 (ms) | KiB/phản hồi |   Lỗi |
| ----: | -----------: | -----------------------: | ------------------------: | -------------------------: | -----------: | ----: |
|     1 |         0,48 |              1,97 / 2,86 |               1,92 / 3,12 |                0,69 / 1,41 |        2.346 | 0/100 |
|     4 |         0,97 |              4,02 / 4,64 |               3,95 / 4,44 |                0,46 / 1,43 |        2.356 | 0/100 |
|     8 |         0,94 |              8,12 / 9,97 |              8,49 / 10,15 |            0,48 / 1.889,06 |        2.367 | 0/100 |

Sau 60 lần xác nhận, mỗi doanh nghiệp còn đúng 30 đơn nháp. Từ 4 lên 8 luồng,
thông lượng gần như đi ngang trong khi p95 API tăng hơn gấp đôi. Ở 8 luồng,
thời gian bắt đầu ghi cao nhất là 1,90 giây dù trung vị vẫn dưới 1 ms.
Kết quả phù hợp với việc một số lệnh phải chờ khóa ghi chung giữa hai tenant.
Chưa tách riêng thời gian chờ khóa. Đây là một lượt đo cho mỗi mức tải,
chưa đủ để suy ra giới hạn số người dùng trên staging.

## Nguyên nhân

Trong ba lần đo riêng trên database của lượt thử đầu, mỗi lần gọi
`inventory.snapshot` thực thi 2.682 câu SQL qua `prepare`. Bốn truy vấn
trong [returnedLineQuantity](../sales/repository.mjs) chiếm 2.640 lượt
(780 + 780 + 540 + 540). Tổng thời gian chờ bốn truy vấn qua adapter là
1,42–2,06 giây, tương ứng 80–88% thời gian dựng snapshot. Số đo gồm cả
trao đổi với worker và PostgreSQL.

[Snapshot đơn bán](../sales/snapshot.mjs) trước đây tính hàng trả theo từng dòng và
tính lại khi kiểm tra trạng thái đơn đã xuất. [Lệnh ghi kho](../inventory/service.mjs)
cũng dựng snapshot trước khi commit.

## Sau khi gom truy vấn hàng trả

[returnData](../sales/repository.mjs) đọc giữ hàng, hoàn qua đơn và hoàn thủ công
bằng ba truy vấn theo tenant. Lệnh trả hàng giới hạn dữ liệu trong đơn và phiếu
xuất liên quan. Cả ba lần đếm trên PostgreSQL với 600 dòng hàng đều ghi nhận
44 câu SQL mỗi snapshot, giảm 98,36% so với 2.682 câu trước đây.

Chạy lại cùng script trên database mới. Các cột p95 dùng mili giây.

| Luồng | Yêu cầu/giây trước → sau | Đọc kho p95 trước → sau | Xác nhận p95 trước → sau | Bắt đầu ghi p95 trước → sau | Lỗi sau |
| ----: | -----------------------: | ----------------------: | -----------------------: | --------------------------: | ------: |
|     1 |              0,48 → 4,82 |             2.858 → 254 |              3.116 → 338 |                 1,41 → 2,33 |   0/100 |
|     4 |              0,97 → 8,34 |             4.643 → 564 |              4.442 → 623 |                 1,43 → 1,44 |   0/100 |
|     8 |              0,94 → 8,73 |           9.968 → 1.081 |           10.150 → 1.080 |           1.889,06 → 182,17 |   0/100 |

Ở 8 luồng, thông lượng tăng 9,29 lần. P95 đọc kho giảm 89,2% và xác nhận
đơn giảm 89,4%. Số đơn nháp còn lại đúng 30 mỗi doanh nghiệp. Nhập và đối
soát mất 7,99 giây. P95 tra số dư trực tiếp là 0,77 ms so với 0,48 ms trước đó.
Kích thước phản hồi vẫn khoảng 2,3 MiB. Từ 4 lên 8 luồng, thông lượng chỉ
tăng khoảng 5% trong khi p95 đọc kho gần gấp đôi.

Bài đo dùng đơn đã xuất nhưng chưa có hàng trả. Kết quả phản ánh chi phí
tính số lượng có thể trả khi đọc kho và xác nhận đơn. Chưa đo độ trễ của
chính lệnh `salesOrder.return` hoặc tải có nhiều phiếu hoàn.

Sau bài đo, kiểm tra riêng 10 đơn đã xuất có 3 dòng mỗi đơn trên PostgreSQL.
Mỗi đơn nhận 2 phiếu hoàn, lần đầu trả 1 dòng, lần sau trả 2 dòng còn lại.
Cả 10 đơn chuyển từ `fulfilled` sang `returned` sau lần thứ hai. Snapshot
vẫn dùng 44 câu SQL sau 20 phiếu hoàn. Doanh nghiệp thứ hai vẫn có số lượng
đã trả bằng 0 trên mọi dòng đơn.

## API theo màn hình · 17/12/2026

Trên database mới với cùng dữ liệu giả, chạy lệnh dưới đây để kiểm tra
phản hồi JSON dưới 500.000 byte. Chạy không có cờ `--workspace` để đo lại
API đầy đủ dùng cho các luồng cũ.

```sh
node --experimental-sqlite server/modules/postgres/benchmark.mjs --workspace
```

Dung lượng đo trước khi chạy tải, chưa nén, không tính header HTTP.

| Màn hình                              |    Byte |
| ------------------------------------- | ------: |
| Tổng quan                             | 243.582 |
| Tồn kho                               | 268.678 |
| Phiếu kho, trang 1 / 20               |  86.054 |
| Phiếu kho, trang 20 / 20              | 193.070 |
| Đơn bán, trang 1 / 15                 | 282.688 |
| Đóng gói và nhận hàng trả             |  33.854 |
| Mua hàng                              | 288.650 |
| Giữ hàng                              | 316.775 |
| Sổ kho và nhật ký                     | 196.612 |
| Danh sách phiếu xuất gốc cho hàng trả |  22.759 |

Ba mức tải dùng GET và POST `/api/v1/inventory/workspace?view=orders`.
Trung bình 276,07 KiB mỗi phản hồi ở cả ba mức. Mốc cũ ở 8 luồng là
2.366,97 KiB khi gửi đầy đủ dữ liệu kho. Mỗi mức có 80 lượt đọc và 20
lượt xác nhận đơn. Kết thúc bài đo, mỗi doanh nghiệp còn 30 đơn nháp.

Sau bài đo, kiểm tra riêng toàn bộ trang của doanh nghiệp đầu tiên bằng
`assertInventorySnapshot` trên JSON đã tuần tự hóa. Không có ID lặp giữa
các trang trong cùng danh sách và tổng số ID khớp với tổng do API trả về.

| Danh sách             | Bản ghi | Số trang | Trang lớn nhất (byte) |
| --------------------- | ------: | -------: | --------------------: |
| Đơn bán               |     300 |       15 |               283.388 |
| Đóng gói và hàng hoàn |     270 |       14 |                34.393 |
| Phiếu kho             |     200 |       20 |               193.070 |

| Luồng | Yêu cầu/giây | Đọc p95 (ms) | Xác nhận p95 (ms) |   Lỗi |
| ----: | -----------: | -----------: | ----------------: | ----: |
|     1 |        17,07 |        67,75 |             92,23 | 0/100 |
|     4 |        32,92 |       147,91 |            152,46 | 0/100 |
|     8 |        32,28 |       314,16 |            326,75 | 0/100 |

Phiếu kho phân trang bằng SQL. Đơn bán được lọc theo quyền, trạng thái
và tìm kiếm rồi phân trang tại máy chủ ứng dụng. Chi phí đọc đơn vẫn
phụ thuộc quy mô lịch sử. Ngưỡng trên là mục tiêu kiểm thử với bộ dữ liệu
này. Danh mục lớn, nhiều serial hoặc phiếu nhiều dòng có thể vượt ngưỡng.

## Giao dịch đồng thời · 17/12/2026

Chạy lại lệnh trên với `--workspace` và database trống cho từng lượt đo.
Mỗi mức tải có 80 lượt đọc màn hình đơn và 20 lượt xác nhận. Các lượt
đều có 0 lỗi trong 300 yêu cầu. Mỗi ô sau tối ưu ghi kết quả của hai lần chạy.

| Luồng | Giữ khóa p95 trước (ms) | Giữ khóa p95 sau (ms) | Bắt đầu ghi p95 trước (ms) | Bắt đầu ghi p95 sau (ms) |
| ----: | ----------------------: | --------------------: | -------------------------: | -----------------------: |
|     1 |                  123,01 |         28,25 / 26,13 |                       1,97 |              1,68 / 1,36 |
|     4 |                   88,35 |         24,21 / 44,61 |                       0,71 |              1,11 / 1,31 |
|     8 |                   81,74 |         20,46 / 24,66 |                      44,30 |              1,05 / 1,14 |

`heldMs` ước lượng thời gian giữ khóa từ khi adapter trả về sau
`BEGIN IMMEDIATE` đến khi kết thúc `COMMIT` hoặc `ROLLBACK`. `beginMs` gồm
cả chi phí bắt đầu giao dịch và liên lạc với worker. Ở 8 luồng, chỉ chuyển
phần tải màn hình ra sau commit đã đưa p95 giữ khóa xuống 19,58 ms trong
một lượt đo riêng. Thêm khóa theo doanh nghiệp giúp hai doanh nghiệp ghi
đồng thời nhưng có thêm một câu SQL khi bắt đầu ghi. Khi ít tranh chấp,
chi phí này có thể làm tăng thời gian bắt đầu ghi.

Ở 8 luồng, thông lượng từ 34,91 lên 36,82 và 35,33 yêu cầu/giây. P95
xác nhận đơn từ 291,87 ms thành 259,68 và 304,52 ms. Số mẫu nhỏ và độ
trễ dao động nên chưa thể kết luận API nhanh hơn ở mọi lần chạy.

### Phạm vi khóa và kiểm tra sau bài đo

- Hai API dùng hai kết nối PostgreSQL. Lệnh kho giữ khóa chung ở chế độ
  chia sẻ rồi lấy khóa độc quyền theo doanh nghiệp. Migration và lệnh ghi
  chưa xác định phạm vi vẫn lấy khóa chung độc quyền. Trong cùng một doanh
  nghiệp, các lệnh ghi kho chờ nhau kể cả khi khác SKU.
- Thay đổi số dư, sổ kho, nhật ký và mã chống trùng cùng commit. API kiểm tra
  lại quyền và đọc màn hình trong giao dịch mới nên có thể thấy thay đổi
  vừa được ghi tiếp theo. Khi trả về `503 SNAPSHOT_UNAVAILABLE`, gửi lại
  đúng nội dung và `Idempotency-Key` cũ để lấy kết quả đã ghi.
- [Kiểm tra tranh chấp](./concurrency.mjs) chạy sau phần đo thời gian, có
  thêm dữ liệu thử. Khi A bị giữ khóa, B vẫn tạo được SKU trùng mã với
  cùng khóa chống trùng. Lệnh ghi toàn cục phải chờ.
- Với các cặp lệnh cùng doanh nghiệp, bài thử kiểm tra cả hai kết nối đang
  chờ trong PostgreSQL trước khi nhả khóa. Hai yêu cầu ghi cùng phiếu nhập
  dùng chung mã chỉ tạo một dòng sổ và một sự kiện ghi sổ. Hai đơn tranh
  sản phẩm cuối cùng có một đơn giữ hàng, đơn kia nhận HTTP 409 và còn
  nháp. Hai yêu cầu xuất dùng mã khác nhau chỉ xuất một lần. Sổ có đúng
  hai dòng +1 và −1, tồn thực và tồn giữ đều bằng 0.

## Tải lớn trước khi tối ưu trên PostgreSQL 17 local · 17/12/2026

Dùng database trống riêng theo quy ước ở đầu tài liệu. Chạy từ gốc dự án.

```sh
node --experimental-sqlite server/modules/postgres/benchmark.mjs --large
```

- [Dữ liệu giả](./large-seed.mjs) gồm một doanh nghiệp, một kho, 10.000 SKU,
  50.000 đơn có 1–3 dòng hàng, 45.000 đơn đã xuất và 5.000 đơn nháp. Sổ có
  10.000 dòng nhập và 90.000 dòng xuất. Lịch sử được nạp theo lô bằng SQL
  trong giao dịch riêng. Thời gian nạp dữ liệu và đăng nhập nằm ngoài phép đo.
- [Bài đo](./large-benchmark.mjs) dùng hai API, mỗi API một kết nối PostgreSQL.
  Có 50 tài khoản và phiên đăng nhập riêng. Chỉ tài khoản thử nghiệm cần ghi
  được cấp thêm quyền xác nhận đơn và giữ hàng. Mỗi API đọc trang đơn một
  lần để làm nóng.
- Mỗi mức tải gửi đồng thời một yêu cầu/người. Mỗi nhóm năm người có một
  lượt xem đơn, một lượt đọc 200 dòng sổ gần nhất, một lượt xem tồn, một
  lượt xác nhận đơn nháp và một lượt xem chứng từ (trang 1 hoặc 4.000).
  Các mức dùng chung dữ liệu, đối soát lại sau mỗi đợt.
- Đo từ lúc gửi HTTP đến khi nhận đủ JSON, gồm cả thời gian xếp hàng trên
  API. Công cụ chờ tối đa 240 giây để theo dõi kết quả ghi sau ngưỡng chờ
  15 giây của giao diện. Đây là các đợt tải đồng thời ngắn trên loopback,
  chưa đo tải kéo dài hoặc độ trễ mạng bên ngoài.

Hai lượt đo độc lập dùng database mới. Các cột độ trễ tính bằng giây.
P95 xác nhận chỉ có 2, 5 và 10 mẫu tương ứng, nên bằng mẫu chậm nhất ở mỗi mức.

| Lượt | Người | Yêu cầu/giây |   p50 |   p95 | Đọc p95 | Xác nhận p95 | Trên 15 giây |
| ---: | ----: | -----------: | ----: | ----: | ------: | -----------: | -----------: |
|    1 |    10 |         0,91 |  5,72 | 10,95 |    6,32 |        10,95 |         0/10 |
|    1 |    25 |         1,08 | 10,27 | 22,65 |   15,52 |        23,16 |         6/25 |
|    1 |    50 |         1,15 | 14,92 | 39,97 |   24,01 |        43,61 |        25/50 |
|    2 |    10 |         1,26 |  4,07 |  7,90 |    4,57 |         7,90 |         0/10 |
|    2 |    25 |         1,28 |  8,23 | 19,14 |   12,16 |        19,53 |         4/25 |
|    2 |    50 |         1,10 | 15,43 | 42,06 |   26,41 |        45,44 |        29/50 |

Cả 170 yêu cầu đo đều trả HTTP 200 với dữ liệu đúng. Có 64 yêu cầu vượt
15 giây, riêng mức 50 người có 54/100. Mỗi lượt xác nhận đúng 17 đơn, còn
4.983 đơn nháp và 100.000 dòng sổ. Xác nhận chỉ giữ hàng. Sau mỗi đợt,
10.000 số dư đều khớp số lượng và giá trị trên sổ, lượng giữ khớp với
các dòng đơn đã xác nhận. Lượt chạy thử ban đầu dùng tài khoản thiếu quyền
ghi bị HTTP 403 và đã được loại khỏi phép đo.

Cả 170 phản hồi đều vượt 500.000 byte. Ở lần làm nóng thứ hai trên database
mới, 20 đơn chiếm 23.967 byte. Danh mục 10.000 SKU chiếm 1.990.683 byte và
10.000 số dư chiếm 2.528.103 byte, cộng lại bằng 99,4% phản hồi 4.544.200 byte.
Phản hồi lớn nhất cho màn hình tồn là 4.940.092 byte, sổ kho 2.095.145 byte
và chứng từ 2.003.742 byte.

Ở 50 người, p95 bắt đầu ghi là 2,85 và 2,40 ms, giữ khóa là 60,18 và
79,92 ms. Độ trễ HTTP gồm cả thời gian chờ API xử lý và dựng dữ liệu trả
về. Nên ưu tiên tra SKU và số dư theo nhu cầu, phân trang đơn ngay trong
SQL theo quyền truy cập và đo lại. Khi đó [truy vấn đơn](../sales/snapshot.mjs)
đọc cả lịch sử trước khi [chia trang](../inventory/workspace.mjs).
