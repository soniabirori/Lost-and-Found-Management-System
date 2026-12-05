import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../auth'
import { formatDate, formatDateTime } from '../format'
import Alert from '../components/Alert'
import Icon from '../components/Icon'
import NotFound from './NotFound'

export default function ItemDetails() {
  const { id } = useParams()
  const { user } = useAuth()
  const [body, setBody] = useState('')
  const [sent, setSent] = useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['item', id, user?.id ?? 0],
    queryFn: () => api.get(`/api/items/${id}`)
  })

  const send = useMutation({
    mutationFn: () => api.post(`/api/items/${id}/messages`, { body }),
    onSuccess: () => { setSent(true); setBody('') }
  })

  if (isLoading) return <div className="page-loading" aria-busy="true" />
  if (error?.status === 404) return <NotFound />
  if (error) return <Alert>{error.message}</Alert>

  const { item, isOwner, canContact } = data
  const who = item.type === 'Lost' ? 'owner' : 'finder'

  return (
    <div className="details">
      <Link to="/browse" className="back-link">← Back to items</Link>
      <div className="details-grid">
        <div className="details-photo">
          {item.photoUrl ? <img src={item.photoUrl} alt={item.title} /> : <div className="photo-empty big"><Icon name="image" size={48} /></div>}
        </div>

        <div>
          <div className="badges">
            <span className={`type-badge static ${item.type === 'Lost' ? 'lost' : 'found'}`}>{item.type}</span>
            <span className={`pill ${item.status === 'Returned' ? 'pill-muted' : 'pill-brand'}`}>{item.status}</span>
            <span className="pill">{item.category}</span>
          </div>
          <h1>{item.title}</h1>

          <dl className="facts">
            <div><dt><Icon name="pin" size={16} /> Location</dt><dd>{item.location}</dd></div>
            <div><dt><Icon name="calendar" size={16} /> Date {item.type === 'Lost' ? 'lost' : 'found'}</dt><dd>{formatDate(item.eventDate)}</dd></div>
            <div><dt><Icon name="user" size={16} /> Reported by</dt><dd>{item.reporterName}</dd></div>
            <div><dt>Reported on</dt><dd>{formatDateTime(item.createdAt)}</dd></div>
          </dl>

          <h2 className="h3">Description</h2>
          <p>{item.description || 'No description given.'}</p>

          {isOwner && (
            <div className="alert alert-info">
              This is your report. <Link to="/my-reports">Manage it in My reports</Link>.
            </div>
          )}

          {!isOwner && item.status === 'Returned' && <div className="alert alert-muted">This item has already been returned.</div>}

          {canContact && (
            <form className="card contact" onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
              <h2 className="h3">{item.type === 'Lost' ? 'Found this item? Contact the owner' : 'Is this yours? Contact the finder'}</h2>
              {sent && <Alert type="success">Message sent! Replies will appear in <Link to="/messages">Messages</Link>.</Alert>}
              <Alert>{send.error?.message}</Alert>
              <label htmlFor="msg" className="sr-only">Your message</label>
              <textarea id="msg" rows={3} maxLength={1000} required value={body} onChange={(e) => setBody(e.target.value)}
                placeholder="Describe the item or suggest where to meet…" />
              <button className="btn btn-primary" disabled={send.isPending || !body.trim()}>
                {send.isPending ? 'Sending…' : 'Send message'}
              </button>
            </form>
          )}

          {!user && item.status === 'Open' && (
            <div className="alert alert-muted">
              <Link to={`/login?from=/items/${item.id}`}>Sign in</Link> to contact the {who}.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
