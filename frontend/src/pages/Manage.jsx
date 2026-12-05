import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../auth'
import { formatDateTime } from '../format'
import ConfirmDialog from '../components/ConfirmDialog'
import Alert from '../components/Alert'
import NotFound from './NotFound'

// Moderation. Only shown to elevated accounts; the API itself also hides it
// (404) unless the person signed in WITH two-step verification.
export default function Manage() {
  const { user } = useAuth()
  const [tab, setTab] = useState('overview')

  const overview = useQuery({ queryKey: ['manage', 'overview'], queryFn: () => api.get('/api/manage/overview'), enabled: !!user?.canModerate, retry: false })

  if (!user?.canModerate) return <NotFound />
  if (overview.error?.status === 404) {
    return (
      <div className="narrow">
        <div className="alert alert-info">
          Moderation needs two-step verification. <Link to="/settings">Turn it on in Settings</Link>, then sign out and sign in again with your code.
        </div>
      </div>
    )
  }

  const tabs = [['overview', 'Overview'], ['items', 'Reports'], ['users', 'Users'], ['audit', 'Activity log']]

  return (
    <div>
      <div className="page-head"><span className="kicker">Moderation</span><h1>Manage the platform</h1></div>
      <div className="tabs" role="tablist">
        {tabs.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {tab === 'overview' && <Overview data={overview.data} />}
      {tab === 'items' && <Items />}
      {tab === 'users' && <Users />}
      {tab === 'audit' && <Audit />}
    </div>
  )
}

function Overview({ data }) {
  if (!data) return <div className="skeleton-list" />
  const cards = [['Users', data.users], ['Reports', data.items], ['Open', data.openItems], ['Returned', data.returned], ['Messages', data.messages], ['Failed sign-ins today', data.failedLoginsToday]]
  return <div className="stats wide">{cards.map(([label, value]) => <div key={label} className="stat"><div className="stat-number">{value}</div><div className="stat-label">{label}</div></div>)}</div>
}

function Items() {
  const queryClient = useQueryClient()
  const [confirm, setConfirm] = useState(null)
  const { data, error } = useQuery({ queryKey: ['manage', 'items'], queryFn: () => api.get('/api/manage/items') })
  const remove = useMutation({
    mutationFn: (item) => api.del(`/api/manage/items/${item.id}`),
    onSuccess: () => { setConfirm(null); queryClient.invalidateQueries() }
  })

  return (
    <>
      <Alert>{error?.message || remove.error?.message}</Alert>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Report</th><th>Type</th><th>Status</th><th>By</th><th>Posted</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {data?.map((i) => (
              <tr key={i.id}>
                <td><Link to={`/items/${i.id}`}>{i.title}</Link></td>
                <td>{i.type}</td><td>{i.status}</td><td>{i.reporterName}</td><td>{formatDateTime(i.createdAt)}</td>
                <td><button className="btn btn-danger-outline btn-sm" onClick={() => setConfirm(i)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog open={!!confirm} danger title="Remove this report?" confirmText="Remove"
        message={confirm ? `"${confirm.title}" and its messages will be deleted.` : ''} busy={remove.isPending}
        onCancel={() => setConfirm(null)} onConfirm={() => remove.mutate(confirm)} />
    </>
  )
}

function Users() {
  const queryClient = useQueryClient()
  const { data, error } = useQuery({ queryKey: ['manage', 'users'], queryFn: () => api.get('/api/manage/users') })
  const toggle = useMutation({
    mutationFn: (u) => api.patch(`/api/manage/users/${u.id}/active`, { isActive: !u.isActive }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['manage', 'users'] })
  })

  return (
    <>
      <Alert>{error?.message || toggle.error?.message}</Alert>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Reports</th><th>2-step</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {data?.map((u) => (
              <tr key={u.id}>
                <td>{u.fullName}</td><td>{u.email}</td><td>{u.itemCount}</td><td>{u.mfaEnabled ? 'On' : 'Off'}</td>
                <td>{u.isActive ? 'Active' : 'Deactivated'}</td>
                <td><button className="btn btn-light btn-sm" onClick={() => toggle.mutate(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Audit() {
  const { data, error } = useQuery({ queryKey: ['manage', 'audit'], queryFn: () => api.get('/api/manage/audit?take=200') })
  return (
    <>
      <Alert>{error?.message}</Alert>
      <div className="table-wrap">
        <table>
          <thead><tr><th>When</th><th>User</th><th>Action</th><th>Details</th><th>IP</th></tr></thead>
          <tbody>
            {data?.map((a) => (
              <tr key={a.id}><td>{formatDateTime(a.createdAt)}</td><td>{a.userId ?? '–'}</td><td>{a.action}</td><td>{a.details}</td><td>{a.ipAddress}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
