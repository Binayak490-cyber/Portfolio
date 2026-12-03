/* Your private stats page: /api/stats?key=YOUR_STATS_KEY
 * Set STATS_KEY in Vercel (Settings -> Environment Variables) to any long secret word.
 * Without the right key it shows nothing. */
import { KEYS, redis } from './_lib/redis.js'
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Robots-Tag', 'noindex')
  const key = process.env.STATS_KEY
  if (!key || req.query.key !== key) return res.status(404).send('Not found')
  let riders = 0
  let rides = 0
  let resume = 0
  try {
    riders = Number((await redis('get', KEYS.riders)) || 0)
    rides = Math.max(riders, Number((await redis('get', KEYS.rides)) || 0))
    resume = Number((await redis('get', KEYS.resume)) || 0)
  } catch (e) {
    return res.status(e.status || 502).send(`Counter unavailable: ${e.message}`)
  }
  const rate = riders ? ((resume / riders) * 100).toFixed(1) : '0.0'
  const tile = (n, l) => `<div class="t"><b>${n.toLocaleString('en-IN')}</b><span>${l}</span></div>`
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  return res.status(200).send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Portfolio stats</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#2a1b45;color:#fff3e0;font:16px system-ui,sans-serif}
main{width:min(560px,92vw)}h1{font-size:20px;margin:0 0 16px;color:#ffc06a}.g{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}
.t{background:#3e2660;padding:16px;box-shadow:inset 0 0 0 2px #fff3e02e}.t b{display:block;font-size:30px}.t span{font-size:13px;opacity:.75}
p{font-size:13px;opacity:.6;margin-top:14px}</style></head><body><main><h1>Portfolio stats (private)</h1>
<div class="g">${tile(riders, 'riders (unique visitors)')}${tile(rides, 'rides (visits, 15 min apart)')}${tile(resume, 'resume downloads')}<div class="t"><b>${rate}%</b><span>of riders downloaded</span></div></div>
<p>Riders: each browser once. Rides: every visit, counted again after 15+ minutes away. Refresh for the latest numbers.</p></main></body></html>`)
}
