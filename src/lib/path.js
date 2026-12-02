import * as THREE from 'three'
import { stops } from '../portfolioData.js'

const { smoothstep, lerp, clamp } = THREE.MathUtils

export const ROAD_HALF = 2.6

/* The journey is a row of screens. On each one the road follows the layout sketch:
 * in at the top-left, hook, long diagonal to the bottom-right, up the right side,
 * then over the top into the next screen. */
export const PITCH_X = 62 // distance between screens
export const PANELS = 5
export const panelX = (i) => -25 + i * PITCH_X
const BASE_Y = [3, 4.6, 6.2, 3.4, 4.4] // ground level of each screen

/* Plan view [x, z], x measured from the middle of the screen. */
const CLIMB = [[22.3, -8.4], [22.7, -13.4], [22.6, -19.4], [22.8, -25], [24.6, -30], [28.2, -32.4]]
const SHAPES = [
  // 1: the sketch, with a clean diagonal
  [[-28.1, -29.9], [-22, -28.4], [-17.6, -24.6], [-18.4, -20], [-22.8, -16.8], [-25, -13], [-22.4, -9.6], [-16.5, -8], [-9, -6.4], [-1.5, -4.4], [5.4, -1.6], [10.4, 0.9], [14.6, 1.4], [18.2, 0], [20.7, -3.6]],
  // 2: one broad S, no hook
  [[-28.4, -30.4], [-24, -28.2], [-21.8, -23.6], [-21.6, -18], [-19.4, -12.6], [-13.6, -9], [-6, -6.4], [2, -3.6], [8.4, -0.5], [13.6, 1.4], [18, 0.2], [20.8, -3.7]],
  // 3: deep hook, clean diagonal
  [[-28.1, -30.2], [-20, -29.6], [-13.4, -26.6], [-12.2, -21.6], [-16.8, -17.8], [-22.6, -15], [-24, -10.8], [-19.4, -8.2], [-11, -7], [-2.6, -5], [5, -1.8], [10.2, 0.8], [14.4, 1.4], [18.1, 0.1], [20.8, -3.6]],
  // 4: long hook, clean diagonal
  [[-28.1, -30.4], [-18, -30], [-8.6, -28.4], [-5, -24], [-8.4, -19.6], [-16, -17.2], [-23, -14.2], [-23.4, -9.8], [-16.6, -7.6], [-7.6, -6], [1, -3.4], [7.6, -0.4], [13.4, 1.5], [18, 0.2], [20.8, -3.7]],
  // 5: gentle S, like the second screen but swinging wider
  [[-28.2, -30.2], [-23, -29], [-19.6, -25], [-20.4, -20.2], [-17.4, -14.6], [-10.4, -10.2], [-2.4, -6.8], [5.4, -3.2], [10.8, 0.1], [14.8, 1.4], [18.2, 0.1], [20.8, -3.7]],
]

/** Ground level along the row of screens. */
export function levelAt(x) {
  let y = BASE_Y[0]
  for (let i = 1; i < PANELS; i++) y += (BASE_Y[i] - BASE_Y[i - 1]) * smoothstep(x, panelX(i) - 41, panelX(i) - 22)
  return y
}

/* Straight, flat run-in ridden with the camera behind the rider, before the first screen. */
export const INTRO_X = -186
const plan = [[INTRO_X - 14, -33.3], [INTRO_X, -33.3], [-160, -33.3], [-140, -33.3], [-120, -33.3], [-104, -33.3], [-92, -33.3], [-84, -33.2], [-72.8, -32.8], [-66.4, -32.2], [-59.7, -31.2]]
for (let i = 0; i < PANELS; i++) for (const [x, z] of [...SHAPES[i], ...CLIMB]) plan.push([panelX(i) + x, z])
{
  const end = panelX(PANELS - 1)
  plan.push([end + 36, -31], [end + 50, -30], [end + 70, -32])
}

const raw = new THREE.CatmullRomCurve3(plan.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal')
// Even 1 unit samples, gently smoothed so no hook is tighter than a car can take.
let line = raw.getSpacedPoints(Math.round(raw.getLength()))
for (let k = 0; k < 12; k++)
  line = line.map((p, n) => (n < 1 || n > line.length - 2 ? p : p.clone().multiplyScalar(2).add(line[n - 1]).add(line[n + 1]).multiplyScalar(0.25)))
const pts = line.filter((_, n) => n % 2 === 0)
pts.forEach((p) => (p.y = levelAt(p.x)))

export const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
curve.arcLengthDivisions = 5000
export const FULL = curve.getLength()

/* Coarse table for finding distances from plan positions. */
const table = []
for (let d = 0; d <= FULL; d += 0.25) table.push([d, curve.getPointAt(d / FULL)])
/** Distance along the road closest to a plan position. */
export function distNear(x, z) {
  let best = 0
  let bd = 1e9
  for (const [d, p] of table) {
    const q = (p.x - x) ** 2 + (p.z - z) ** 2
    if (q < bd) [bd, best] = [q, d]
  }
  return best
}

export const START = distNear(panelX(0) - 31, -30.4) // where the vehicle waits at 0%
/** Each stop is on the right-hand climb of its own screen, clear of the card on the left. */
export const stopDist = stops.map((_, i) => distNear(panelX(i) + 22.6, -12))
export const END = distNear(panelX(PANELS - 1) + 22.8, -27)
export const INTRO_START = distNear(INTRO_X + 4, -33.3)

/* Progress to distance: a monotone cubic through the start, every stop and the end,
 * so the speed never jumps and the ride never runs backwards. */
const KT = [0, ...stops.map((s) => s.at), 1]
const KD = [START, ...stopDist, END]
const slope = KT.slice(1).map((t, i) => (KD[i + 1] - KD[i]) / (t - KT[i]))
const tan = KT.map((_, i) => (i === 0 ? slope[0] : i === KT.length - 1 ? slope[i - 1] : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i])))
/** Ride progress runs from MIN_T (start of the run-in) to 1; 0 is the first wide shot. */
export const MIN_T = () => (INTRO_START - START) / tan[0]
export function distAt(t) {
  if (t < 0) return Math.max(INTRO_START, START + t * tan[0]) // the run-in, at the opening speed
  t = clamp(t, 0, 1)
  let i = 0
  while (i < KT.length - 2 && t > KT[i + 1]) i++
  const h = KT[i + 1] - KT[i]
  const u = (t - KT[i]) / h
  return (
    (2 * u ** 3 - 3 * u * u + 1) * KD[i] + (u ** 3 - 2 * u * u + u) * h * tan[i] + (-2 * u ** 3 + 3 * u * u) * KD[i + 1] + (u ** 3 - u * u) * h * tan[i + 1]
  )
}

const Y = new THREE.Vector3(0, 1, 0)
/** Road frame at a distance: fwd follows the slope, up is the road normal. */
export function frameAtDist(d, f) {
  const u = clamp(d / FULL, 0, 1)
  curve.getPointAt(u, f.pos)
  curve.getTangentAt(u, f.fwd)
  f.right.crossVectors(f.fwd, Y).normalize()
  f.up.crossVectors(f.right, f.fwd).normalize()
  return f
}
export const makeFrame = () => ({
  pos: new THREE.Vector3(),
  fwd: new THREE.Vector3(),
  up: new THREE.Vector3(),
  right: new THREE.Vector3(),
})

/** Signed curvature (1 / radius). Positive bends right. */
const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
export function curvatureAt(d, span = 3) {
  curve.getTangentAt(clamp((d - span) / FULL, 0, 1), _a)
  curve.getTangentAt(clamp((d + span) / FULL, 0, 1), _b)
  const cross = _a.x * _b.z - _a.z * _b.x
  return Math.atan2(cross, _a.x * _b.x + _a.z * _b.z) / (span * 2)
}

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Which screen x belongs to, as a smooth 0 to PANELS - 1 value. */
export function panelMix(x) {
  let p = 0
  for (let i = 1; i < PANELS; i++) p += smoothstep(x, panelX(i) - 38, panelX(i) - 26)
  return p
}

export { lerp, smoothstep, clamp }
