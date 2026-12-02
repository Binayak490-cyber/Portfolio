/* POST /api/resume -> { n }: one more resume download (each browser counts once).
 * GET  /api/resume -> { n }: only answered when the public line is switched on (RESUME_PUBLIC=1),
 * so the number stays private until you decide to show it. */
import { KEYS, redis } from './_lib/redis.js'
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    if (req.method === 'POST') return res.status(200).json({ n: Number(await redis('incr', KEYS.resume)) })
    if (req.method === 'GET') {
      if (process.env.RESUME_PUBLIC !== '1') return res.status(404).json({ error: 'private' })
      return res.status(200).json({ n: Number((await redis('get', KEYS.resume)) || 0) })
    }
    return res.status(405).json({ error: 'GET or POST' })
  } catch (e) {
    return res.status(e.status || 502).json({ error: e.message })
  }
}
