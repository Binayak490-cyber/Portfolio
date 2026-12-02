import { useSyncExternalStore } from 'react'

/* Day or night. Day unless the visitor picked night before.
 * `night.k` eases 0 -> 1 over ~1.5s in the scene; everything that glows reads it. */
const KEY = 'voxel-ride-theme'
let isNight = false
try {
  isNight = localStorage.getItem(KEY) === 'night'
} catch {
  /* storage blocked: day */
}

/* k: how far into night the world on screen is, dusk: how far into evening.
 * Cycle and car worlds turn to evening; bike and plane to full night. */
export const night = { k: 0, dusk: 0 }
/** Lamps: 0 by day, about 0.75 at evening, 1 at night. */
export const lampAmt = () => Math.max(night.k, night.dusk * 0.75)
/** For the first few frames lamps are drawn at zero opacity, so their shaders are compiled behind the loader. */
export const warm = { n: 8 }
export const lampShow = (a) => a > 0.01 || warm.n > 0
export const DUSK_WORLDS = new Set(['cycle', 'car'])
/* Shared shader uniforms, updated each frame by the scene. */
export const themeU = { uNightK: { value: 0 }, uDusk: { value: 0 } }
const subs = new Set()
const apply = () => document.documentElement.classList.toggle('night', isNight)
apply()

export const getNight = () => isNight
export function setNight(on) {
  if (on === isNight) return
  isNight = on
  try {
    localStorage.setItem(KEY, on ? 'night' : 'day')
  } catch {
    /* fine, just not remembered */
  }
  apply()
  subs.forEach((fn) => fn())
}
export const useNight = () => useSyncExternalStore((fn) => (subs.add(fn), () => subs.delete(fn)), getNight)
