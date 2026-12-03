# Chốt phạm vi phát hành ver 1.0 và ver 1.1

## Căn cứ

`Common_rule.docx`, `plan_24-11.docx` và `Estimate.docx` trong thư mục này là tài liệu đầu vào của ver 1.0. Tài liệu này ghi nhận quyết định phát hành mới nhất và là phụ lục ưu tiên khi phân loại các hạng mục chưa được chốt trong tài liệu gốc.

Trong `plan_24-11.docx`, mục III.3 yêu cầu thảo luận riêng trước khi triển khai chatbot. Vì vậy, nội dung chatbot ở đó là đề xuất chờ chốt, không phải tiêu chí bàn giao ver 1.0.

## Ver 1.0 — phạm vi phát hành

- Dashboard và phân quyền F0/F1/F2 theo danh mục.
- TikTok Shop: kết nối nhiều Shop bằng cơ chế ủy quyền thật; gắn danh mục và phân Shop; đồng bộ thủ công hội thoại/tin nhắn thật vào Inbox và gửi phản hồi qua Customer Service API.
- Đồng bộ catalog/SKU và nhập đơn TikTok Shop thành đơn nháp theo luồng hiện có.
- Luồng đơn hàng, giao vận và các bảng nền tảng đã có mà những chức năng trên phụ thuộc vào.
- TikTok Business không thuộc luồng sử dụng ver 1.0; giữ lại mã nguồn cũ nhưng không kích hoạt trong giao diện/luồng xử lý hiện hành.

## Ver 1.1 — để ngoài gói ver 1.0

- Trợ lý AI Inbox: Gemini, Auto-Reply, kho tri thức, debounce và escalation.
- Các thay đổi mới về kế hoạch nhân viên và các phần mở rộng kho/vận hành được phát triển cho ver 1.1.

Các bảng nền tảng kho đã tồn tại và được ver 1.0 sử dụng không bị xóa hay viết lại chỉ vì các phần mở rộng kho được xếp vào ver 1.1.

## Phân loại migration đang có trong worktree

| Migration | Phạm vi |
| --- | --- |
| `001`–`021` | Nền tảng hiện có; giữ nguyên |
| `022_tiktokshop_accounts.sql` | Ver 1.0 — tài khoản TikTok Shop |
| `023_inbox_ai_assistant.sql` | Ver 1.1 — AI Inbox |
| `024_inbox_ai_immediate_reply.sql` | Ver 1.1 — AI Inbox |
| `025_disable_ai_auto_replies.sql` | Ver 1.1 — AI Inbox |
| `026_employee_plans.sql` | Ver 1.1 — kế hoạch nhân viên |
| `027_tiktokshop_tags_and_assignments.sql` | Ver 1.0 — tag và phân Shop |
| `028_conversation_shop_scope.sql` | Ver 1.0 — gắn hội thoại với Shop |
| `029_tiktokshop_product_and_order_scope.sql` | Ver 1.0 — phạm vi sản phẩm/đơn |
| `030_tiktokshop_catalog_and_order_imports.sql` | Ver 1.0 — catalog và nhập đơn |
| `031_inbox_assistant_modes.sql` | Ver 1.1 — chế độ trợ lý Inbox |

Migration runner nạp mọi file SQL có trong `server/migrations/`. Vì vậy, gói/PR ver 1.0 chỉ được chứa migration ver 1.0 trong bảng trên; không đưa `023`–`026` hoặc `031` vào gói đó. Không sửa các migration `001`–`021` đã có.

## Điều kiện chấp nhận kết nối TikTok Shop

- Dùng Seller authorization và thông tin xác thực được mã hóa/lưu ở backend; không coi dữ liệu localStorage hoặc event giả là kết nối thật.
- Đồng bộ Inbox được khởi chạy từ màn hình quản lý từng Shop; không dùng webhook nhận giả hoặc endpoint trả dữ liệu mẫu. Mỗi lần đồng bộ giới hạn 100 hội thoại và có thể chạy lại để lấy phần còn lại.
- API Customer Service cần được TikTok cấp quyền phù hợp cho ứng dụng và Shop. Khi chưa có tài khoản/ủy quyền thật, chỉ kiểm thử bằng phản hồi API giả lập; chưa thể xác nhận end-to-end trên TikTok production.
- Khi API lỗi hoặc thiếu quyền, hiển thị lỗi rõ ràng và không chuyển sang dữ liệu Demo.
