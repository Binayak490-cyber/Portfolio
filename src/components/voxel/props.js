import { rng } from '../../lib/path.js'
import { voxGeo } from './blocks.jsx'

/** Layered rock spire of 0.25 blocks with moss on top. */
export function spireGeo(seed = 1) {
  const r = rng(seed)
  const b = []
  const bands = ['#8f8a82', '#9e978c', '#7d7870', '#a8a093', '#8a7f72']
  const H = 3.5 + r() * 1.5
  for (let y = 0; y < H; y += 0.25) {
    const rad = 0.95 - (y / H) * 0.55 + Math.sin(y * 2.3 + seed) * 0.08
    for (let x = -1.25; x <= 1.25; x += 0.25)
      for (let z = -1.25; z <= 1.25; z += 0.25) {
        const d = Math.hypot(x * (1 + Math.sin(y + seed) * 0.15), z)
        if (d > rad || d < rad - 0.5) continue
        b.push([x, y + 0.125, z, 0.25, 0.25, 0.25, r() < 0.12 ? '#6f6a63' : bands[Math.floor(y * 1.6) % bands.length]])
      }
  }
  for (let x = -0.5; x <= 0.5; x += 0.25) for (let z = -0.5; z <= 0.5; z += 0.25) if (Math.hypot(x, z) < 0.55 && r() < 0.85) b.push([x, H + 0.125, z, 0.25, 0.25, 0.25, r() < 0.5 ? '#7f9a45' : '#6b8a3f'])
  return voxGeo(b)
}
/** Mossy boulder cluster. */
export function boulderGeo(seed = 2) {
  const r = rng(seed)
  const b = []
  for (const [cx, cz, rad] of [[0, 0, 0.6], [0.55, 0.2, 0.38], [-0.4, 0.3, 0.32]])
    for (let x = -rad; x <= rad + 1e-6; x += 0.2)
      for (let y = 0; y <= rad * 1.2; y += 0.2)
        for (let z = -rad; z <= rad + 1e-6; z += 0.2) {
          const q = (x / rad) ** 2 + ((y - rad * 0.3) / (rad * 0.9)) ** 2 + (z / rad) ** 2
          if (q > 1 || q < 0.4) continue // shell only
          const top = y > rad * 0.7
          b.push([cx + x, y + 0.1, cz + z, 0.2, 0.2, 0.2, top && r() < 0.7 ? (r() < 0.5 ? '#7f9a45' : '#8fa850') : r() < 0.3 ? '#7b7b77' : '#929089'])
        }
  return voxGeo(b)
}
/** Fallen log with rings, bark and a few mushrooms. */
export function logGeo() {
  const b = []
  for (let z = -1; z <= 1; z += 0.25)
    for (let a = 0; a < 12; a++) {
      const t = (a / 12) * Math.PI * 2
      b.push([Math.round(Math.cos(t) * 0.25 * 8) / 8, 0.28 + Math.round(Math.sin(t) * 0.25 * 8) / 8, z, 0.14, 0.14, 0.26, (a + z * 4) % 3 ? '#6b4a30' : '#56391f'])
    }
  for (const z of [-1.1, 1.1]) for (let x = -0.19; x <= 0.2; x += 0.125) for (let y = 0.09; y <= 0.48; y += 0.125) if (Math.hypot(x, y - 0.28) < 0.26) b.push([x, y, z, 0.125, 0.125, 0.05, Math.hypot(x, y - 0.28) < 0.12 ? '#c9a46b' : '#b38a55'])
  b.push([0.15, 0.56, -0.4, 0.16, 0.06, 0.16, '#d8362f'], [0.15, 0.52, -0.4, 0.05, 0.06, 0.05, '#f3ead8'], [-0.1, 0.56, 0.5, 0.2, 0.06, 0.2, '#c79a6a'])
  for (let z = -0.8; z <= 0.8; z += 0.4) b.push([0, 0.55, z, 0.2, 0.04, 0.2, '#7f9a45'])
  return voxGeo(b)
}
/** Dry shrub of thin twigs. */
export const shrubGeo = () =>
  voxGeo([[0, 0.1, 0, 0.06, 0.2, 0.06, '#7a5a38'], [0.1, 0.22, 0, 0.18, 0.04, 0.04, '#8a6a44'], [-0.08, 0.26, 0.05, 0.14, 0.04, 0.04, '#8a6a44'], [0.02, 0.32, -0.06, 0.04, 0.14, 0.04, '#9a7a4a'], [0.16, 0.28, 0.03, 0.08, 0.08, 0.08, '#a3a052'], [-0.13, 0.3, 0.06, 0.08, 0.08, 0.08, '#94914a']])
/** Short fence run along x: posts and two rails. */
export function fenceGeo(len = 3) {
  const b = []
  for (let x = -len / 2; x <= len / 2 + 1e-6; x += 0.75) b.push([x, 0.35, 0, 0.14, 0.7, 0.14, '#7d5530'])
  for (const y of [0.3, 0.55]) b.push([0, y, 0, len, 0.08, 0.06, '#a9743f'])
  return voxGeo(b)
}
/** Hay bale. */
export const hayGeo = () => {
  const b = []
  for (let x = -0.375; x <= 0.375; x += 0.25) for (let y = 0.125; y < 0.5; y += 0.25) for (let z = -0.25; z <= 0.25; z += 0.25) b.push([x, y, z, 0.25, 0.25, 0.25, (x * 4 + y * 4 + z * 4) % 2 ? '#e6c463' : '#d8b452'])
  for (const x of [-0.2, 0.2]) b.push([x, 0.25, 0, 0.04, 0.52, 0.78, '#a07a3a'])
  return voxGeo(b)
}
/** Reeds with cattail heads. */
export const reedGeo = () =>
  voxGeo([[0, 0.3, 0, 0.04, 0.6, 0.04, '#6f9a3f'], [0.08, 0.25, 0.04, 0.04, 0.5, 0.04, '#7fae48'], [-0.07, 0.35, -0.03, 0.04, 0.7, 0.04, '#5f8a3a'], [0, 0.62, 0, 0.07, 0.14, 0.07, '#6b4a30'], [-0.07, 0.72, -0.03, 0.07, 0.14, 0.07, '#6b4a30']])
