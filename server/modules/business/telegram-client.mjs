import { fail } from './helpers.mjs'

export function createTelegramClient({ telegramTokenForActor, telegramFetch }) {
  const workspaceToken = (actor) => {
    const token = telegramTokenForActor(actor)
    if (!token) fail(503, 'TELEGRAM_NOT_CONFIGURED', 'Hãy lưu token Telegram cho doanh nghiệp này.')
    return token
  }
  const requireBotToken = (actor, botId) => {
    const token = workspaceToken(actor)
    if (!Number.isSafeInteger(botId) || !token.startsWith(botId + ':'))
      fail(409, 'TELEGRAM_BOT_CHANGED', 'Bot Telegram đã thay đổi. Hãy liên kết lại.')
    return token
  }
  const telegramApi = async (actor, method, parameters, botId) => {
    const telegramToken = method === 'getMe' ? workspaceToken(actor) : requireBotToken(actor, botId)
    let response
    try {
      response = await telegramFetch(`https://api.telegram.org/bot${telegramToken}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parameters),
        signal: AbortSignal.timeout(method === 'getUpdates' ? 30000 : 10000),
      })
    } catch {
      fail(502, 'TELEGRAM_UNAVAILABLE', 'Không kết nối được Telegram. Hãy thử lại.')
    }
    let result
    try {
      result = await response.json()
    } catch {
      fail(502, 'TELEGRAM_INVALID_RESPONSE', 'Telegram trả về phản hồi không hợp lệ.')
    }
    if (!response.ok || !result?.ok) {
      const description =
        typeof result?.description === 'string' ? result.description.slice(0, 200) : ''
      const conflict =
        /getupdates.*webhook|webhook.*getupdates|another getupdates|other getupdates/i.test(
          description,
        )
      fail(
        502,
        'TELEGRAM_API_ERROR',
        conflict
          ? 'Bot đang dùng webhook hoặc một tiến trình polling khác. Hãy dừng tiến trình còn lại rồi thử lại.'
          : 'Telegram từ chối yêu cầu. Kiểm tra token và cấu hình bot.',
      )
    }
    return result.result
  }
  return { telegramApi, requireBotToken }
}
