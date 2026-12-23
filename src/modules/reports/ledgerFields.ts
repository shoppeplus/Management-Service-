export type JournalLineInput = {
  accountCode: string
  debit: string
  credit: string
  description: string
}

export const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
export const monthStart = () => `${today().slice(0, 7)}-01`
export const emptyLine = (): JournalLineInput => ({
  accountCode: '',
  debit: '',
  credit: '',
  description: '',
})
export const money = (value: number, locale: string) =>
  new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
    maximumFractionDigits: 0,
  }).format(value)
