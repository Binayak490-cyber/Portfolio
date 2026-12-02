import * as THREE from 'three'
import { FULL, PANELS, PITCH_X, curve, distAt, distNear, levelAt, panelX } from './path.js'

const { smoothstep, degToRad } = THREE.MathUtils

/* One fixed wide shot per screen, for the whole journey. */
export const VIEW = {
  pitch: 50, // degrees down
  distance: 35.2,
  fov: 48,
  z: -10.65, // where the middle of the shot sits, north to south
  aspect: 1.75, // pulls back on narrower windows so the whole screen still fits
  vehicle: 1.45, // vehicle size
  phoneDistance: 33, // phones cannot fit a screen, so they follow the vehicle
}

/* The camera holds still, then glides across between these two points of the road.
 * The stretch is long on purpose: the further apart they are, the softer the glide. */
const GLIDE = 58 // units of road
const slides = Array.from({ length: PANELS - 1 }, (_, i) => {
  const from = distNear(panelX(i) + 22.6, -12.5)
  return [from, from + GLIDE]
})
export function slideAt(t) {
  const d = distAt(t)
  return slides.reduce((s, [a, b]) => s + smoothstep(d, a, b), 0)
}

const P = degToRad(VIEW.pitch)
const _p = new THREE.Vector3()
/** Fills target and eye for progress t. */
export function viewAt(t, slide, aspect, phone, target, eye) {
  let dist = VIEW.distance * Math.max(1, VIEW.aspect / aspect)
  const x = panelX(0) + slide * PITCH_X
  target.set(x, levelAt(x), VIEW.z)
  if (phone) {
    curve.getPointAt(distAt(t) / FULL, _p)
    target.copy(_p)
    target.z -= 2
    dist = VIEW.phoneDistance
  }
  eye.copy(target)
  eye.y += Math.sin(P) * dist
  eye.z += Math.cos(P) * dist
}
