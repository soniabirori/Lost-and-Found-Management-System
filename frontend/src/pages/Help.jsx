import { Link } from 'react-router-dom'

const faqs = [
  ['Do I need an account to look for my item?', 'No. Anyone can browse and search. You only need an account to report an item or contact someone, and you can even start a report first and create the account at the end.'],
  ['How do I report a lost item?', 'Click "Report lost", describe the item, say where and when you lost it, and add a photo if you have one.'],
  ['I found something. What should I do?', 'Click "Report found" and say where you found it. Tip: keep one detail back (a sticker, a scratch) so you can check that the person who contacts you is the real owner.'],
  ['Who can see my email and phone number?', 'Nobody on the public pages. They are only shown to the person you exchange messages with.'],
  ['What happens when an item is returned?', 'Open My reports and click "Mark returned". The item disappears from the default search and nobody can message about it any more.'],
  ['Why is my password rejected?', 'We require at least 10 characters with upper- and lowercase letters, a number and a symbol, and we refuse very common passwords. This protects your account.'],
  ['What is two-step verification?', 'After your password you also type a 6-digit code from an authenticator app on your phone. Even if someone learns your password, they cannot sign in.'],
  ['Can I make the text bigger or use dark mode?', 'Yes. Click the "Aa" button at the top of any page to change the theme (light, dark, high contrast) and the text size.']
]

export default function Help() {
  return (
    <div className="narrow">
      <div className="page-head">
        <span className="kicker">Help</span>
        <h1>Questions &amp; answers</h1>
        <p className="muted">Everything you need to know before and after creating an account.</p>
      </div>

      <div className="faq">
        {faqs.map(([question, answer]) => (
          <details key={question} className="card">
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>

      <div className="card help-cta">
        <h2 className="h3">Ready?</h2>
        <p className="muted">Start with a search, or report an item in under a minute.</p>
        <Link to="/browse" className="btn btn-light">Browse items</Link>{' '}
        <Link to="/report" className="btn btn-primary">Report an item</Link>
      </div>
    </div>
  )
}
