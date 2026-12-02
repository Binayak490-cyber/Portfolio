import * as THREE from 'three'
import { FULL, PANELS, curve, distNear, frameAtDist, levelAt, makeFrame, panelX, stopDist } from './path.js'

/* Motorbike only. At each stop the highway runs on to a dead end, and the bike turns
 * about 70 degrees onto a gravel bypass that rejoins the highway on the next screen. */
export const STUB = 8 // highway left past the stop before the drop
export const GRAVEL_HALF = 1.45

const AWAY = [[22.95, -13.1], [23.9, -14.15], [25.6, -14.95], [28, -15.95], [30.2, -17.9], [31.2, -21.2], [31.3, -25], [32.1, -28.2]]
// The last one stays further in, so the bike finishes on screen.
const AWAY_LAST = [[22.95, -13.1], [23.9, -14.15], [25.4, -14.9], [26.9, -16.3], [27.5, -18.8], [27.4, -22], [28, -25.8], [30.4, -29.2]]

export const detours = stopDist.map((from, i) => {
  const last = i === PANELS - 1
  const to = last ? distNear(panelX(i) + 36, -31) : distNear(panelX(i + 1) - 27, -29.8)
  const main = (d) => curve.getPointAt(d / FULL)
  const mid = (last ? AWAY_LAST : AWAY).map(([x, z]) => new THREE.Vector3(panelX(i) + x, levelAt(panelX(i) + x) + 0, z))
  const c = new THREE.CatmullRomCurve3(
    [main(from - 6), main(from - 4), main(from - 2), main(from), ...mid, main(to), main(to + 2), main(to + 4), main(to + 6)],
    false,
    'centripetal',
  )
  c.arcLengthDivisions = 600
  const len = c.getLength()
  const near = (p) => {
    let best = 0
    let bd = 1e9
    for (let s = 0; s <= len; s += 0.05) {
      const q = c.getPointAt(s / len).distanceToSquared(p)
      if (q < bd) [bd, best] = [q, s]
    }
    return best
  }
  return { from, to, c, len, s0: near(main(from)), s1: near(main(to)) }
})

const Y = new THREE.Vector3(0, 1, 0)
/** Road frame at a distance s along one bypass. */
export function frameOnDetour(dt, s, f) {
  const u = THREE.MathUtils.clamp(s / dt.len, 0, 1)
  dt.c.getPointAt(u, f.pos)
  dt.c.getTangentAt(u, f.fwd)
  f.right.crossVectors(f.fwd, Y).normalize()
  f.up.crossVectors(f.right, f.fwd).normalize()
  return f
}

/** Where a vehicle is at main-road distance d. Only the motorbike ever leaves the main path. */
export function frameFor(d, mode, f) {
  if (mode === 'bike')
    for (const dt of detours)
      if (d > dt.from && d < dt.to) {
        // Cubic that matches the main road's speed where the two meet.
        const L = dt.to - dt.from
        const u = (d - dt.from) / L
        const s =
          (2 * u ** 3 - 3 * u * u + 1) * dt.s0 + (u ** 3 - 2 * u * u + u) * L + (-2 * u ** 3 + 3 * u * u) * dt.s1 + (u ** 3 - u * u) * L
        return frameOnDetour(dt, s, f)
      }
  return frameAtDist(d, f)
}

const A = makeFrame()
const B = makeFrame()
/** Signed bend of the path actually ridden. Positive is right. */
export function bendFor(d, mode, span) {
  frameFor(d - span, mode, A)
  frameFor(d + span, mode, B)
  return Math.atan2(A.fwd.x * B.fwd.z - A.fwd.z * B.fwd.x, A.fwd.x * B.fwd.x + A.fwd.z * B.fwd.z) / (span * 2)
}

/* Stretches of highway that still exist in the motorbike world. */
export const highway = detours.map((dt, i) => [i ? detours[i - 1].to - 1.5 : 0, dt.from + STUB])
highway.push([detours[PANELS - 1].to - 1.5, FULL])

const line = []
for (const dt of detours) for (let s = dt.s0; s <= dt.s1; s += 0.8) line.push(dt.c.getPointAt(s / dt.len))
export function nearDetour(x, z) {
  let d = 1e9
  for (const p of line) d = Math.min(d, Math.hypot(x - p.x, z - p.z))
  return d
}

