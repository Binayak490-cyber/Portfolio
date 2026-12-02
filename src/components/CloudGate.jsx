import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { T0, ride } from '../lib/ride.js'

/* The opening: the world hidden behind thick cloud. Scrolling flies through it, the near
 * clouds swell and slide apart, the mist thins, and the world appears. Scrubbed to the
 * run-in, so scrolling back brings the clouds back.
 * Everything is painted into ONE screen-sized canvas, so no layer is ever larger than the
 * screen (huge scaled layers make browsers drop them on high-resolution displays). */

const MOODS = {
  day: { hi: '#ffffff', lo: '#a9bfdc', mistA: '#e4eefa', mistB: '#b9cde8' },
  evening: { hi: '#fff0e2', lo: '#e08a98', mistA: '#ffd9c2', mistB: '#d98a96' },
  night: { hi: '#55679a', lo: '#1e2750', mistA: '#27325e', mistB: '#0c1230' },
}

/** A soft cumulus sprite, lit on top and shaded underneath, in the mood's colours. */
function cloudSprite(seed, hi, lo) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const x = c.getContext('2d')
  let s = seed * 9301 + 49297
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  // heaped dome: big lobes along a flat base, smaller puffs on top, wisps; all inside the canvas
  const lobes = []
  for (let k = 0; k < 6; k++) lobes.push([115 + k * 56 + r() * 20, 170 - r() * 20, 48 + r() * 30])
  for (let k = 0; k < 6; k++) lobes.push([150 + r() * 210, 125 - r() * 30, 40 + r() * 32])
  for (let k = 0; k < 40; k++) lobes.push([110 + r() * 290, 100 + r() * 100, 8 + r() * 20])
  for (const [cx, cy, rad0] of lobes) {
    const rad = Math.min(rad0, cx - 2, 510 - cx, cy - 2, 254 - cy)
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rad)
    g.addColorStop(0, 'rgba(255,255,255,0.95)')
    g.addColorStop(0.6, 'rgba(255,255,255,0.6)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.beginPath()
    x.arc(cx, cy, rad, 0, Math.PI * 2)
    x.fill()
  }
  // colour it: keep the shape, paint light on top fading to shade at the base
  x.globalCompositeOperation = 'source-in'
  const shade = x.createLinearGradient(0, 40, 0, 240)
  shade.addColorStop(0.3, hi)
  shade.addColorStop(0.92, lo)
  x.fillStyle = shade
  x.fillRect(0, 0, 512, 256)
  return c
}

/* x, y: centre in % of the screen. w: width in % of screen width. side: which way it parts. z: how fast it swells. */
const PUFFS = [
  { x: 18, y: 22, w: 70, side: -1, z: 1.2, m: 0 },
  { x: 82, y: 20, w: 72, side: 1, z: 1.1, m: 1 },
  { x: 50, y: 8, w: 80, side: 0, z: 0.9, m: 2 },
  { x: 8, y: 58, w: 75, side: -1, z: 1.5, m: 1 },
  { x: 92, y: 60, w: 78, side: 1, z: 1.6, m: 0 },
  { x: 30, y: 88, w: 80, side: -1, z: 1.9, m: 2 },
  { x: 72, y: 90, w: 82, side: 1, z: 2.0, m: 1 },
  { x: 50, y: 52, w: 95, side: 0, z: 2.4, m: 0 },
  { x: 40, y: 40, w: 60, side: -1, z: 1.0, m: 2 },
  { x: 62, y: 42, w: 60, side: 1, z: 1.0, m: 1 },
  { x: 24, y: 72, w: 55, side: -1, z: 1.3, m: 0 },
  { x: 78, y: 74, w: 55, side: 1, z: 1.4, m: 2 },
  { x: 50, y: 30, w: 50, side: 0, z: 0.8, m: 1 },
  { x: 6, y: 30, w: 50, side: -1, z: 1.0, m: 2 },
  { x: 95, y: 34, w: 50, side: 1, z: 1.0, m: 0 },
]
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const span01 = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)))

export default function CloudGate() {
  const cv = useRef(null)

  useEffect(() => {
    const canvas = cv.current
    const ctx = canvas.getContext('2d')
    let W = 0
    let H = 0
    let mood = ''
    let sprites = []
    let shown = true
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      W = Math.round(window.innerWidth * dpr)
      H = Math.round(window.innerHeight * dpr)
      canvas.width = W
      canvas.height = H
    }
    fit()
    window.addEventListener('resize', fit)

    const tick = () => {
      const u = Math.min(1, Math.max(0, (ride.t - T0) / -T0))
      if (u >= 0.7) {
        if (shown) {
          ctx.clearRect(0, 0, W, H)
          canvas.style.visibility = 'hidden'
          shown = false
        }
        return
      }
      if (!shown) {
        canvas.style.visibility = 'visible'
        shown = true
      }
      const m = document.documentElement.dataset.mood || 'day'
      if (m !== mood) {
        mood = m
        const c = MOODS[m] ?? MOODS.day
        sprites = [3, 11, 27].map((seed) => cloudSprite(seed, c.hi, c.lo))
      }
      const c = MOODS[mood] ?? MOODS.day
      const t = performance.now() / 1000
      ctx.clearRect(0, 0, W, H)
      // the mist lets a hint of the world through, then clears as the clouds part
      const mist = 0.93 * (1 - span01(u, 0.03, 0.36))
      if (mist > 0.002) {
        const g = ctx.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75)
        g.addColorStop(0, c.mistA)
        g.addColorStop(1, c.mistB)
        ctx.globalAlpha = mist
        ctx.fillStyle = g
        ctx.fillRect(0, 0, W, H)
      }
      const go = span01(u, 0.02, 0.5)
      const e2 = go * go * (3 - 2 * go)
      PUFFS.forEach((p, k) => {
        const a = 1 - span01(u, 0.12 + p.z * 0.04, 0.5 + p.z * 0.04)
        if (a <= 0.002) return
        const drift = reduced ? 0 : Math.sin(t * 0.12 + k * 1.7) * 1.6 // slow billowing, so it's clearly alive
        const dx = reduced ? 0 : (p.side || (p.x < 50 ? -0.4 : 0.4)) * e2 * 70 * p.z + drift
        const dy = reduced ? 0 : (p.y - 50) * e2 * 0.6 * p.z
        const sc = reduced ? 1 : 1 + e2 * 1.6 * p.z + Math.sin(t * 0.2 + k) * 0.015
        const w = (p.w / 100) * W * sc
        const h = w / 2
        const cx = ((p.x + dx) / 100) * W
        const cy = ((p.y + dy) / 100) * H
        if (cx + w / 2 < 0 || cx - w / 2 > W || cy + h / 2 < 0 || cy - h / 2 > H) return // off screen
        ctx.globalAlpha = a
        ctx.drawImage(sprites[p.m], cx - w / 2, cy - h / 2, w, h)
      })
      ctx.globalAlpha = 1
    }
    gsap.ticker.add(tick)
    return () => {
      gsap.ticker.remove(tick)
      window.removeEventListener('resize', fit)
    }
  }, [])

  return <canvas ref={cv} className="cloud-gate" aria-hidden="true" />
}
