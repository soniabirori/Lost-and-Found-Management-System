import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { formatDateTime } from '../format'
import Alert from '../components/Alert'

export default function Messages() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({ queryKey: ['messages'], queryFn: () => api.get('/api/messages') })

  // Opening this page marks messages as read, so refresh the badge.
  useEffect(() => {
    if (data) queryClient.invalidateQueries({ queryKey: ['unread'] })
  }, [data, queryClient])

  return (
    <div className="narrow">
      <div className="page-head">
        <span className="kicker">Your account</span>
        <h1>Messages</h1>
      </div>
      <Alert>{error?.message}</Alert>
      {isLoading ? <div className="skeleton-list" /> : !data?.length ? (
        <div className="empty">No messages yet. Open an item in <Link to="/browse">Browse</Link> to contact its owner.</div>
      ) : (
        <ul className="messages">
          {data.map((m) => <MessageRow key={m.id} m={m} />)}
        </ul>
      )}
    </div>
  )
}

function MessageRow({ m }) {
  const queryClient = useQueryClient()
  const [reply, setReply] = useState('')
  const [sent, setSent] = useState(false)

  const send = useMutation({
    mutationFn: () => api.post('/api/messages/reply', { itemId: m.itemId, toUserId: m.otherUserId, body: reply }),
    onSuccess: () => {
      setReply('')
      setSent(true)
      queryClient.invalidateQueries({ queryKey: ['messages'] })
    }
  })

  return (
    <li className={`message card ${m.isIncoming ? 'incoming' : 'outgoing'} ${m.isRead ? '' : 'unread'}`}>
      <div className="message-head">
        <span className={`pill ${m.isIncoming ? 'pill-brand' : 'pill-muted'}`}>{m.isIncoming ? 'Received' : 'Sent'}</span>
        <strong>{m.isIncoming ? 'From' : 'To'} {m.otherName}</strong>
        <time className="muted small" dateTime={m.sentAt}>{formatDateTime(m.sentAt)}</time>
      </div>
      <div className="muted small">About <Link to={`/items/${m.itemId}`}>{m.itemTitle}</Link> ({m.itemType})</div>
      <p className="message-body">{m.body}</p>
      <div className="muted small contact-line">
        <a href={`mailto:${m.otherEmail}`}>{m.otherEmail}</a>
        {m.otherPhone && <> · <a href={`tel:${m.otherPhone}`}>{m.otherPhone}</a></>}
      </div>
      {m.isIncoming && (
        <form className="reply" onSubmit={(e) => { e.preventDefault(); send.mutate() }}>
          <label htmlFor={`reply-${m.id}`} className="sr-only">Reply to {m.otherName}</label>
          <input id={`reply-${m.id}`} value={reply} maxLength={1000} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply…" />
          <button className="btn btn-primary btn-sm" disabled={!reply.trim() || send.isPending}>Reply</button>
        </form>
      )}
      {sent && <Alert type="success">Reply sent.</Alert>}
      <Alert>{send.error?.message}</Alert>
    </li>
  )
}
