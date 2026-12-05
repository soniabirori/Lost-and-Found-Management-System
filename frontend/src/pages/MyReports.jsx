import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { formatDate } from '../format'
import ConfirmDialog from '../components/ConfirmDialog'
import Alert from '../components/Alert'
import Icon from '../components/Icon'

export default function MyReports() {
  const location = useLocation()
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState(location.state?.notice || '')
  const [confirm, setConfirm] = useState(null) // { kind, item }

  const { data: items, isLoading, error } = useQuery({ queryKey: ['mine'], queryFn: () => api.get('/api/items/mine') })

  const refresh = () => ['mine', 'items', 'home', 'item'].forEach((k) => queryClient.invalidateQueries({ queryKey: [k] }))

  const action = useMutation({
    mutationFn: ({ kind, item }) =>
      kind === 'delete'
        ? api.del(`/api/items/${item.id}`)
        : api.patch(`/api/items/${item.id}/status`, { status: kind === 'return' ? 'Returned' : 'Open' }),
    onSuccess: (_, { kind, item }) => {
      setNotice(kind === 'delete' ? `"${item.title}" was deleted.` : kind === 'return' ? `"${item.title}" is marked as returned. 🎉` : `"${item.title}" is open again.`)
      setConfirm(null)
      refresh()
    }
  })

  const dialogs = {
    return: { title: 'Mark as returned?', text: 'It will be hidden from the default search and nobody can message about it.', button: "Yes, it's returned" },
    reopen: { title: 'Reopen this item?', text: 'It will be visible again and people can contact you about it.', button: 'Reopen' },
    delete: { title: 'Delete this report?', text: 'The report, its photo and all messages about it will be permanently deleted.', button: 'Delete', danger: true }
  }
  const d = confirm && dialogs[confirm.kind]

  return (
    <div>
      <div className="page-head row">
        <div>
          <span className="kicker">Your account</span>
          <h1>My reports</h1>
        </div>
        <Link to="/report" className="btn btn-primary"><Icon name="plus" size={18} /> Report an item</Link>
      </div>

      <Alert type="success">{notice}</Alert>
      <Alert>{error?.message || action.error?.message}</Alert>

      {isLoading ? <div className="skeleton-list" /> : !items?.length ? (
        <div className="empty">You haven't reported anything yet.</div>
      ) : (
        <ul className="report-list">
          {items.map((item) => (
            <li key={item.id} className="report-row">
              <div className="report-thumb">
                {item.photoUrl ? <img src={item.photoUrl} alt="" /> : <Icon name="image" />}
              </div>
              <div className="report-info">
                <div className="badges">
                  <span className={`type-badge static ${item.type === 'Lost' ? 'lost' : 'found'}`}>{item.type}</span>
                  <span className={`pill ${item.status === 'Returned' ? 'pill-muted' : 'pill-brand'}`}>{item.status}</span>
                </div>
                <Link to={`/items/${item.id}`} className="report-title">{item.title}</Link>
                <div className="muted small">{item.category} · {item.location} · {formatDate(item.eventDate)}</div>
              </div>
              <div className="report-actions">
                <Link to={`/items/${item.id}/edit`} className="btn btn-light btn-sm">Edit</Link>
                {item.status === 'Open'
                  ? <button className="btn btn-success btn-sm" onClick={() => setConfirm({ kind: 'return', item })}>Mark returned</button>
                  : <button className="btn btn-light btn-sm" onClick={() => setConfirm({ kind: 'reopen', item })}>Reopen</button>}
                <button className="btn btn-danger-outline btn-sm" onClick={() => setConfirm({ kind: 'delete', item })}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!confirm}
        title={d?.title}
        message={confirm ? `"${confirm.item.title}": ${d.text}` : ''}
        confirmText={d?.button}
        danger={d?.danger}
        busy={action.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => action.mutate(confirm)}
      />
    </div>
  )
}
