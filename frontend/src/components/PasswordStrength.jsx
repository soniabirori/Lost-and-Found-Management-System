// Live checklist that mirrors the server's password rules,
// so people see what's missing BEFORE they submit.
export function passwordChecks(password, minLength = 10) {
  return [
    { ok: password.length >= minLength, text: `At least ${minLength} characters` },
    { ok: /[A-Z]/.test(password), text: 'An uppercase letter' },
    { ok: /[a-z]/.test(password), text: 'A lowercase letter' },
    { ok: /\d/.test(password), text: 'A number' },
    { ok: /[^A-Za-z0-9]/.test(password), text: 'A symbol (! ? # @ …)' }
  ]
}

export default function PasswordStrength({ password, minLength = 10 }) {
  const checks = passwordChecks(password, minLength)
  const score = checks.filter((c) => c.ok).length
  const label = ['Very weak', 'Very weak', 'Weak', 'Fair', 'Good', 'Strong'][score]

  return (
    <div className="pw-strength" aria-live="polite">
      <div className="pw-bar" data-score={score}><span style={{ width: `${(score / 5) * 100}%` }} /></div>
      <div className="pw-label">Strength: <strong>{label}</strong></div>
      <ul className="pw-checks">
        {checks.map((c) => (
          <li key={c.text} className={c.ok ? 'ok' : ''}>
            <span aria-hidden="true">{c.ok ? '✓' : '•'}</span> {c.text}
          </li>
        ))}
      </ul>
    </div>
  )
}
