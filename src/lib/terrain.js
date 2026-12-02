import * as THREE from 'three'
import { FULL, PANELS, curve, frameAtDist, levelAt, makeFrame, panelMix, panelX, stopDist } from './path.js'

const { smoothstep, lerp } = THREE.MathUtils
export const PAD_OUT = 5 // how far a pull-off reaches beyond the road edge
export const PAD_LEN = 7 // half length of a pull-off

/** Pull-offs sit on the left of the climb, towards the middle of the screen. */
export const pads = stopDist.map((d) => ({ d, side: -1 }))

const samples = []
for (let d = 0; d <= FULL; d += 2) {
  const p = curve.getPointAt(d / FULL)
  samples.push({ x: p.x, z: p.z, r: 0 })
}
{
  const f = makeFrame()
  for (const { d, side } of pads)
    for (let a = -PAD_LEN; a <= PAD_LEN; a += 2) {
      frameAtDist(d + a, f)
      samples.push({ x: f.pos.x + f.right.x * side * 5.2, z: f.pos.z + f.right.z * side * 5.2, r: 1.4 })
    }
}
export const bounds = { x0: panelX(0) - 52, x1: panelX(PANELS - 1) + 52, z0: -46, z1: 16 }

const wave = (x, z) =>
  (Math.sin(x * 0.11 + z * 0.05) + Math.sin(z * 0.09 - x * 0.04 + 2) + Math.sin((x + z) * 0.17 + 1) * 0.6) / 2.6

/** Distance from the road corridor. */
export function nearRoad(x, z) {
  let near = 1e9
  for (const s of samples) near = Math.min(near, Math.hypot(x - s.x, z - s.z) - s.r)
  return near
}

/** Ground height, distance from the road, and distance inland (negative is sea). */
export function ground(x, z) {
  const near = nearRoad(x, z)
  const v = wave(x, z)
  // Screens 1 and 4 are coast with a bay in the middle; 2 and 3 are solid land.
  const p = panelMix(x)
  const inland = smoothstep(p, 0.15, 0.85) * (1 - smoothstep(p, 2.15, 2.85))
  const coast = Math.max(10.5 - near, z + 9, (-64 - x) * 0.9) // the run-in crosses solid land
  const shore = Math.max(coast, inland * 60 - 40 + Math.min(0, z + 44) * 1.6) + v * 1.5 * smoothstep(near, 8, 14)
  let h = levelAt(x) - 0.35 + smoothstep(near, 4, 9) * (0.3 + v * 0.7) + smoothstep(near, 5, 22) * v * 1.8
  h += inland * smoothstep(-z, 35, 46) * (3 + 3 * Math.abs(Math.sin(x * 0.19)))
  h = lerp(-5, h, smoothstep(shore, -9, 0))
  return { h, near, shore }
}

/** True if something this tall would hide the road from the camera, which looks north. */
export function hidesRoad(x, z, tall) {
  for (let k = 1; k <= tall * 0.95; k += 1.2) if (nearRoad(x, z - k) < 3.3) return true
  return false
}
