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

---

# API load test: baseline vs optimization

## Workload (repeatable)
- **Script:** `loadtest/loadtest.mjs` (Node.js, no packages). Run from the repo folder with the API running:
  ```powershell
  node loadtest/loadtest.mjs baseline    # with "Performance": { "UseCache": false }
  node loadtest/loadtest.mjs optimized   # with "Performance": { "UseCache": true }
  ```
- **Requests:** the two busiest read endpoints a visitor hits, in rotation: `GET /api/home`, `GET /api/items?status=Open&page=1&pageSize=12`, `GET /api/items?search=phone&status=All&page=1&pageSize=12`
- **Concurrency and duration:** 20 virtual users, 5-second warm-up, then 30 seconds measured
- **Environment:** the team leader's laptop, API run from Visual Studio (Ctrl + F5), SQL Server Express on the same machine, the same small synthetic dataset for both runs
- **Raw results:** `loadtest/results/baseline.json` and `loadtest/results/optimized.json`

## Bottleneck found
With the cache switched off, every request runs SQL queries (a count, a filtered and sorted page, and for the home page grouped statistics). Under 20 concurrent users the database became the bottleneck: requests queued, p95 latency reached 2.7 seconds, and some requests hit the 10-second timeout (2% errors).

## Optimization
A server-side memory cache (`Services/AppCache.cs`) keeps search results for 30 seconds and the home page for 60 seconds. Correctness and security are preserved:
- the cache is **thrown away immediately** whenever an item is created, edited, returned or deleted (`CacheVersion`), so users never see stale data after a change;
- only **public** read endpoints are cached; nothing user-specific or protected (my items, messages, moderation) is cached, and access controls still run on every request.

## Results (same workload, same machine)

| Metric | Baseline (cache off) | Optimized (cache on) | Change |
|---|---|---|---|
| Requests measured | 639 | 79,577 | |
| Requests per second | 20.8 | 2,652.5 | **about 127 times more** |
| Error rate | 2.03 % | 0 % | errors removed |
| Average latency | 948.4 ms | 7.5 ms | -99 % |
| p50 latency | 571.3 ms | 6.8 ms | -99 % |
| **p95 latency** | **2,720 ms** | **12.5 ms** | **-99.5 %** |
| p99 latency | 10,013.9 ms (timeouts) | 14.2 ms | -99.9 % |

## Limitations and trade-offs
- Measured on one laptop with a small dataset and a Debug build; absolute numbers will differ on a server, but both runs used identical conditions, so the comparison is fair.
- A cached list can be at most 30 to 60 seconds old **only** if the data changes outside the API; changes made through the API clear the cache at once.
- The cache lives in the memory of one server. With several servers, a shared cache (for example Redis) would be needed.
- The cache uses a little extra memory: one entry per distinct search, expiring after 30 seconds.
