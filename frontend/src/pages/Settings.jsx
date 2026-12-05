import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { api, fieldErrors } from '../api'
import { useAuth } from '../auth'
import AccessibilityPanel from '../components/AccessibilityPanel'
import Field from '../components/Field'
import Alert from '../components/Alert'

export default function Settings() {
  const { user, setUser, applySession } = useAuth()

  // Profile
  const [profile, setProfile] = useState({ fullName: user.fullName, phone: user.phone || '' })
  const [profileMsg, setProfileMsg] = useState('')
  const [profileErr, setProfileErr] = useState({})

  async function saveProfile(e) {
    e.preventDefault()
    setProfileMsg('')
    setProfileErr({})
    try {
      setUser(await api.put('/api/auth/me', { fullName: profile.fullName, phone: profile.phone || null }))
      setProfileMsg('Profile saved.')
    } catch (err) {
      setProfileErr(fieldErrors(err))
      setProfileMsg('')
    }
  }

  // MFA
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [mfaMsg, setMfaMsg] = useState('')
  const [mfaErr, setMfaErr] = useState('')

  async function startMfa() {
    setMfaErr('')
    try {
      setSetup(await api.post('/api/auth/mfa/setup'))
    } catch (err) {
      setMfaErr(err.message)
    }
  }

  async function confirmMfa(e) {
    e.preventDefault()
    setMfaErr('')
    try {
      applySession(await api.post('/api/auth/mfa/enable', { code }))
      setSetup(null)
      setMfaMsg('Two-step verification is on. You will be asked for a code each time you sign in.')
    } catch (err) {
      setMfaErr(err.message)
    }
  }

  return (
    <div className="narrow">
      <div className="page-head">
        <span className="kicker">Your account</span>
        <h1>Settings</h1>
      </div>

      <section className="card settings-section">
        <h2 className="h3">Display &amp; accessibility</h2>
        <p className="muted small">Saved to your account, so it follows you on every device.</p>
        <AccessibilityPanel />
      </section>

      <form className="card settings-section" onSubmit={saveProfile}>
        <h2 className="h3">Profile</h2>
        <Alert type="success">{profileMsg}</Alert>
        <div className="grid-2">
          <Field label="Full name" id="s-name" error={profileErr.fullName}>
            <input id="s-name" required value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} />
          </Field>
          <Field label="Phone" id="s-phone" error={profileErr.phone}>
            <input id="s-phone" type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
          </Field>
        </div>
        <p className="muted small">Email: {user.email}</p>
        <button className="btn btn-primary">Save profile</button>
      </form>

      <section className="card settings-section">
        <h2 className="h3">Two-step verification</h2>
        <Alert type="success">{mfaMsg}</Alert>
        <Alert>{mfaErr}</Alert>
        {user.mfaEnabled ? (
          <p><span className="pill pill-brand">On</span> Your account is protected with an authenticator app.</p>
        ) : !setup ? (
          <>
            <p className="muted">Add a second step to sign-in using a free app such as Google Authenticator or Microsoft Authenticator.</p>
            <button className="btn btn-primary" onClick={startMfa}>Turn on two-step verification</button>
          </>
        ) : (
          <form onSubmit={confirmMfa} className="mfa-setup">
            <ol>
              <li>Open your authenticator app and scan this code:</li>
            </ol>
            <div className="qr"><QRCodeSVG value={setup.otpAuthUri} size={168} /></div>
            <p className="muted small">Can't scan? Enter this key: <code>{setup.secret}</code></p>
            <Field label="Enter the 6-digit code from the app" id="mfa-code">
              <input id="mfa-code" inputMode="numeric" maxLength={6} pattern="\d{6}" required value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            </Field>
            <button className="btn btn-primary">Confirm</button>
          </form>
        )}
      </section>
    </div>
  )
}
