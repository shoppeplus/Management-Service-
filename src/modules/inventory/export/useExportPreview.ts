import { useEffect, useState } from 'react'
import type { ExportDatasetKey, ExportFilters, ExportResult } from './exportSchema'
import { queryWarehouseExport } from './exportService'

export function useExportPreview(
  datasets: ExportDatasetKey[],
  filters: ExportFilters,
  retryVersion = 0,
) {
  const [preview, setPreview] = useState<ExportResult | null>(null)
  const [previewError, setPreviewError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    if (!datasets.length) {
      setPreview(null)
      setLoading(false)
      return
    }
    setPreview(null)
    setPreviewError('')
    setLoading(true)
    const timer = window.setTimeout(() => {
      void queryWarehouseExport({ datasets, filters, previewOnly: true })
        .then((result) => {
          if (active) setPreview(result)
        })
        .catch((cause: unknown) => {
          if (active)
            setPreviewError(cause instanceof Error ? cause.message : 'Không tải được xem trước.')
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    }, 250)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [datasets, filters, retryVersion])

  return { preview, previewError, previewLoading: loading }
}
