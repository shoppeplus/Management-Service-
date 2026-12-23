const messages = {
  invalid: [
    'Không đọc được tệp .xlsx. Hãy tải mẫu Excel và nhập lại dữ liệu.',
    'Cannot read this .xlsx file. Download the Excel template and fill it in again.',
  ],
  size: ['File Excel vượt dung lượng tối đa 10 MB.', 'The Excel file exceeds the 10 MB limit.'],
  expanded: [
    'Nội dung Excel sau giải nén vượt giới hạn an toàn.',
    'The uncompressed workbook exceeds the safe size limit.',
  ],
  sheet: [
    'Không đọc được trang tính. Hãy kiểm tra lại tệp .xlsx hoặc tải mẫu Excel.',
    'Cannot read the worksheet. Check the .xlsx file or download the Excel template.',
  ],
  template: [
    'Mẫu Excel cần đủ 3 trang tính đúng thứ tự.',
    'The Excel template must contain all three sheets in the correct order.',
  ],
  rows: [
    'Mỗi lần chỉ kiểm tra tối đa 500 dòng sản phẩm.',
    'You can check up to 500 product rows at a time.',
  ],
  columns: [
    'Trang tính cần có cột SKU và Tên sản phẩm.',
    'The sheet must include SKU and product name columns.',
  ],
} as const

export class CatalogFileError extends Error {
  readonly translations: readonly [string, string]

  constructor(reason: keyof typeof messages) {
    super(messages[reason][0])
    this.translations = messages[reason]
  }
}
