# Performance & quality audit (Lighthouse)

**Date:** 7 December 2026 · **Tested on:** production build served by the API (`https://localhost:7088`), Chrome Lighthouse, desktop.

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Home (`/`) | 95 | 93 | 100 | 100 |
| Browse (`/browse`) | 98 | 95 | 100 | 100 |

![Lighthouse: Home](lighthouse-home.png)
![Lighthouse: Browse](lighthouse-browse.png)

## What makes the app fast
- **One request per screen:** the home page is filled by a single call, `GET /api/home` (statistics + newest items).
- **Downloaded once:** categories and date limits come from `GET /api/meta`, cached by the browser for 1 hour, so dropdowns never call the server.
- **Server cache:** search results (30 s) and the home page (60 s) are kept in memory and thrown away as soon as an item changes.
- **Client cache (TanStack Query):** data already on screen is reused for 60 seconds instead of asking again.
- **Passive mode:** no background requests while the tab is hidden or the user is idle for 2 minutes.
- **Smaller downloads:** compressed responses, lazy-loaded images, results in pages of 12, no icon library (inline icons).
- **Health check:** `GET /api/health` answers *Healthy* only when the API **and** the database are reachable.

## Accessibility fixes after this audit
- The green accent colour used for small labels ("BROWSE", item categories) was darkened from `#3e8a5e` to `#2f6e4b` so the text contrast passes WCAG AA (from 3.96:1 to 5.4:1).
- The Browse page now has a hidden "Results" heading, so headings go in order (h1 → h2 → h3) for screen-reader users.

## Already built in for accessibility
Light, dark and high-contrast themes; text size from 80 % to 160 %; "Skip to content" link; keyboard-friendly menus, dialogs and forms; labels on every input; respects "reduce motion".
