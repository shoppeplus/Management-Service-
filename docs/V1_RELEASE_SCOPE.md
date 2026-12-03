# Phạm vi review: ver 1.0 và ver 1.1
 TikTok Shop (ver 1.0) và AI Support (ver 1.1).

## Ver 1.0 — TikTok Shop

**Luồng chính:** Kết nối Shop → gắn danh mục → phân Shop cho nhân viên → đồng bộ Inbox
→ nhân viên gửi phản hồi.

- Kết nối nhiều Shop bằng Seller authorization; credential được mã hóa và hỗ trợ refresh.
- Gắn nhiều danh mục cho mỗi Shop; Admin/Leader phân Shop theo team và phạm vi được cấp.
- Đồng bộ thủ công tối đa 100 hội thoại mỗi lượt; lưu tin nhắn văn bản vào Inbox.
- Gửi phản hồi văn bản qua TikTok Customer Service API.
- Đồng bộ catalog/SKU, ánh xạ SKU TikTok với SKU nội bộ và gán sản phẩm cho Shop.
- Nhập đơn đủ điều kiện thành đơn nháp; chống nhập trùng và bỏ qua đơn thiếu ánh xạ SKU.
- TikTok Business giữ mã nguồn cũ nhưng không tham gia luồng sử dụng hiện hành.

## Ver 1.1 — AI Support

**Luồng chính:** Admin cấu hình Gemini/kho tri thức → nhân viên bật AI cho hội thoại →
AI tạo gợi ý → nhân viên xem/chỉnh sửa và tự gửi.

- Gợi ý dựa trên nội dung hội thoại và catalog thuộc phạm vi người dùng.
- Trích xuất thông tin khách/đơn và hỗ trợ bàn giao hội thoại cho người xử lý.
- `VITE_AI_ASSISTANT_ENABLED` mặc định bật nếu không đặt thành `false`.

## Migration liên quan

- `001`–`020`: nền tảng hiện có.
- `021`: phân cấp team và scopes, dùng cho việc phân quyền Shop.
- `022`, `027`–`030`: TikTok Shop — ver 1.0.
- `023`–`025`, `031`: Inbox Assistant — ver 1.1.

Migration runner chạy mọi file SQL trong `server/migrations/`; cần chọn đúng migration
khi đóng gói riêng từng version.

## Code để Nam review

- TikTok Shop: [server/modules/integrations](../server/modules/integrations/),
  [ChannelConnections.tsx](../src/components/ChannelConnections.tsx),
  [TikTokShopSyncManager.tsx](../src/components/settings/TikTokShopSyncManager.tsx).
- AI Support: [InboxPage.tsx](../src/modules/inbox/ui/InboxPage.tsx),
  [AiAssistantBar.tsx](../src/components/inbox/AiAssistantBar.tsx),
  [server/modules/inbox-assistant](../server/modules/inbox-assistant/).
