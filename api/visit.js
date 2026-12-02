/* POST /api/visit -> { n }: one more rider. The browser calls this once, ever. */
import { KEYS, redis } from './_lib/redis.js'
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' })
  res.setHeader('Cache-Control', 'no-store')
  try {
    return res.status(200).json({ n: Number(await redis('incr', KEYS.riders)) })
  } catch (e) {
    return res.status(e.status || 502).json({ error: e.message })
  }
}
