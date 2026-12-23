import { translateMessage } from '../i18n'

export const errorText = (error: unknown, locale: 'vi' | 'en') =>
  error instanceof Error
    ? translateMessage(error.message, locale)
    : locale === 'vi'
      ? 'Không thể lưu thay đổi. Vui lòng thử lại.'
      : 'Could not save changes. Please try again.'
