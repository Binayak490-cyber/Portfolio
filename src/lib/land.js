import * as THREE from 'three'
import { INTRO_X, PANELS, levelAt, panelMix, panelX, rng, stopDist, frameAtDist, makeFrame } from './path.js'
import { ground } from './terrain.js'

const { smoothstep } = THREE.MathUtils
export const X0 = Math.floor(INTRO_X - 18)
export const X1 = panelX(PANELS - 1) + 84
export const Z0 = -66
export const Z1 = 36
export const NX = X1 - X0
export const NZ = Z1 - Z0
const id = (i, j) => j * NX + i

/** Block-stepped ground level beside the road. */
export const deck = (x) => Math.floor((levelAt(x) - 0.1) * 4) / 4

/* Shared survey: one sample per block column. */
let survey
function getSurvey() {
  if (survey) return survey
  const near = new Float32Array(NX * NZ)
  const shore = new Float32Array(NX * NZ)
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const g = ground(X0 + i + 0.5, Z0 + j + 0.5)
      near[id(i, j)] = g.near
      shore[id(i, j)] = g.shore
    }
  return (survey = { near, shore })
}

/** Stops, their signs and their furniture. */
export const stopSpots = stopDist.map((d) => frameAtDist(d, makeFrame()).pos.clone())
export function inStopArea(x, z) {
  for (const p of stopSpots) if (x > p.x - 14 && x < p.x + 5 && z > p.z - 16 && z < p.z + 9) return true
  return false
}

const hillNoise = (x, z) =>
  Math.sin(x * 0.115 + z * 0.07) * 0.55 + Math.sin(z * 0.16 - x * 0.06 + 2) * 0.5 + Math.sin((x - z) * 0.21 + 1) * 0.35 + Math.sin(x * 0.43 + z * 0.37) * 0.16

/**
 * Terraced block land.
 * hill: how tall the terraces get. back: height of the range at the far edge.
 * shape(x, z, o): last word on a column; may change o.top and o.kind.
 * keepLow(x, z): places nothing may stand in front of.
 */
export function createLand({ hill = 4, back = 5, bias = 0.15, shape, keepLow }) {
  const { near, shore } = getSurvey()
  const top = new Float32Array(NX * NZ)
  const kind = new Uint8Array(NX * NZ) // 0 grass, 1 sand, 2 stone, 3 bed, 4 dirt
  const o = { top: 0, kind: 0, lift: 0, base: 0 }
  for (let i = 0; i < NX; i++) {
    let open = 40 // clear distance to the road on the far side, so hills never hide it
    for (let j = 0; j < NZ; j++) {
      const k = id(i, j)
      const x = X0 + i + 0.5
      const z = Z0 + j + 0.5
      const low = near[k] < 3.6 || inStopArea(x, z) || keepLow?.(x, z)
      open = low ? 0 : open + 1
      const base = deck(x)
      const allow = Math.max(0, (open - 2.5) * 0.62)
      const rise = Math.max(0, hillNoise(x, z) + bias) * hill * smoothstep(near[k], 4.6, 11) + smoothstep(-z, 38, 52) * back * (0.6 + 0.4 * Math.sin(x * 0.23))
      const title = x > panelX(0) - 17 && x < panelX(0) + 12 && z > -38 && z < -12
      const lift = Math.floor(Math.min(allow, rise, title ? 1 : 99))
      o.base = base
      o.lift = lift
      o.top = base + lift
      o.kind = 0
      const s = shore[k]
      if (s < 0) {
        o.top = -1.25 - Math.min(3, Math.floor(-s / 2.5))
        o.kind = 3
      } else if (near[k] > 3.6 && s < 3.4) {
        const steps = s < 1.6 ? 0 : s < 2.6 ? 1 : 2
        o.top = Math.min(o.top, 0.35 + steps)
        o.kind = 1
      }
      shape?.(x, z, o, s, near[k])
      top[k] = o.top
      kind[k] = o.kind
    }
  }
  const heightAt = (x, z) => {
    const i = Math.max(0, Math.min(NX - 1, Math.floor(x - X0)))
    const j = Math.max(0, Math.min(NZ - 1, Math.floor(z - Z0)))
    return top[id(i, j)]
  }
  const flatAt = (x, z) => {
    const h = heightAt(x, z)
    return Math.abs(heightAt(x + 1, z) - h) + Math.abs(heightAt(x - 1, z) - h) + Math.abs(heightAt(x, z + 1) - h) + Math.abs(heightAt(x, z - 1) - h) < 0.6
  }
  return { top, kind, heightAt, flatAt, id }
}

/** Calls put() for random block columns clear of the road and the stops. */
export function scatterOn(land, seed, n, put) {
  const rand = rng(seed)
  const { near, shore } = getSurvey()
  n = Math.round(n * (NX / 352)) // keep the density as the land grows
  for (let c = 0; c < n; c++) {
    const i = Math.floor(6 + rand() * (NX - 12))
    const j = Math.floor(4 + rand() * (NZ - 8))
    const k = id(i, j)
    if (near[k] < 4.4 || land.top[k] < 0.2) continue
    const x = X0 + i + 0.5
    const z = Z0 + j + 0.5
    if (inStopArea(x, z)) continue
    put({ x, z, y: land.top[k], kind: land.kind[k], near: near[k], shore: shore[k], scr: Math.round(panelMix(x)), rand, pick: (a) => a[(rand() * a.length) | 0] })
  }
}
export const inTitle = (x, z) => x > panelX(0) - 17 && x < panelX(0) + 12 && z > -38 && z < -12
