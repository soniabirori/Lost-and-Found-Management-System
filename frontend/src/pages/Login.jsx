import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth'
import Field from '../components/Field'
import Alert from '../components/Alert'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const from = params.get('from')
  const safeFrom = from && from.startsWith('/') && !from.startsWith('//') ? from : '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [needsCode, setNeedsCode] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await login(email, password, needsCode ? code : null)
      if (result.mfaRequired) {
        setNeedsCode(true)
      } else {
        navigate(safeFrom, { replace: true })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={submit}>
        <h1>{needsCode ? 'Enter your code' : 'Sign in'}</h1>
        <Alert>{error}</Alert>

        {!needsCode ? (
          <>
            <Field label="Email" id="email">
              <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password" id="password">
              <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          </>
        ) : (
          <Field label="6-digit code from your authenticator app" id="code">
            <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </Field>
        )}

        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Please wait…' : needsCode ? 'Verify' : 'Sign in'}</button>

        {!needsCode && (
          <p className="muted center small">New here? <Link to="/register">See what you can do and create an account</Link></p>
        )}
      </form>
    </div>
  )
}
