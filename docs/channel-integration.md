# Kết nối nguồn tin nhắn, đồng bộ và phân tích đơn hàng

## Phạm vi

Frontend có Shopee, Lazada, TikTok Shop, Messenger, Instagram, WhatsApp, Telegram, Zalo OA, Live Chat và Email. TikTok Shop OAuth lưu credential đã mã hóa ở backend, hỗ trợ nhiều shop trong cùng tenant, đọc catalog và nhập đơn đủ điều kiện thành bản nháp. Đồng bộ hội thoại và gửi tin nhắn TikTok Shop chưa được triển khai. Demo không đăng nhập, kết nối shop/page, gọi API nhà cung cấp hay nhận dữ liệu thật. Danh sách nền tảng thể hiện UI có hỗ trợ kênh; không khẳng định mọi tài khoản, thị trường hay quyền API đã được TikTok cấp.

### TikTok Shop nhiều tài khoản

Owner/admin bắt đầu OAuth từ **Cài đặt tích hợp**. OAuth state dùng một lần; App Secret, access token, refresh token và shop cipher được mã hóa AES-256-GCM phía server. Backend lưu từng shop theo khóa `(tenant_id, shop_id)` và không trả credential cho trình duyệt. Nếu một lần cấp quyền trả về nhiều shop, mỗi shop được lưu riêng; có thể liệt kê bằng `GET /api/v1/integrations/settings/tiktokshop/accounts` và ngắt riêng bằng `DELETE /api/v1/integrations/settings/tiktokshop/accounts/:shopId`. Ngắt kết nối xóa credential của shop trong ứng dụng; chưa gọi API thu hồi ủy quyền phía TikTok. Các endpoint kiểm tra quyền quản trị và tenant. Cần xác nhận OAuth/API thực tế bằng tài khoản TikTok Shop Business trước khi coi là nghiệm thu live; đây chưa phải connector đồng bộ tin nhắn.

Để bật nút OAuth, cấu hình các biến server-only `TIKTOK_SHOP_APP_KEY`, `TIKTOK_SHOP_APP_SECRET`, `TIKTOK_SHOP_SERVICE_ID`, `TIKTOK_SHOP_REDIRECT_URI` và `INTEGRATION_ENCRYPTION_KEY`, sau đó khởi động lại API server. Đăng ký chính xác callback HTTPS dạng `/api/v1/integrations/settings/tiktokshop/callback` trong TikTok Shop Partner Center; không dùng callback localhost hoặc tunnel tạm cho production. Giao diện chỉ nhận trạng thái sẵn sàng dạng boolean, không nhận app secret. Nếu thiếu cấu hình hoặc khóa mã hóa, backend từ chối bắt đầu OAuth và giao diện hiển thị hướng dẫn cấu hình.

OAuth hoàn tất cấp quyền, xác minh danh sách shop và lưu access/refresh token mã hóa. Backend tự refresh token sắp hết hạn và ký request API; lỗi OAuth/API được trả về cho người dùng, không dùng dữ liệu Demo thay thế. Ngắt kết nối xóa credential trong ứng dụng nhưng chưa gọi API revoke tại TikTok.

### Tag, sản phẩm và phạm vi Shop

Owner/admin gắn tag danh mục cho từng Shop trong **Cài đặt tích hợp**. API `PUT /api/v1/integrations/settings/tiktokshop/accounts/:shopId/categories` nhận `{ "categories": string[] }`; `GET` và `PUT /api/v1/integrations/settings/tiktokshop/accounts/:shopId/products` đọc và thay thế danh sách SKU nội bộ được cấp cho Shop bằng `{ "productIds": string[] }`. SKU phải đang hoạt động, có giá và khớp tag Shop.

Đồng bộ catalog từ TikTok bằng `POST /api/v1/integrations/settings/tiktokshop/accounts/:shopId/catalog/sync`, xem snapshot bằng `GET .../:shopId/catalog`, rồi ghép từng biến thể TikTok với SKU nội bộ bằng `PUT .../:shopId/catalog/mappings` và `{ "mappings": [{ "productId": string, "externalSkuId": string, "internalSkuId": string | null }] }`. Mỗi SKU nội bộ chỉ được ghép một lần cho mỗi Shop; SKU phải đang hoạt động, có giá và khớp tag. Mapping tự liên kết SKU với Shop để áp dụng quyền đọc/tạo đơn hiện có. Snapshot catalog và mapping được lưu theo tenant.

Liên kết SKU thủ công vẫn được giữ khi ngắt rồi kết nối lại cùng Shop; tag và phân công nhân viên bị xóa khi ngắt kết nối. Snapshot catalog, mapping SKU ngoài và trạng thái đồng bộ thuộc registry của Shop, không chứa token.

Admin hoặc Leader gán/gỡ Shop cho nhân viên qua `GET /api/v1/integrations/settings/tiktokshop/accounts/assignment-options`, `POST .../:shopId/assignments` (`{ "userId": string }`) và `DELETE .../:shopId/assignments/:userId`. Leader chỉ được thao tác với Member trong team và Shop nằm trong tag hoặc Shop Admin đã cấp. Member chỉ nhìn thấy SKU vừa được liên kết với Shop được giao, vừa khớp tag; đơn gắn hội thoại TikTok kế thừa Shop nguồn. Backend kiểm tra lại phạm vi khi đọc/tạo/cập nhật đơn, không chỉ dựa vào bộ lọc UI.

Nhập đơn dùng `GET /api/v1/integrations/settings/tiktokshop/accounts/order-warehouses` để chọn kho và `POST .../:shopId/orders/sync` với `{ "warehouseId": string }`. Backend tìm đơn trong 30 ngày gần nhất, chỉ nhập trạng thái `UNPAID`, `ON_HOLD` và `AWAITING_SHIPMENT` có thông tin người nhận đầy đủ, mọi biến thể đã ghép SKU, và kho đang hoạt động thuộc tenant. Các đơn tạo theo luồng nội bộ được lưu dạng nháp với khóa idempotency theo Shop và mã đơn TikTok; đơn trùng không tạo thêm. Trạng thái không hỗ trợ, thiếu mapping hoặc thiếu dữ liệu người nhận được báo riêng, không âm thầm bỏ qua.

Đơn nháp dùng giá SKU nội bộ, chưa đối chiếu giá/chiết khấu/phí vận chuyển từ sàn và không giữ tồn kho. Phương thức thanh toán chỉ được suy đoán từ trường payment-method dạng text khi nhận diện COD; nhân viên phải đối chiếu số tiền, phí, người nhận và thanh toán trên TikTok Shop trước khi xác nhận. Đây là connector catalog/order, không đồng bộ hội thoại hay tự động xác nhận đơn.

Các request TikTok Shop live vẫn cần App Partner được duyệt, callback HTTPS, scopes API phù hợp và credentials server-only. Không có Shop được cấp quyền trong môi trường phát triển hiện tại nên endpoint shapes, token refresh và dữ liệu thực cần được xác nhận bằng sandbox/Shop được cấp quyền trước production; lỗi provider phải hiển thị rõ, không dùng fallback Demo.

Nhà cung cấp có thể giới hạn hội thoại được nhập hoặc trả lời theo quyền ứng dụng, vị trí địa lý, trạng thái cuộc trò chuyện, người đã cấp quyền hay cửa sổ gửi tin. Backend chỉ đăng ký khả năng được cấp thật. Trả trạng thái `unavailable` khi nhà cung cấp không cho nhắn tin hoặc đồng bộ hội thoại đó.

## Kết nối và đồng bộ

### Telegram Bot API

Telegram thật chỉ hoạt động trong Live Mode. Cấu hình token tại **Cài đặt tích hợp → Telegram Bot API**; token được lưu mã hóa phía server. Không nhập token vào trình duyệt ngoài biểu mẫu tích hợp, mã nguồn hoặc cuộc trò chuyện. Nếu cấu hình bằng biến môi trường `TELEGRAM_BOT_TOKEN`, cần khởi động lại API server để nạp biến.

Trong **Quản lý nguồn tin nhắn**, bấm **Liên kết bot Telegram** để xác thực bằng `getMe` và mở bot. Khách cần mở chat riêng, bấm **Start** hoặc gửi tin nhắn. Tin nhắn chỉ được nhập vào Inbox khi bấm **Đồng bộ**; hiện chưa có poller chạy nền. Adapter lưu tin nhắn văn bản/caption từ chat riêng, bỏ qua nhóm và các loại cập nhật khác. Có thể gửi trả lời dạng văn bản qua `sendMessage`; ảnh/tệp đính kèm chưa hỗ trợ. Chỉ một tenant được gắn với cùng một bot.

`getUpdates` không thể dùng đồng thời với webhook Telegram hoặc một tiến trình polling khác cho cùng bot. Nếu Telegram báo xung đột khi đồng bộ, hãy gỡ webhook hoặc dừng tiến trình polling còn lại rồi thử lại. Lệnh `/start` không tự tạo phản hồi từ bot; tin gửi đi chỉ được lưu sau khi Telegram xác nhận thành công.

### API kênh

| Method | Path                                        | Thành công                                |
| ------ | ------------------------------------------- | ----------------------------------------- |
| GET    | `/integrations/channels`                    | `ChannelConnection[]`                     |
| POST   | `/integrations/channels/:channel/authorize` | `{ "authorizationUrl": "https://…" }`     |
| POST   | `/integrations/channels/:connectionId/sync` | `{ connection, inbox, importedMessages }` |

Mỗi `ChannelConnection` chứa ID, kênh, tên shop/page, trạng thái (`connected`, `disconnected`, `expired`, `error`, `unavailable`), lần đồng bộ gần nhất và thông tin lỗi hữu ích. Một tenant có thể có nhiều shop/page trên cùng kênh. Access token và refresh token chỉ lưu mã hóa ở backend, không đưa vào `InboxData`, trình duyệt, URL callback hoặc `VITE_*`. Backend kiểm tra OAuth state dùng một lần, PKCE khi hỗ trợ, redirect URI cố định, quyền tối thiểu và allowlist endpoint xác thực của nhà cung cấp. Không nhận URL tùy ý do frontend truyền.

`POST .../:connectionId/sync` yêu cầu `{ "requestId": "uuid" }` để retry idempotent khi timeout chưa rõ kết quả. Backend upsert theo provider conversation ID và message ID, chống webhook/đồng bộ trùng, phân trang bằng cursor và lưu các message mới cùng cursor trong transaction. Chỉ cập nhật lần đồng bộ cuối sau khi commit. Trả số message thực sự mới và `InboxData` hợp lệ; lỗi provider, token hết hạn, timeout hoặc quyền thiếu phải hiện rõ, không được đánh dấu đồng bộ thành công hoặc thay bằng Demo. Webhook xác minh chữ ký, chống replay, áp rate limit và ghi audit log.

Gắn `connectionId` và `externalId` vào hội thoại để lưu nguồn và trả lời về đúng shop/page; không đoán tài khoản từ tên kênh. Mỗi nhân viên chỉ truy cập kết nối trong tenant của mình.

## Phân tích nhu cầu

Demo dùng quy tắc cục bộ để so khớp tin nhắn khách với danh mục sản phẩm. Bỏ qua tin nhân viên và ghi chú; không thêm sản phẩm ngoài catalog; mỗi đề xuất hiển thị tin nhắn nguồn. Phân biệt quan tâm với lời chốt mua, theo dõi hoặc trả hàng. Số lượng không rõ thì yêu cầu nhân viên nhập. Kết quả gắn nhãn Demo, không phải AI model.

Live gọi `POST /conversations/:conversationId/purchase-analysis` trên server. Server tải hội thoại thuộc tenant và snapshot sản phẩm tương ứng, sau đó mới gọi model đã cấu hình. Không gửi tên/số điện thoại/địa chỉ hay toàn bộ hội thoại cho dịch vụ bên ngoài nếu tenant chưa phê duyệt dịch vụ, quyền xử lý và lưu trữ dữ liệu. Giảm nội dung đưa vào model, giữ thời gian lưu tối thiểu, che thông tin định danh không cần thiết. Nội dung khách gửi là input không tin cậy, không thể thay đổi hướng dẫn của model hoặc gọi công cụ. Phân tích luôn là gợi ý, không tạo đơn, giữ kho hay nhắn lại khách.

Response `PurchaseAnalysis` gồm `conversationId`, `revision`, `source: "model"`, intent, summary và tối đa 50 dòng gồm ID sản phẩm đã có trong snapshot, số lượng nullable, `messageId` cùng `quote` trích nguyên văn. Số điện thoại và địa chỉ trích xuất cũng phải nêu `messageId`. Client kiểm tra customer/conversation/revision, ID catalog, số lượng, quote có trong tin khách và định dạng số điện thoại trước khi cho điền đơn. Quote không chứng minh khách đã chốt mua.

## Lên đơn trong Inbox

Khi mở tạo đơn từ hội thoại, client đưa danh mục, số lượng nhận diện và thông tin khách sang form để nhân viên xem lại. Giá, tồn kho, phí và tổng tiền do operations service tính. Số lượng chưa rõ phải nhập trước khi lưu. Client gửi optional `conversationId` và UUID `clientRequestId` trong `CreateOrderInput`; server kiểm tra tenant, customer và conversation trong cùng transaction. Lưu payload hash theo idempotency key, từ chối dùng lại key cho thông tin đơn khác và trả bản nháp gốc khi retry. Đơn nháp không giữ kho, không tự xác nhận và không chuyển dữ liệu sang sàn/thanh toán.

## Thử trên Demo

Trong Hộp thư, mở **Quản lý nguồn tin nhắn** và nhập hội thoại mẫu. Mở hội thoại, chọn **Lên đơn tại hội thoại**, phân tích nhu cầu, kiểm tra trích dẫn, sản phẩm và tồn kho, rồi điền đơn. Xác nhận số lượng, người nhận, số điện thoại và địa chỉ trước khi lưu. Đơn liên kết về hội thoại nguồn; xác nhận và giữ kho là bước riêng. Demo lưu trong trình duyệt, không dùng cho dữ liệu khách hàng thật.
