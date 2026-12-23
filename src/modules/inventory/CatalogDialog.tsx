import { useEffect, useState, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { workspaceService, type WorkspaceData } from './service'

export function CatalogDialog({
  data,
  children,
  availability = false,
  close,
}: {
  data: WorkspaceData
  availability?: boolean
  children: (value: WorkspaceData) => ReactNode
  close: () => void
}) {
  const { t } = useI18n()
  const [ready, setReady] = useState<{ source: WorkspaceData; value: WorkspaceData }>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!data.workspace) return
    let active = true
    async function load() {
      const skus: WorkspaceData['skus'] = []
      const balances: WorkspaceData['balances'] = []
      for (let page = 1; active; page++) {
        const next = await workspaceService.load({
          query: 'view=catalog&page=' + page + (availability ? '&availability=1' : ''),
          scope: data,
        })
        if (!next.workspace?.pages || next.workspace.page !== page) throw new Error()
        skus.push(...next.skus)
        balances.push(...next.balances)
        if (page === next.workspace.pages) {
          if (new Set(skus.map((s) => s.id)).size !== next.workspace.total) throw new Error()
          if (active)
            setReady({
              source: data,
              value: { ...data, skus, balances: availability ? balances : data.balances },
            })
          return
        }
      }
    }
    void load().catch(() => {
      if (active) setFailed(true)
    })
    return () => {
      active = false
    }
  }, [data, availability])
  if (!data.workspace) return children(data)
  if (ready?.source === data) return children(ready.value)
  return (
    <div role={failed ? 'alert' : 'status'}>
      {failed
        ? t('Không tải đủ danh mục. Đóng và thử lại.', 'Catalog unavailable. Close and retry.')
        : t('Đang tải danh mục…', 'Loading catalog…')}
      <button type="button" className="button button-secondary" onClick={close}>
        {t('Đóng', 'Close')}
      </button>
    </div>
  )
}
