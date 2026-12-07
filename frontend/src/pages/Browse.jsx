import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { useMeta } from '../hooks/useMeta'
import ItemCard from '../components/ItemCard'
import Alert from '../components/Alert'

const PAGE_SIZE = 12

export default function Browse() {
  const [params, setParams] = useSearchParams()
  const { data: meta } = useMeta()

  const filters = {
    search: params.get('search') || '',
    type: params.get('type') || '',
    category: params.get('category') || '',
    status: params.get('status') || 'Open',
    page: Number(params.get('page') || 1)
  }

  const query = new URLSearchParams({ status: filters.status, page: filters.page, pageSize: PAGE_SIZE })
  if (filters.search) query.set('search', filters.search)
  if (filters.type) query.set('type', filters.type)
  if (filters.category) query.set('category', filters.category)

  // Same filters = same cached answer, no new request.
  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ['items', query.toString()],
    queryFn: () => api.get(`/api/items?${query}`),
    placeholderData: keepPreviousData
  })

  function update(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  return (
    <div>
      <div className="page-head">
        <span className="kicker">Browse</span>
        <h1>Lost &amp; found items</h1>
      </div>

      <form className="filters" role="search" onSubmit={(e) => {
        e.preventDefault()
        update({ search: new FormData(e.currentTarget).get('search')?.toString().trim() })
      }}>
        <input name="search" type="search" defaultValue={filters.search} key={filters.search}
          placeholder="Search title, description, location…" aria-label="Search" />
        <select aria-label="Type" value={filters.type} onChange={(e) => update({ type: e.target.value })}>
          <option value="">All types</option>
          <option value="Lost">Lost</option>
          <option value="Found">Found</option>
        </select>
        <select aria-label="Category" value={filters.category} onChange={(e) => update({ category: e.target.value })}>
          <option value="">All categories</option>
          {meta?.categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Status" value={filters.status} onChange={(e) => update({ status: e.target.value })}>
          <option value="Open">Open</option>
          <option value="Returned">Returned</option>
          <option value="All">All</option>
        </select>
        <button className="btn btn-primary" type="submit">Search</button>
      </form>

      <Alert>{error?.message}</Alert>

      <p className="muted" aria-live="polite">
        {data ? `${data.total} item${data.total === 1 ? '' : 's'}` : 'Loading…'}{isFetching && data ? ' · updating…' : ''}
      </p>

      <h2 className="sr-only">Results</h2>
      {isLoading ? <div className="skeleton-grid" /> : data?.items.length ? (
        <div className="card-grid">{data.items.map((item) => <ItemCard key={item.id} item={item} />)}</div>
      ) : (
        <div className="empty">No items match your search.</div>
      )}

      {totalPages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button className="btn btn-light" disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })}>Previous</button>
          <span>Page {filters.page} of {totalPages}</span>
          <button className="btn btn-light" disabled={filters.page >= totalPages} onClick={() => update({ page: filters.page + 1 })}>Next</button>
        </nav>
      )}
    </div>
  )
}
