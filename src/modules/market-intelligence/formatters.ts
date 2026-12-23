export const formatResearchDate = (value: string, locale: string) =>
  new Date(value).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

export const researchFailureMessage = (
  code: string | null,
  t: (vi: string, en: string) => string,
) => {
  const messages: Record<string, [string, string]> = {
    MARKET_AI_FAILED: [
      'Gemini từ chối yêu cầu. Model gemini-2.5-flash hiện bị giới hạn với một số tài khoản; hãy đổi sang gemini-3.8-flash trong Cài đặt. Nếu vẫn lỗi, kiểm tra API key và quota.',
      'Gemini rejected the request. gemini-2.5-flash is restricted for some accounts; change it to gemini-3.8-flash in Settings. If it still fails, check the API key and quota.',
    ],
    MARKET_AI_MODEL_NOT_FOUND: [
      'Model Gemini không khả dụng. Vào Cài đặt, đổi model thành gemini-3.8-flash rồi lưu.',
      'The selected Gemini model is unavailable. In Settings, change it to gemini-3.8-flash and save.',
    ],
    MARKET_AI_AUTH_FAILED: [
      'Gemini từ chối API key hoặc quyền truy cập. Hãy kiểm tra khóa và quyền dùng Google Search grounding.',
      'Gemini rejected the API key or access. Check the key and Google Search grounding permissions.',
    ],
    MARKET_AI_QUOTA_EXCEEDED: [
      'Gemini đã hết quota hoặc giới hạn tốc độ. Hãy kiểm tra quota API rồi thử lại.',
      'Gemini quota or rate limit was reached. Check the API quota and try again.',
    ],
    MARKET_AI_BAD_REQUEST: [
      'Gemini từ chối cấu hình yêu cầu. Hãy kiểm tra model đang chọn có hỗ trợ Google Search grounding.',
      'Gemini rejected the request configuration. Check that the selected model supports Google Search grounding.',
    ],
    MARKET_AI_TIMEOUT: [
      'Gemini phản hồi quá thời gian. Hãy thử lại sau.',
      'Gemini timed out. Please try again later.',
    ],
    MARKET_AI_CONNECTION_FAILED: [
      'Máy chủ không kết nối được Gemini. Hãy kiểm tra mạng máy chủ.',
      'The server could not connect to Gemini. Check the server network.',
    ],
    MARKET_AI_UNAVAILABLE: [
      'Gemini tạm thời không xử lý được yêu cầu. Hãy thử lại sau.',
      'Gemini is temporarily unavailable. Please try again later.',
    ],
  }
  const message = code ? messages[code] : undefined
  return message
    ? t(message[0], message[1])
    : t(
        'Lần nghiên cứu này không hoàn tất. Hãy kiểm tra cấu hình và thử lại.',
        'This research run did not complete. Check configuration and try again.',
      )
}
