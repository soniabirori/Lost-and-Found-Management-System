import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api, fieldErrors } from '../api'
import { useAuth } from '../auth'
import ItemForm, { toFormData } from '../components/ItemForm'
import Alert from '../components/Alert'
import NotFound from './NotFound'

export default function EditItem() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [values, setValues] = useState(null)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['item', id, user?.id ?? 0],
    queryFn: () => api.get(`/api/items/${id}`)
  })

  if (isLoading) return <div className="page-loading" aria-busy="true" />
  if (error || !data?.isOwner) return <NotFound />

  const { item } = data

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      await api.upload(`/api/items/${id}`, toFormData(values), 'PUT')
      queryClient.invalidateQueries({ queryKey: ['items'] })
      queryClient.invalidateQueries({ queryKey: ['item', id] })
      queryClient.invalidateQueries({ queryKey: ['mine'] })
      queryClient.invalidateQueries({ queryKey: ['home'] })
      navigate('/my-reports', { state: { notice: 'Item updated.' } })
    } catch (err) {
      setErrors(fieldErrors(err))
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="narrow">
      <Link to="/my-reports" className="back-link">← Back to My reports</Link>
      <div className="page-head"><h1>Edit item</h1></div>
      <form className="card form-card" onSubmit={submit}>
        <Alert>{message}</Alert>
        <ItemForm
          initial={{
            type: item.type, title: item.title, category: item.category, description: item.description || '',
            location: item.location, eventDate: item.eventDate, photoUrl: item.photoUrl
          }}
          errors={errors}
          onChange={setValues}
        />
        <div className="form-actions">
          <Link to="/my-reports" className="btn btn-light">Cancel</Link>
          <button className="btn btn-primary" disabled={busy || !values}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </div>
  )
}
