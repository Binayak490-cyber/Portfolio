import { useSyncExternalStore } from 'react'
import { stops } from '../portfolioData.js'
import { MIN_T } from './path.js'

export const T0 = MIN_T()

// Mutable per-frame state. Read it in useFrame or a ticker, never in render.
export const ride = { target: T0, t: T0, dist: 0, speed: 0, turn: 0, jump: false, wait: 0, pit: 0, park: { k: 0, left: 0, y: 0, yaw: 0, pitch: 0, above: 9, wind: 0 } } // turn = signed road curvature, positive right

const ZONE = 0.08 // half width of the slow zone around a stop
const GRIP = 0.4 // 0 = no slowdown, 1 = full stop
const CARD_RANGE = 0.03

/** Bends raw scroll so the rider slows near each stop. Stops stay fixed points,
 *  and the slope is 1 at the zone edges so there is no jerk entering or leaving. */
export function detent(s) {
  for (const { at } of stops) {
    const zone = Math.min(ZONE, 1 - at)
    const u = (s - at) / zone
    if (Math.abs(u) < 1) return at + zone * (u - GRIP * u * (1 - u * u) ** 2)
  }
  return s
}

/** Critically damped spring: eases in as well as out, so nothing starts or stops abruptly. */
export function spring(state, target, smoothTime, maxSpeed, dt) {
  const w = 2 / smoothTime
  const x = w * dt
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
  const limit = maxSpeed * smoothTime
  const gap = Math.max(-limit, Math.min(limit, state.x - target))
  const goal = state.x - gap
  const tmp = (state.v + w * gap) * dt
  state.v = (state.v - w * tmp) * e
  state.x = goal + (gap + tmp) * e
  if (Math.abs(state.x - target) < 1e-5 && Math.abs(state.v) < 1e-4) {
    state.x = target
    state.v = 0
  }
  return state.x
}

/* Waiting zones: extra scroll at each stop during which the vehicle stays parked.
 * They are added on top of the ride, so riding speed is the same as without them. */
export const RIDE_VH = 820 // scroll spent riding, in screen heights x 100 (shorter: less scrolling between stops)
export const WAIT_VH = 140 // scroll spent waiting at each stop
export const INTRO_VH = Math.round(-T0 * RIDE_VH) // same scroll per unit of road as the rest
export const TRACK_VH = INTRO_VH + RIDE_VH + WAIT_VH * stops.length + 100
const SPAN = INTRO_VH + RIDE_VH + WAIT_VH * stops.length

/** Page scroll (0 to 1) -> ride progress, holding still through each waiting zone. */
export function scrollToRide(p) {
  let y = p * SPAN
  ride.wait = 0
  if (y < INTRO_VH) return T0 * (1 - y / INTRO_VH)
  y -= INTRO_VH
  for (const { at } of stops) {
    const stop = at * RIDE_VH
    if (y < stop) break
    if (y <= stop + WAIT_VH) {
      ride.wait = (y - stop) / WAIT_VH
      return at
    }
    y -= WAIT_VH
  }
  return detent(Math.min(y / RIDE_VH, 1))
}
/** Where on the page (0 to 1) a nav jump should land: early in the stop's waiting zone. */
export function scrollForStop(at) {
  if (at <= 0) return 0
  const before = stops.filter((s) => s.at < at).length
  const here = stops.some((s) => s.at === at) ? WAIT_VH * 0.3 : 0
  return (INTRO_VH + at * RIDE_VH + before * WAIT_VH + here) / SPAN
}

let active = -1
const subs = new Set()
export function updateActive() {
  const next = stops.findIndex((s) => Math.abs(ride.t - s.at) < CARD_RANGE)
  if (next !== active) {
    active = next
    subs.forEach((fn) => fn())
  }
}
export const getActive = () => active
export const useActiveStop = () =>
  useSyncExternalStore(
    (fn) => (subs.add(fn), () => subs.delete(fn)),
    getActive,
  )

if (import.meta.env.DEV) window.__ride = ride
