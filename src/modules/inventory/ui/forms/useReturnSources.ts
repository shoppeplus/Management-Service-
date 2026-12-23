import { useEffect, useState } from 'react'
import { workspaceService, type WorkspaceData } from '../../service'

export function useReturnSources(
  data: WorkspaceData,
  enabled: boolean,
  source: string,
  onError: (error: string) => void,
) {
  const [page, setIssuePage] = useState(1)
  const [search, setTerm] = useState('')
  const picker = { issuePage: page, setIssuePage, term: search, setTerm }

  const [list, setList] = useState<WorkspaceData>()
  const [detail, setDetail] = useState<WorkspaceData>()
  useEffect(() => {
    if (!enabled || !data.workspace) return
    let active = true
    setList(undefined)
    workspaceService
      .load({
        query: new URLSearchParams({ view: 'returns', page: String(page), search }).toString(),
        scope: data,
      })
      .then((next) => {
        if (active) setList(next)
      })
      .catch((error: unknown) => {
        if (active) onError(error instanceof Error ? error.message : 'Inventory API error')
      })
    return () => {
      active = false
    }
  }, [data, enabled, onError, page, search])
  useEffect(() => {
    if (!enabled || !data.workspace || !source) return
    let active = true
    setDetail(undefined)
    onError('')
    workspaceService
      .load({ query: 'view=returns&source=' + encodeURIComponent(source), scope: data })
      .then((next) => {
        if (active) setDetail(next)
      })
      .catch((error: unknown) => {
        if (active) onError(error instanceof Error ? error.message : 'Inventory API error')
      })
    return () => {
      active = false
    }
  }, [source, data, enabled, onError])
  if (!data.workspace)
    return {
      ...picker,
      issues: data.documents.filter((d) => d.type === 'issue' && d.status === 'posted'),
      documents: data.documents,
    }
  return {
    ...picker,
    pages: list?.workspace?.pages,
    issues: list?.workspace?.issues,
    documents: detail?.documents.some((d) => d.id === source) ? detail.documents : [],
  }
}
