import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../auth'
import { useIdle } from '../hooks/useIdle'
import AccessibilityPanel from './AccessibilityPanel'
import Icon from './Icon'
import ErrorBoundary from './ErrorBoundary'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const idle = useIdle()

  // Collapsible left menu (remembered); on phones it slides in over the page.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('lf-sidebar') === 'collapsed')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [a11yOpen, setA11yOpen] = useState(false)
  const a11yRef = useRef(null)

  useEffect(() => {
    localStorage.setItem('lf-sidebar', collapsed ? 'collapsed' : 'open')
  }, [collapsed])

  useEffect(() => {
    setMobileOpen(false)
    setA11yOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!a11yOpen) return
    const close = (e) => {
      if (a11yRef.current && !a11yRef.current.contains(e.target)) setA11yOpen(false)
    }
    const esc = (e) => e.key === 'Escape' && setA11yOpen(false)
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [a11yOpen])

  // Unread badge: checks once a minute ONLY while the user is active and the tab is visible.
  const unread = useQuery({
    queryKey: ['unread'],
    queryFn: () => api.get('/api/messages/unread-count'),
    enabled: !!user,
    refetchInterval: idle ? false : 60 * 1000
  })

  function search(e) {
    e.preventDefault()
    const value = new FormData(e.currentTarget).get('q')?.toString().trim()
    navigate(value ? `/browse?search=${encodeURIComponent(value)}` : '/browse')
  }

  const firstName = user?.fullName?.split(' ')[0]

  const links = [
    { to: '/', label: 'Home', icon: 'home', end: true },
    { to: '/browse', label: 'Browse items', icon: 'search' },
    { to: '/report?type=Lost', label: 'Report lost', icon: 'lost' },
    { to: '/report?type=Found', label: 'Report found', icon: 'found' },
    { to: '/help', label: 'Help & FAQ', icon: 'help' }
  ]
  const accountLinks = user
    ? [
        { to: '/my-reports', label: 'My reports', icon: 'list' },
        { to: '/messages', label: 'Messages', icon: 'chat', badge: unread.data },
        { to: '/settings', label: 'Settings', icon: 'settings' },
        ...(user.canModerate ? [{ to: '/manage', label: 'Moderation', icon: 'shield' }] : [])
      ]
    : []

  return (
    <div className={`shell ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`}>
      <a href="#main" className="skip-link">Skip to content</a>

      <aside className="sidebar" aria-label="Main menu">
        <div className="sidebar-top">
          <Link to="/" className="brand" aria-label="Lost and Found home">
            <span className="brand-mark"><Icon name="search" size={18} /></span>
            <span className="brand-text">Lost<span className="amp">&amp;</span>Found</span>
          </Link>
          <button type="button" className="icon-btn collapse-btn" onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand menu' : 'Collapse menu'} aria-expanded={!collapsed}>
            <Icon name="chevron" />
          </button>
          <button type="button" className="icon-btn close-btn" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <Icon name="close" />
          </button>
        </div>

        <nav className="nav">
          {links.map((l) => <SideLink key={l.to} {...l} />)}
          {accountLinks.length > 0 && <div className="nav-label">Your account</div>}
          {accountLinks.map((l) => <SideLink key={l.to} {...l} />)}
        </nav>

        <div className="sidebar-bottom">
          {user ? (
            <div className="me">
              <span className="avatar" aria-hidden="true">{firstName?.[0]?.toUpperCase()}</span>
              <span className="me-name">{user.fullName}</span>
              <button type="button" className="icon-btn" onClick={async () => { await logout(); navigate('/') }}
                aria-label="Sign out" title="Sign out">
                <Icon name="logout" />
              </button>
            </div>
          ) : (
            <div className="guest-actions">
              <Link to="/login" className="btn btn-light btn-block">Sign in</Link>
            </div>
          )}
        </div>
      </aside>

      <div className="backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />

      <div className="main-col">
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Icon name="menu" />
          </button>

          <form className="top-search" role="search" onSubmit={search}>
            <Icon name="search" size={18} />
            <input name="q" type="search" placeholder="Search phones, wallets, keys…" aria-label="Search items" />
          </form>

          <div className="topbar-actions">
            <div className="popover-wrap" ref={a11yRef}>
              <button type="button" className="icon-btn a11y-btn" aria-haspopup="dialog" aria-expanded={a11yOpen}
                onClick={() => setA11yOpen(!a11yOpen)} title="Display settings">
                <span aria-hidden="true">Aa</span>
                <span className="sr-only">Display settings</span>
              </button>
              {a11yOpen && (
                <div className="popover" role="dialog" aria-label="Display settings">
                  <AccessibilityPanel />
                </div>
              )}
            </div>
            <Link to="/report" className="btn btn-primary quick-report">
              <Icon name="plus" size={18} /><span>Report item</span>
            </Link>
            {!user && <Link to="/login" className="btn btn-light hide-sm">Sign in</Link>}
          </div>
        </header>

        <main id="main" className="content" tabIndex={-1}>
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>

        <footer className="footer">
          <span>© {new Date().getFullYear()} Lost &amp; Found Management System</span>
          <span>Helping people get their things back.</span>
        </footer>
      </div>
    </div>
  )
}

function SideLink({ to, label, icon, badge, end }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} title={label}>
      <Icon name={icon} />
      <span className="nav-text">{label}</span>
      {badge > 0 && <span className="badge-count" aria-label={`${badge} unread`}>{badge}</span>}
    </NavLink>
  )
}
