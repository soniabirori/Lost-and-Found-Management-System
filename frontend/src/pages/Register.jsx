import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { useMeta } from '../hooks/useMeta'
import { fieldErrors } from '../api'
import Field from '../components/Field'
import Alert from '../components/Alert'
import PasswordStrength from '../components/PasswordStrength'
import Icon from '../components/Icon'

// Shows WHAT the account is for before asking for anything.
export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const { data: meta } = useMeta()
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage('')
    try {
      await register({ ...form, phone: form.phone || null })
      navigate('/')
    } catch (err) {
      setErrors(fieldErrors(err))
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="register">
      <section className="services">
        <span className="kicker">Why an account?</span>
        <h1>Everything you can do</h1>
        <ul>
          <li><Icon name="lost" /> <div><strong>Report lost items</strong><span>with a photo, place and date</span></div></li>
          <li><Icon name="found" /> <div><strong>Report found items</strong><span>so the owner can find them</span></div></li>
          <li><Icon name="chat" /> <div><strong>Message privately</strong><span>your contact details stay hidden</span></div></li>
          <li><Icon name="list" /> <div><strong>Track your reports</strong><span>edit them and mark them as returned</span></div></li>
        </ul>
        <p className="muted small">Browsing and searching are free without an account. You can also <Link to="/report">start a report first</Link> and add your details at the end.</p>
      </section>

      <form className="card auth-card" onSubmit={submit}>
        <h2>Create your account</h2>
        <Alert>{message}</Alert>
        <Field label="Full name" id="fullName" error={errors.fullName}>
          <input id="fullName" autoComplete="name" required value={form.fullName} onChange={set('fullName')} />
        </Field>
        <Field label="Email" id="email" error={errors.email}>
          <input id="email" type="email" autoComplete="email" required value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Phone (optional)" id="phone" error={errors.phone}>
          <input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
        </Field>
        <Field label="Password" id="password" error={errors.password}>
          <input id="password" type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} />
        </Field>
        <PasswordStrength password={form.password} minLength={meta?.passwordMinLength} />
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <p className="muted center small">Already have an account? <Link to="/login">Sign in</Link></p>
      </form>
    </div>
  )
}
