/* Tiny Upstash Redis client (REST). Set up once in Vercel: Storage -> add "Upstash for Redis"
 * to this project, which creates KV_REST_API_URL and KV_REST_API_TOKEN. Only plain numbers are
 * stored: no names, no IP addresses, nothing about the visitor. */
export const KEYS = { riders: 'voxel-ride-riders', rides: 'voxel-ride-rides', resume: 'voxel-ride-resume' }
export async function redis(cmd, ...args) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw Object.assign(new Error('counter not set up'), { status: 503 })
  const r = await fetch(`${url}/${[cmd, ...args].map(encodeURIComponent).join('/')}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
  const { result } = await r.json()
  return result
}
