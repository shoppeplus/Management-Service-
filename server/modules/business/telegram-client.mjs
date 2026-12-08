import { fail } from './helpers.mjs'

export function createTelegramClient({
  telegramTokenForActor,
  fallbackTelegramToken,
  telegramFetch,
}) {
  const telegramApi = async (actor, method, parameters) => {
    const telegramToken = telegramTokenForActor(actor) || fallbackTelegramToken
    if (!telegramToken)
      fail(503, 'TELEGRAM_NOT_CONFIGURED', 'Máy chủ chưa cấu hình TELEGRAM_BOT_TOKEN.')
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
  return { telegramApi }
}
