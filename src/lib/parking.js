import * as THREE from 'three'
import { INTRO_START, START, stopDist } from './path.js'
import { HOVER } from './vehicles.js'
import { VIEW } from './camera.js'

const { smoothstep } = THREE.MathUtils

/* How each vehicle uses a stop. left: units it steers off the road, ramp: road used to
 * get there, yaw: extra angle when parked, lift: raise when parked.
 * The plane instead changes height: cruise above the path, pad = height at the stop. */
export const PARK = {
  cycle: { left: 4.3, ramp: 15, yaw: 0, lift: 0 },
  bike: { left: 0, ramp: 13, yaw: 0, lift: 0 } /* stops in its lane, facing the barricade */,
  car: { left: 5, ramp: 18, yaw: 0, lift: 0.15 },
  plane: { left: 0, ramp: 15, lift: 0 },
}

/* Paper plane flight. Heights are measured from the path.
 * glide and climb are long because the angles are shallow: shorter means steeper. */
export const ROOF = -0.69 // helipad surface
export const FLIGHT = {
  cruise: 1.75,
  glide: 50, // road used to float down
  climb: 37, // road used to rise again
  hold: 0.7, // stays put this far either side of the mark
  flare: 7, // road over the pad used to settle from the float height
  float: 0.74, // share of the descent done before levelling off over the roof
  down: 0.12, // steepest nose-down angle, radians
  up: 0.18, // steepest nose-up angle
}
export const KEEL = 0.4 * 1.15 * VIEW.vehicle // depth of the folded keel in flight
export const FOLD = 0.3 // how flat the keel lies when resting
export const PAD_TOP = 0.075 // painted surface above ROOF
const TOUCH = ROOF + PAD_TOP + KEEL * FOLD - HOVER * VIEW.vehicle

function closeness(d, ramp) {
  let best = 1e9
  for (const s of stopDist) best = Math.min(best, Math.abs(d - s))
  return 1 - smoothstep(best, 0.6, ramp)
}
const leftAt = (d, p) => p.left * closeness(d, p.ramp)
/** Signed road distance from the nearest stop: negative before it, positive after. */
function offsetFromStop(d) {
  let best = 1e9
  for (const s of stopDist) if (Math.abs(d - s) < Math.abs(best)) best = d - s
  return best
}
/** 1 on the pad, 0 at cruise, along an S-curve either side. */
function landed(d) {
  let k = 0
  for (const s of stopDist) {
    const o = d - s
    if (o < 0) {
      // Approach: glide down to just above the roof, level off over the pad, then settle.
      const u = -o
      const a = u > FLIGHT.flare ? FLIGHT.float * (1 - smoothstep(u, FLIGHT.flare, FLIGHT.glide)) : FLIGHT.float + (1 - FLIGHT.float) * (1 - smoothstep(u, FLIGHT.hold, FLIGHT.flare))
      k = Math.max(k, a)
    }
    else {
      // Leaves the pad a little sooner than it arrives, then eases into cruise.
      const u = THREE.MathUtils.clamp((o - FLIGHT.hold) / (FLIGHT.climb - FLIGHT.hold), 0, 1) ** 0.78
      k = Math.max(k, 1 - u * u * (3 - 2 * u))
    }
  }
  return k
}
// Starts a little lower so it never sits behind the site name.
/* Take-off from the runway at the start: rests, rolls, lifts and climbs out by START. */
export const TAKEOFF = { roll: 2, lift: 6, climbed: 112, chase: 10 } // units ridden from the start of the run-in; chase = where the camera starts falling behind
export const runwayAt = (d) => d - INTRO_START < TAKEOFF.lift
export const planeHeight = (d) => {
  const s = d - INTRO_START
  if (d < START) {
    // Leaves the lane almost at once, then climbs a little more with every unit of runway.
    const u = THREE.MathUtils.clamp((s - TAKEOFF.lift) / (TAKEOFF.climbed - TAKEOFF.lift), 0, 1)
    return TOUCH + (FLIGHT.cruise - 1.1 - TOUCH) * (3 * u ** 1.5 - 2 * u ** 2.25) // starts at zero slope, rises early, levels off at the top
  }
  return FLIGHT.cruise - 1.1 * (1 - smoothstep(d - START, 0, 18)) + (TOUCH - FLIGHT.cruise) * landed(d)
}

/** Fills out with the vehicle's offset from the path: left, y, yaw, pitch, k (1 = parked). */
export function parkAt(d, mode, out) {
  const p = PARK[mode]
  out.k = closeness(d, p.ramp)
  out.left = leftAt(d, p)
  out.yaw = Math.atan((leftAt(d + 0.2, p) - leftAt(d - 0.2, p)) / 0.4)
  out.y = 0
  out.pitch = 0
  if (mode === 'plane') {
    out.y = planeHeight(d)
    const slope = Math.atan((planeHeight(d + 0.2) - planeHeight(d - 0.2)) / 0.4)
    out.pitch = -THREE.MathUtils.clamp(slope, -FLIGHT.down, FLIGHT.up) // negative tips the nose up
    out.above = out.y - TOUCH // clearance over the resting height
    // Flare: the nose lifts a little as it settles onto the pad, like a real landing.
    const before = -offsetFromStop(d)
    if (before > FLIGHT.hold && before < FLIGHT.flare) out.pitch -= Math.sin(((before - FLIGHT.hold) / (FLIGHT.flare - FLIGHT.hold)) * Math.PI) * 0.09
    const o = offsetFromStop(d)
    const s = d - INTRO_START
    out.nearPad = Math.abs(o) < 3 || runwayAt(d)
    out.wind = Math.max(smoothstep(o, FLIGHT.hold, 3) * (1 - smoothstep(o, 14, 24)), smoothstep(s, TAKEOFF.roll - 6, TAKEOFF.lift) * (1 - smoothstep(s, TAKEOFF.climbed - 20, TAKEOFF.climbed)))
  } else {
    out.yaw += p.yaw * smoothstep(out.k, 0.82, 1)
    out.y = p.lift * smoothstep(out.k, 0.86, 1)
  }
  return out
}
