import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../auth'
import ItemCard from '../components/ItemCard'
import Icon from '../components/Icon'

export default function Home() {
  const navigate = useNavigate()
  const { user } = useAuth()

  // ONE request fills the whole page: statistics + newest items.
  const { data, isLoading } = useQuery({ queryKey: ['home'], queryFn: () => api.get('/api/home') })
  const stats = data?.stats

  function search(e) {
    e.preventDefault()
    const q = new FormData(e.currentTarget).get('q')?.toString().trim()
    navigate(q ? `/browse?search=${encodeURIComponent(q)}` : '/browse')
  }

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-text">
          <span className="eyebrow">Your community lost &amp; found</span>
          <h1>Lost something?<br /><span className="soft">Let's bring it back.</span></h1>
          <p className="lead">Report a lost or found item in under a minute, search what others have posted, and message the owner privately.</p>

          <form className="hero-search" role="search" onSubmit={search}>
            <Icon name="search" />
            <input name="q" placeholder="Search for a phone, wallet, keys…" aria-label="Search items" />
            <button className="btn btn-primary" type="submit">Search</button>
          </form>

          <div className="quick-actions" aria-label="Quick actions">
            <Link to="/report?type=Lost" className="quick lost"><Icon name="lost" /> I lost something</Link>
            <Link to="/report?type=Found" className="quick found"><Icon name="found" /> I found something</Link>
          </div>
        </div>

        <div className="stats" aria-busy={isLoading}>
          <Stat value={stats?.returned} label="Items reunited" tone="found" />
          <Stat value={stats?.openLost} label="Still being searched for" tone="lost" />
          <Stat value={stats?.openFound} label="Found, waiting for owners" tone="brand" />
          <Stat value={stats?.members} label="Community members" tone="gold" />
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <span className="kicker">Latest reports</span>
            <h2>Recently posted</h2>
          </div>
          <Link to="/browse" className="btn btn-outline">View all</Link>
        </div>
        {isLoading ? <div className="skeleton-grid" /> : data?.recent.length ? (
          <div className="card-grid">{data.recent.map((item) => <ItemCard key={item.id} item={item} />)}</div>
        ) : (
          <div className="empty">No reports yet. Be the first to post one!</div>
        )}
      </section>

      <section className="section">
        <div className="section-head center">
          <div>
            <span className="kicker">How it works</span>
            <h2>Three steps to get it back</h2>
          </div>
        </div>
        <ol className="steps">
          <li><span className="step-num">1</span><h3>Report it</h3><p>Post what you lost or found, where and when, with a photo. No account needed to start.</p></li>
          <li><span className="step-num">2</span><h3>Connect</h3><p>Search and filter reports, then message the owner or finder privately.</p></li>
          <li><span className="step-num">3</span><h3>Reunite</h3><p>Meet up, hand it back, and mark the item as returned.</p></li>
        </ol>
      </section>

      {!user && (
        <section className="cta">
          <div>
            <h2>Found something today?</h2>
            <p>Start the report now. We only ask for your details at the end.</p>
          </div>
          <Link to="/report?type=Found" className="btn btn-light btn-lg">Report a found item</Link>
        </section>
      )}
    </div>
  )
}

function Stat({ value, label, tone }) {
  return (
    <div className={`stat stat-${tone}`}>
      <div className="stat-number">{value ?? '–'}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}
