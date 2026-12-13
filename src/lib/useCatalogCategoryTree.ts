import { useEffect, useMemo, useState, useCallback } from 'react'
import { useAppAccess } from './access'
import { readCatalog, subscribeCatalog } from '../services/catalogApi'
import { buildCatalogTree } from './catalogBranches'
import type { CatalogData } from '../types/productCatalog'
const empty: CatalogData = { categories: [], products: [] }

export function useCatalogCategoryTree() {
  const access = useAppAccess()
  const [revision, setRevision] = useState(0)
  const retry = useCallback(() => setRevision((n) => n + 1), [])
  const [state, setState] = useState<{
    data: CatalogData
    access: typeof access
    loading: boolean
    error: string
  }>({ data: empty, access, loading: true, error: '' })
  useEffect(() => subscribeCatalog(retry), [retry])
  useEffect(() => {
    let current = true
    setState((old) => ({
      data: old.access === access ? old.data : empty,
      access,
      loading: true,
      error: '',
    }))
    void readCatalog(access)
      .then((data) => {
        if (current) setState({ data, access, loading: false, error: '' })
      })
      .catch((cause: unknown) => {
        if (current)
          setState({
            data: empty,
            access,
            loading: false,
            error: cause instanceof Error ? cause.message : 'Không tải được danh mục sản phẩm.',
          })
      })
    return () => {
      current = false
    }
  }, [access, revision])
  const data = state.access === access ? state.data : empty
  const tree = useMemo(() => buildCatalogTree(data.categories, data.products), [data])
  return { ...data, tree, error: state.error, loading: state.loading, retry }
}
