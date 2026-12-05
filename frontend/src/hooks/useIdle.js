import { useEffect, useState } from 'react'

// "Passive mode": true when the tab is hidden or nobody has touched the page
// for a while. Background checks (like the unread-messages badge) stop then.
export function useIdle(timeout = 2 * 60 * 1000) {
  const [idle, setIdle] = useState(false)

  useEffect(() => {
    let timer
    const active = () => {
      setIdle(false)
      clearTimeout(timer)
      timer = setTimeout(() => setIdle(true), timeout)
    }
    const visibility = () => (document.hidden ? setIdle(true) : active())
    const events = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart']

    events.forEach((e) => window.addEventListener(e, active, { passive: true }))
    document.addEventListener('visibilitychange', visibility)
    active()

    return () => {
      clearTimeout(timer)
      events.forEach((e) => window.removeEventListener(e, active))
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [timeout])

  return idle
}
