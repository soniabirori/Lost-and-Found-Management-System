import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { api, fieldErrors } from '../api'
import { useAuth } from '../auth'
import { useMeta } from '../hooks/useMeta'
import ItemForm, { toFormData } from '../components/ItemForm'
import PasswordStrength from '../components/PasswordStrength'
import Field from '../components/Field'
import Alert from '../components/Alert'

// "Don't ask for an account first": anyone can fill in the report.
// Guests add their details at the end and ONE button sends both together.
export default function Report() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, applySession } = useAuth()
  const { data: meta } = useMeta()

  const [item, setItem] = useState(null)
  const [account, setAccount] = useState({ fullName: '', email: '', phone: '', password: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const initialType = params.get('type') === 'Found' ? 'Found' : 'Lost'
  const setField = (name) => (e) => setAccount((a) => ({ ...a, [name]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      const form = toFormData(item)
      let created
      if (user) {
        created = await api.upload('/api/items', form)
      } else {
        form.append('FullName', account.fullName)
        form.append('Email', account.email)
        form.append('Phone', account.phone)
        form.append('Password', account.password)
        const result = await api.upload('/api/items/guest', form)
        applySession(result.auth)
        created = result.item
      }
      queryClient.invalidateQueries({ queryKey: ['items'] })
      queryClient.invalidateQueries({ queryKey: ['home'] })
      queryClient.invalidateQueries({ queryKey: ['mine'] })
      navigate(`/items/${created.id}`)
    } catch (err) {
      setErrors(fieldErrors(err))
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="narrow">
      <div className="page-head">
        <span className="kicker">Report an item</span>
        <h1>Tell us what happened</h1>
        <p className="muted">It takes about a minute. {user ? '' : 'No account needed to start, we ask for your details at the end.'}</p>
      </div>

      <form className="card form-card" onSubmit={submit} noValidate={false}>
        <Alert>{message}</Alert>

        <ItemForm key={initialType} initial={{ type: initialType }} errors={errors} onChange={setItem} />

        {!user && (
          <section className="guest-section" aria-labelledby="guest-title">
            <h2 id="guest-title" className="h3">Your details</h2>
            <p className="muted small">So the {item?.type === 'Found' ? 'owner' : 'finder'} can reach you. Your email and phone are never shown publicly. Already have an account? <Link to="/login?from=/report">Sign in</Link></p>
            <div className="grid-2">
              <Field label="Full name" id="fullName" error={errors.fullName}>
                <input id="fullName" required autoComplete="name" value={account.fullName} onChange={setField('fullName')} />
              </Field>
              <Field label="Email" id="email" error={errors.email}>
                <input id="email" type="email" required autoComplete="email" value={account.email} onChange={setField('email')} />
              </Field>
              <Field label="Phone (optional)" id="phone" error={errors.phone}>
                <input id="phone" type="tel" autoComplete="tel" value={account.phone} onChange={setField('phone')} />
              </Field>
              <Field label="Create a password" id="password" error={errors.password}>
                <input id="password" type="password" required autoComplete="new-password" value={account.password} onChange={setField('password')} />
              </Field>
            </div>
            <PasswordStrength password={account.password} minLength={meta?.passwordMinLength} />
          </section>
        )}

        <button className="btn btn-primary btn-lg btn-block" disabled={busy || !item}>
          {busy ? 'Submitting…' : user ? 'Submit report' : 'Submit report & create account'}
        </button>
      </form>
    </div>
  )
}
