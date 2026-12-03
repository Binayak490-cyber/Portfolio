/* Rides: every visit, like views. The browser only POSTs when it has been away 15+ minutes, so
 * reloads and quick back-and-forth count once.
 * POST /api/ride -> { n }: one more ride.   GET /api/ride -> { n }: the current total.
 * Rides can never be fewer than riders (every rider took at least one ride), so the count starts
 * level with the rider counter instead of from zero. */
import { KEYS, redis } from './_lib/redis.js'
export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') return res.status(405).json({ error: 'GET or POST only' })
  res.setHeader('Cache-Control', 'no-store')
  try {
    let n = Number(req.method === 'POST' ? await redis('incr', KEYS.rides) : await redis('get', KEYS.rides)) || 0
    const riders = Number(await redis('get', KEYS.riders)) || 0
    if (n < riders) {
      n = riders
      await redis('set', KEYS.rides, String(n))
    }
    return res.status(200).json({ n })
  } catch (e) {
    return res.status(e.status || 502).json({ error: e.message })
  }
}
