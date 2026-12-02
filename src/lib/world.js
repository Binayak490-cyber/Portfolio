import { useSyncExternalStore } from 'react'
import * as THREE from 'three'
import { getVehicle } from './vehicles.js'

/* The world on screen. It follows the chosen vehicle, but only swaps once the fade
 * has covered the picture (see WorldFade.jsx). */
let shown = getVehicle()
const subs = new Set()
export const getWorld = () => shown
export function setWorld(id) {
  if (id === shown) return
  shown = id
  subs.forEach((fn) => fn())
}
export const useWorld = () => useSyncExternalStore((fn) => (subs.add(fn), () => subs.delete(fn)), getWorld)

const c = (h) => new THREE.Color(h)
/* Sky, haze and light for each world. `late` is an optional second look the ride
 * drifts into by the last screen. */
const sun = c('#fff3c4')
export const ENV = {
  cycle: {
    fade: '#dceefa', fog: ['#e6ecdf', 90, 430],
    top: c('#4f9fe0'), mid: c('#9fd0f2'), hor: c('#f3ead2'), bot: c('#dceefa'),
    dir: new THREE.Vector3(-0.62, 0.66, 0.42).normalize(),
    day: { sun, sunI: 3.0, sky: c('#cfe6ff'), ground: c('#8f8a5a'), hemiI: 1.25 },
  },
  bike: {
    fade: '#f1e6d2', fog: ['#eee2cb', 85, 400],
    top: c('#5fa8f0'), mid: c('#a9cdea'), hor: c('#f6e6c8'), bot: c('#eee2cb'),
    dir: new THREE.Vector3(-0.68, 0.58, 0.42).normalize(),
    day: { sun, sunI: 3.1, sky: c('#cde2f8'), ground: c('#8a7452'), hemiI: 1.15 },
  },
  car: {
    fade: '#ffdfae', fog: ['#ffdcae', 80, 400],
    top: c('#6aa6dc'), mid: c('#f3c9a0'), hor: c('#ffdcae'), bot: c('#ffdcae'),
    dir: new THREE.Vector3(-0.74, 0.52, 0.4).normalize(),
    day: { sun, sunI: 3.1, sky: c('#e2e6f5'), ground: c('#a5764e'), hemiI: 1.15 },
    late: { sun: c('#ffc47e'), sunI: 3.0, sky: c('#e0c3dc'), ground: c('#8a5c66'), hemiI: 1.15 },
  },
  plane: {
    fade: '#dfeefb', fog: ['#d5e6f3', 80, 330],
    top: c('#3f8fe0'), mid: c('#8cc3f5'), hor: c('#ffe6bb'), bot: c('#8fc0ea'),
    dir: new THREE.Vector3(-0.64, 0.62, 0.45).normalize(),
    day: { sun, sunI: 3.0, sky: c('#d3e6ff'), ground: c('#8f9ab5'), hemiI: 1.2 },
  },
}
