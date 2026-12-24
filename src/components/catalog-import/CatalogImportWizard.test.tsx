// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { I18nContext } from '../../i18n/context'
import { createCatalogExportWorkbook } from '../../lib/excelCatalogCodec'
import { CatalogImportWizard } from './CatalogImportWizard'

afterEach(cleanup)

const common = { active: true, englishName: '', sortOrder: 0 }
const categories = [
  {
    ...common,
    id: '1',
    code: 'EL',
    parentId: null,
    name: 'Điện tử',
    children: [{ ...common, id: '2', code: 'CAM', parentId: '1', name: 'Camera' }],
  },
]
const warehouses = [{ id: 'main', name: 'Kho', code: 'MAIN', active: true }]

const validWorkbook = () =>
  createCatalogExportWorkbook({ warehouses, categories }, [
    [
      'QA-01',
      'Camera QA',
      'Điện tử',
      'Camera',
      'stocked',
      'piece',
      500,
      4,
      100,
      0,
      10,
      0,
      'No',
      0,
      '',
      '',
    ],
  ])

function openWizard(locale: 'vi' | 'en') {
  const t = (vi: string, en: string) => (locale === 'vi' ? vi : en)
  render(
    <I18nContext.Provider value={{ locale, t, label: (s) => s, setLocale: vi.fn() }}>
      <CatalogImportWizard
        warehouses={warehouses}
        categories={categories}
        existingSkus={[]}
        onClose={vi.fn()}
      />
    </I18nContext.Provider>,
  )
  const input = screen.getByLabelText(t('Chọn file .xlsx', 'Choose .xlsx file'))
  return {
    upload: (bytes: Uint8Array) =>
      fireEvent.change(input, {
        target: {
          files: [
            {
              name: 'test.xlsx',
              size: bytes.length,
              arrayBuffer: async () => bytes.slice().buffer,
            },
          ],
        },
      }),
    next: screen.getByRole('button', { name: t('Gửi duyệt nhập kho', 'Submit import') }),
  }
}

it.each(['vi', 'en'] as const)(
  'rejects corrupt archives in %s and accepts a valid replacement',
  async (locale) => {
    const { upload, next } = openWizard(locale)
    upload(new Uint8Array([1, 2, 3]))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(
      locale === 'vi' ? /không đọc được.*\.xlsx.*mẫu/i : /cannot read.*\.xlsx.*template/i,
    )
    expect(alert).not.toHaveTextContent(/zip|fflate/i)
    expect(next).toBeDisabled()

    upload(validWorkbook())
    await screen.findByText('QA-01')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(next).toBeEnabled()

    upload(new Uint8Array([0]))
    await screen.findByRole('alert')
    expect(screen.queryByText('QA-01')).toBeNull()
    expect(next).toBeDisabled()
  },
)

it('never restores stale valid rows if the replacement fails before the first file is read', async () => {
  const { upload, next } = openWizard('en')
  let finish!: (bytes: ArrayBuffer) => void
  const pending = new Promise<ArrayBuffer>((resolve) => {
    finish = resolve
  })
  const first = { name: 'slow.xlsx', size: 1024, arrayBuffer: () => pending }
  fireEvent.change(screen.getByLabelText('Choose .xlsx file'), { target: { files: [first] } })
  upload(new Uint8Array([0]))
  await screen.findByRole('alert')
  await act(async () => {
    finish(validWorkbook().slice().buffer)
  })
  expect(screen.getByRole('alert')).toHaveTextContent(/cannot read/i)
  expect(screen.queryByText('QA-01')).toBeNull()
  expect(next).toBeDisabled()
})

it('allows skipping duplicate SKU errors or switching to update mode when eligible rows exist', async () => {
  const t = (vi: string) => vi
  const mixedWorkbook = createCatalogExportWorkbook({ warehouses, categories }, [
    [
      'DEMO-001',
      'Sản phẩm cũ',
      'Điện tử',
      'Camera',
      'stocked',
      'piece',
      500,
      4,
      100,
      0,
      10,
      0,
      'No',
      0,
      '',
      '',
    ],
    [
      'DEMO-003',
      'Sản phẩm mới',
      '',
      '',
      'stocked',
      'piece',
      500,
      4,
      100,
      0,
      10,
      0,
      'No',
      0,
      '',
      '',
    ],
  ])
  render(
    <I18nContext.Provider value={{ locale: 'vi', t, label: (s) => s, setLocale: vi.fn() }}>
      <CatalogImportWizard
        warehouses={warehouses}
        categories={categories}
        existingSkus={[{ sku: 'DEMO-001' }]}
        onClose={vi.fn()}
      />
    </I18nContext.Provider>,
  )
  const input = screen.getByLabelText('Chọn file .xlsx')
  fireEvent.change(input, {
    target: {
      files: [
        {
          name: 'mixed.xlsx',
          size: mixedWorkbook.length,
          arrayBuffer: async () => mixedWorkbook.slice().buffer,
        },
      ],
    },
  })
  await screen.findByText('DEMO-003')
  const submitButton = screen.getByRole('button', { name: 'Gửi duyệt nhập kho' })
  expect(submitButton).toBeDisabled()

  fireEvent.click(screen.getByRole('checkbox'))
  expect(submitButton).toBeEnabled()

  const existingOnlyWorkbook = createCatalogExportWorkbook({ warehouses, categories }, [
    [
      'DEMO-001',
      'Sản phẩm cũ',
      'Điện tử',
      'Camera',
      'stocked',
      'piece',
      500,
      4,
      100,
      0,
      10,
      0,
      'No',
      0,
      '',
      '',
    ],
  ])
  fireEvent.change(input, {
    target: {
      files: [
        {
          name: 'existing-only.xlsx',
          size: existingOnlyWorkbook.length,
          arrayBuffer: async () => existingOnlyWorkbook.slice().buffer,
        },
      ],
    },
  })
  await screen.findByRole('button', { name: 'Đổi sang Cập nhật danh mục' })
  expect(submitButton).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: 'Đổi sang Cập nhật danh mục' }))
  expect(submitButton).toBeEnabled()
  expect(screen.queryByRole('checkbox')).toBeNull()
})
