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
