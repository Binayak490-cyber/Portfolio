import { useSyncExternalStore } from 'react'

/* Order here is the order of the dock.
 * cam: how much wider the camera sits. mid: height the burst fires from. */
export const VEHICLES = [
  { id: 'cycle', label: 'Cycle', cam: 1, mid: 1.1, look: 0, burst: ['#ff5d4d', '#ffc24b', '#fff3e0'] },
  { id: 'bike', label: 'Motorbike', cam: 1, mid: 0.8, look: 0, burst: ['#d23a34', '#c9ced6', '#f2b91d'] },
  { id: 'car', label: 'Car', cam: 1.1, mid: 0.7, look: 0, burst: ['#ff5f57', '#ffd9a0', '#fff3e0'] },
  { id: 'plane', label: 'Paper Plane', cam: 1.12, mid: 1.25, look: 0.6, burst: ['#ffffff', '#cfe3ff', '#ffe9c9'] },
]
export const HOVER = 1.25 // times the 1.45 vehicle size = 1.8 units above the road

const KEY = 'highway-ride-vehicle'
let current = 'cycle'
try {
  const saved = localStorage.getItem(KEY)
  if (VEHICLES.some((v) => v.id === saved)) current = saved
} catch {
  /* storage blocked: start on the bicycle */
}

const subs = new Set()
export const getVehicle = () => current
export function setVehicle(id) {
  if (id === current) return
  current = id
  try {
    localStorage.setItem(KEY, id)
  } catch {
    /* fine, just not remembered */
  }
  subs.forEach((fn) => fn())
}
export const useVehicle = () =>
  useSyncExternalStore((fn) => (subs.add(fn), () => subs.delete(fn)), getVehicle)
