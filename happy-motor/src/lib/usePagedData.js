import { useCallback, useEffect, useState } from 'react'
import { fetchAll, PAGE_SIZE } from './paging'

// build(cols, opts) => Supabase query with all filters applied and ascending ID order
export function usePagedData({ build, select, totalsSelect }) {
  const [page, setPage] = useState(0)
  const [prevBuild, setPrevBuild] = useState(() => build)
  const [state, setState] = useState({ rows: [], count: 0, totals: [], loading: true, error: '' })

  // Filters changed => go back to page 1
  if (build !== prevBuild) {
    setPrevBuild(build)
    setPage(0)
  }

  const load = useCallback(async () => {
    try {
      const start = page * PAGE_SIZE
      const [p, totals] = await Promise.all([
        build(select, { count: 'exact' }).range(start, start + PAGE_SIZE - 1),
        totalsSelect ? fetchAll(() => build(totalsSelect)) : Promise.resolve([]),
      ])
      if (p.error) throw p.error
      if (p.data.length === 0 && page > 0) {
        setPage(page - 1)
        return
      }
      setState({ rows: p.data, count: p.count ?? 0, totals, loading: false, error: '' })
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message }))
    }
  }, [build, select, totalsSelect, page])

  useEffect(() => { load() }, [load])

  // After saving: a new record lives on the last page, so jump there
  const afterSave = (isNew) => {
    if (isNew) {
      const last = Math.floor(state.count / PAGE_SIZE)
      if (last !== page) { setPage(last); return }
    }
    load()
  }

  const exportAll = useCallback(() => fetchAll(() => build(select)), [build, select])

  return { ...state, page, setPage, reload: load, afterSave, exportAll }
}