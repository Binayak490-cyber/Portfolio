/* Visitor count for the finish line. Counts each browser once (not every refresh) and stores
 * nothing about the visitor: the server keeps a single number. The endpoint (/api/visit) is
 * added when the site is deployed; until then, and inside the claude.ai preview, there is no
 * number and the finish card simply leaves it out. */
const KEY = 'voxel-ride-rider'
let promise = null
export function riderNumber() {
  if (promise) return promise
  promise = (async () => {
    // Preview on your own computer: add ?rider=1284 to the address to see how the number looks.
    if (import.meta.env.DEV) return Number(new URLSearchParams(location.search).get('rider')) || null
    if (import.meta.env.MODE === 'artifact') return null
    try {
      const mine = Number(localStorage.getItem(KEY)) || 0
      if (mine) return mine // already counted: keep the same rider number
      const r = await fetch('/api/visit', { method: 'POST' })
      if (!r.ok) return null
      const { n } = await r.json()
      if (Number.isFinite(n) && n > 0) {
        localStorage.setItem(KEY, String(n))
        return n
      }
    } catch {
      /* offline or no counter yet */
    }
    return null
  })()
  return promise
}

/* Rides: every visit, like views. A ride is counted when someone arrives after 15+ minutes away;
 * reloads and quick back-and-forth inside that window count once. "Away" is measured from the
 * last moment the page was open, so a long ride is never split into several. Returns the total
 * rides so far (read fresh every visit), shown on the ride pass next to the rider's own ticket. */
const SEEN = 'voxel-ride-last-seen'
const GAP = 15 * 60 * 1000
let ridesPromise = null
export function rideTotal() {
  if (ridesPromise) return ridesPromise
  ridesPromise = (async () => {
    // Preview on your own computer: add ?rides=1284 to the address to see how the total looks.
    if (import.meta.env.DEV) return Number(new URLSearchParams(location.search).get('rides')) || null
    if (import.meta.env.MODE === 'artifact') return null
    try {
      await riderNumber() // a brand-new visitor becomes a rider first
      let last = 0
      try {
        last = Number(localStorage.getItem(SEEN)) || 0
      } catch {
        /* storage blocked: treat as a new ride */
      }
      const fresh = Date.now() - last > GAP
      keepSeen()
      const r = await fetch('/api/ride', { method: fresh ? 'POST' : 'GET', cache: 'no-store' })
      if (!r.ok) return null
      const { n } = await r.json()
      return Number.isFinite(n) && n > 0 ? n : null
    } catch {
      return null
    }
  })()
  return ridesPromise
}
/* Note "still here" now, every minute while the tab is open, and when it is hidden or closed. */
function keepSeen() {
  const mark = () => {
    try {
      localStorage.setItem(SEEN, String(Date.now()))
    } catch {
      /* storage blocked */
    }
  }
  mark()
  setInterval(() => document.visibilityState === 'visible' && mark(), 60 * 1000)
  addEventListener('pagehide', mark)
  document.addEventListener('visibilitychange', mark)
}

/* Resume downloads: counted once per browser, privately (see api/stats.js). */
const RKEY = 'voxel-ride-resume-counted'
export function countResumeDownload() {
  if (import.meta.env.DEV || import.meta.env.MODE === 'artifact') return
  try {
    if (localStorage.getItem(RKEY)) return
    localStorage.setItem(RKEY, '1')
    // keepalive lets the request finish even as the PDF download starts
    fetch('/api/resume', { method: 'POST', keepalive: true }).catch(() => {})
  } catch {
    /* storage blocked: skip */
  }
}
/** The public download count, only when switched on in portfolioData.js (and RESUME_PUBLIC=1 on
 *  the server). Rounded down to a tidy figure, and hidden below the minimum. */
export async function publicResumeCount({ show, min }) {
  if (!show || import.meta.env.DEV || import.meta.env.MODE === 'artifact') return null
  try {
    const r = await fetch('/api/resume')
    if (!r.ok) return null
    const { n } = await r.json()
    if (!(n >= min)) return null
    const step = n >= 1000 ? 100 : 50
    return Math.floor(n / step) * step
  } catch {
    return null
  }
}
