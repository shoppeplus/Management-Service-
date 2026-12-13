import { useEffect, useState } from 'react'
export function useProductResource<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>(),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setData(undefined)
    setError('')
    void load()
      .then((value) => {
        if (active) setData(value)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Không tải được dữ liệu.')
      })
    return () => {
      active = false
    }
  }, [load, attempt])
  return { data, error, retry: () => setAttempt((n) => n + 1) }
}
