import { ride } from '../../lib/ride.js'

/** Springy body pitch: squats back when pulling away, dips forward when braking, settles with a small bounce. */
export function suspension(state, dt, { gain = 0.0035, max = 0.07, stiff = 60, damping = 9 } = {}) {
  if (!dt) return state.p
  const v = ride.speed
  state.a += ((v - (state.v ?? v)) / dt - state.a) * Math.min(1, dt * 6) // smoothed acceleration
  state.v = v
  const target = Math.max(-max, Math.min(max, -state.a * gain))
  state.w += ((target - state.p) * stiff - state.w * damping) * dt
  state.p += state.w * dt
  return state.p
}
export const makeSuspension = () => ({ p: 0, w: 0, a: 0, v: undefined })
