import { useSyncExternalStore } from 'react'
import { getNight } from './theme.js'
import { getWorld } from './world.js'
import { getActive, ride } from './ride.js'
import { stops } from '../portfolioData.js'
import { ARRIVE as PAD_ARRIVE, DONE as PAD_DONE } from '../components/voxel/padCrew.jsx'
import gsap from 'gsap'

/* All sound is made in code with the Web Audio API: no audio files to download.
 * Off by default, remembered once switched on. Effects are short; each world has a quiet
 * soundscape (park, canyon roadworks, coastal pit lane, sky castle) that follows the mood.
 * Every sound is a function (ctx, out, t) so it can also be rendered offline for testing. */

const KEY = 'voxel-ride-sound'
let on = false
try {
  on = localStorage.getItem(KEY) === 'on'
} catch {
  /* storage blocked: off */
}
const subs = new Set()
export const getSound = () => on
export const useSound = () => useSyncExternalStore((fn) => (subs.add(fn), () => subs.delete(fn)), getSound)

let ctx = null
let master, sfxBus, ambBus
let noiseBuf = null
const rand = Math.random

/* ---------- building blocks ---------- */
export function makeNoise(c) {
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = rand() * 2 - 1
  return b
}
const noiseFor = (c) => (c === ctx ? (noiseBuf ??= makeNoise(c)) : (c.__noise ??= makeNoise(c)))
function noise(c, loop = true) {
  const s = c.createBufferSource()
  s.buffer = noiseFor(c)
  s.loop = loop
  return s
}
function env(c, t, a, peak, d, hold = 0) {
  peak = Math.max(peak, 0.0002) // exponential ramps can't reach zero
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + a)
  g.gain.setValueAtTime(peak, t + a + hold)
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d)
  return g
}
function tone(c, out, t, { type = 'sine', f, f2, a = 0.005, d = 0.3, v = 0.3, hold = 0 }) {
  const o = c.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f, t)
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + hold + d * 0.8)
  const g = env(c, t, a, v, d, hold)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + a + hold + d + 0.05)
}
function burst(c, out, t, { f = 2000, q = 1, d = 0.05, v = 0.3, type = 'bandpass' }) {
  const s = noise(c, false)
  const bp = c.createBiquadFilter()
  bp.type = type
  bp.frequency.value = f
  bp.Q.value = q
  const g = env(c, t, 0.002, v, d)
  s.connect(bp).connect(g).connect(out)
  s.start(t, rand() * 1.5)
  s.stop(t + d + 0.05)
}

/* ---------- effects ---------- */
export const FX = {
  click: (c, o, t) => tone(c, o, t, { type: 'square', f: 1700, d: 0.03, v: 0.05 }),
  ding: (c, o, t) => {
    tone(c, o, t, { f: 1318, d: 0.7, v: 0.22 })
    tone(c, o, t, { f: 2637, d: 0.4, v: 0.06 })
  },
  dice: (c, o, t) => {
    // a die tumbling: knocks that come closer together and quieter
    let at = 0
    for (let k = 0; k < 7; k++) {
      burst(c, o, t + at, { f: 1800 + rand() * 1600, q: 6, d: 0.04, v: 0.9 * (1 - k * 0.09) })
      tone(c, o, t + at, { type: 'triangle', f: 500 + rand() * 300, d: 0.05, v: 0.06 })
      at += 0.075 - k * 0.006
    }
  },
  unlock: (c, o, t) => {
    // bright rising arpeggio with a sparkle on top
    ;[1047, 1319, 1568, 2093].forEach((f, k) => tone(c, o, t + k * 0.07, { type: 'triangle', f, d: 0.35, v: 0.13 }))
    ;[3136, 4186].forEach((f, k) => tone(c, o, t + 0.3 + k * 0.06, { f, d: 0.4, v: 0.04 }))
  },
  // 🚲 Cycle: a real thumb-bell "brring-brring" (each ring is a fast trill of strikes on a
  // metal dome), then the freewheel ticking as the bike rolls on.
  bell: (c, o, t) => {
    const P = [[1, 0.5, 0.9], [2.32, 0.26, 0.55], [4.25, 0.12, 0.35], [6.8, 0.06, 0.2]] // partial, level, decay
    for (const ring of [0, 0.42]) {
      for (let k = 0; k < 7; k++) {
        const at = t + ring + k * 0.034
        const fade = 1 - k * 0.07
        for (const [m, v, d] of P) tone(c, o, at, { f: 1850 * m, a: 0.002, d: d * (k === 6 ? 1.4 : 0.35), v: v * 0.34 * fade })
      }
    }
    for (let k = 0; k < 14; k++) burst(c, o, t + 0.95 + k * 0.055, { f: 5200, q: 4, d: 0.012, v: 0.13 * (1 - k / 16) })
  },
  // 🏍️ Motorbike: a throaty single-cylinder engine. Idle "dug-dug-dug", two throttle twists
  // ("vroom... VROOOM"), back to idle, and a couple of exhaust pops.
  rev: (c, o, t) => {
    const D = 2.0
    // engine speed (firing pulses per second) over time
    const curve = [[0, 24], [0.3, 26], [0.55, 70], [0.8, 34], [1.05, 32], [1.35, 105], [1.62, 40], [D, 28]]
    const ramp = (param, mul) => {
      param.setValueAtTime(curve[0][1] * mul, t)
      for (const [at, v] of curve.slice(1)) param.exponentialRampToValueAtTime(v * mul, t + at)
    }
    // each firing is an exhaust pulse: a buzzy saw engine tone chopped by a pulse train
    const tone1 = c.createOscillator()
    tone1.type = 'sawtooth'
    ramp(tone1.frequency, 3.2)
    const tone2 = c.createOscillator()
    tone2.type = 'sawtooth'
    tone2.detune.value = 18
    ramp(tone2.frequency, 1.6)
    const chop = c.createGain()
    chop.gain.value = 0.55
    const pulse = c.createOscillator()
    pulse.type = 'square'
    ramp(pulse.frequency, 1.6)
    const pg = c.createGain()
    pg.gain.value = 0.4
    pulse.connect(pg).connect(chop.gain)
    // gritty exhaust noise riding on the same pulses
    const hiss = noise(c, false)
    const hb = c.createBiquadFilter()
    hb.type = 'bandpass'
    hb.frequency.value = 1400
    hb.Q.value = 0.8
    const hg = c.createGain()
    hg.gain.value = 0.1
    hiss.connect(hb).connect(hg).connect(chop)
    // a little roughness, then the muffler: low-pass that opens as the throttle opens
    const shaper = c.createWaveShaper()
    const k = new Float32Array(512)
    for (let i = 0; i < 512; i++) k[i] = Math.tanh(((i / 511) * 2 - 1) * 1.3)
    shaper.curve = k
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.Q.value = 2
    lp.frequency.setValueAtTime(900, t)
    lp.frequency.exponentialRampToValueAtTime(2600, t + 0.55)
    lp.frequency.exponentialRampToValueAtTime(1100, t + 0.85)
    lp.frequency.exponentialRampToValueAtTime(3400, t + 1.35)
    lp.frequency.exponentialRampToValueAtTime(1000, t + D)
    const g = env(c, t, 0.08, 0.13, 0.3, D - 0.4)
    tone1.connect(chop)
    tone2.connect(chop)
    chop.connect(shaper).connect(lp).connect(g).connect(o)
    for (const n of [tone1, tone2, pulse]) {
      n.start(t)
      n.stop(t + D + 0.1)
    }
    hiss.start(t)
    hiss.stop(t + D + 0.1)
    // exhaust pops as it settles (low thump + crackle)
    for (const at of [1.7, 1.86]) {
      tone(c, o, t + at, { f: 110, f2: 55, a: 0.003, d: 0.09, v: 0.22 })
      burst(c, o, t + at, { f: 1100, q: 1, d: 0.04, v: 0.12 })
    }
  },
  // 🏎️ Car: a deep V8 rumble that lopes at idle, revs up, shifts gear (drop) and pulls away.
  vroom: (c, o, t) => {
    const d = 1.6
    const lp = c.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.setValueAtTime(380, t)
    lp.frequency.linearRampToValueAtTime(900, t + 0.55)
    lp.frequency.linearRampToValueAtTime(600, t + 0.7)
    lp.frequency.linearRampToValueAtTime(1000, t + d)
    const lope = c.createGain() // uneven V8 firing at idle
    lope.gain.value = 0.7
    const l = c.createOscillator()
    l.frequency.value = 7
    const lg = c.createGain()
    lg.gain.setValueAtTime(0.3, t)
    lg.gain.linearRampToValueAtTime(0.0, t + 0.4)
    l.connect(lg).connect(lope.gain)
    const g = env(c, t, 0.05, 0.07, 0.35, d - 0.4)
    for (const [type, mul, det] of [['sawtooth', 1, 0], ['sawtooth', 1, 9], ['sine', 0.5, 0]]) {
      const s = c.createOscillator()
      s.type = type
      s.detune.value = det
      const f = (x) => x * mul
      s.frequency.setValueAtTime(f(42), t)
      s.frequency.exponentialRampToValueAtTime(f(130), t + 0.55) // rev up
      s.frequency.exponentialRampToValueAtTime(f(88), t + 0.68) // gear change
      s.frequency.exponentialRampToValueAtTime(f(150), t + d) // pull away
      s.connect(lope)
      s.start(t)
      s.stop(t + d + 0.4)
    }
    lope.connect(lp).connect(g).connect(o)
    l.start(t)
    l.stop(t + d)
    burst(c, o, t + 0.62, { f: 2400, q: 5, d: 0.18, v: 0.09 }) // short tyre chirp on the shift
  },
  // ✈️ Paper plane: an airy swoosh past you, the paper fluttering, and a soft sparkle.
  whoosh: (c, o, t) => {
    const s = noise(c, false)
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.4
    bp.frequency.setValueAtTime(300, t)
    bp.frequency.exponentialRampToValueAtTime(2600, t + 0.5)
    bp.frequency.exponentialRampToValueAtTime(450, t + 1.2)
    const g = env(c, t, 0.4, 0.75, 0.8)
    const pan = c.createStereoPanner ? c.createStereoPanner() : null
    if (pan) {
      pan.pan.setValueAtTime(-0.8, t)
      pan.pan.linearRampToValueAtTime(0.8, t + 1.2)
    }
    s.connect(bp).connect(g)
    ;(pan ? g.connect(pan) : g).connect(o)
    s.start(t)
    s.stop(t + 1.3)
    // paper flutter: quick crinkly bursts as it passes
    for (let k = 0; k < 10; k++) burst(c, o, t + 0.3 + k * 0.045, { f: 3200, q: 2, d: 0.02, v: 0.02 + 0.12 * Math.sin(((k + 0.5) / 10) * Math.PI) })
    ;[2093, 2637, 3136].forEach((f, k) => tone(c, o, t + 0.9 + k * 0.07, { f, d: 0.45, v: 0.07 }))
  },
  // folder opening: a few paper files shuffling out
  shuffle: (c, o, t) => {
    for (let k = 0; k < 4; k++) burst(c, o, t + k * 0.07, { f: 2600 + k * 300, q: 0.9, d: 0.09, v: 0.18 })
    tone(c, o, t + 0.3, { type: 'triangle', f: 1047, d: 0.25, v: 0.06 })
  },
  arrive: (c, o, t) => {
    tone(c, o, t, { type: 'triangle', f: 784, d: 0.35, v: 0.12 })
    tone(c, o, t + 0.14, { type: 'triangle', f: 1047, d: 0.55, v: 0.12 })
  },
  // finish line: a victory jingle, two little fanfare runs and a bright landing chord
  finish: (c, o, t) => {
    ;[[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]].forEach(([f, at]) => tone(c, o, t + at, { type: 'square', f, d: 0.12, v: 0.035 }))
    ;[[784, 0.5], [988, 0.58], [1175, 0.66]].forEach(([f, at]) => tone(c, o, t + at, { type: 'square', f, d: 0.1, v: 0.03 }))
    ;[1047, 1319, 1568, 2093].forEach((f) => tone(c, o, t + 0.82, { type: 'triangle', f, a: 0.01, hold: 0.25, d: 0.9, v: 0.05 }))
  },
  dusk: (c, o, t) => tone(c, o, t, { f: 523, f2: 1046, a: 0.05, d: 0.6, v: 0.1 }),
  dawn: (c, o, t) => tone(c, o, t, { f: 1046, f2: 523, a: 0.05, d: 0.6, v: 0.1 }),
}
function engine(c, o, t, { lo, hi, end, d, cut, v }) {
  // two detuned saws through a soft clipper and low-pass: a short rev up and back down
  const shaper = c.createWaveShaper()
  const curve = new Float32Array(256)
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * 2 - 1
    curve[i] = Math.tanh(x * 2.2)
  }
  shaper.curve = curve
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = cut
  const g = env(c, t, 0.06, v, d - 0.06, 0)
  for (const det of [0, 7]) {
    const s = c.createOscillator()
    s.type = 'sawtooth'
    s.detune.value = det
    s.frequency.setValueAtTime(lo, t)
    s.frequency.exponentialRampToValueAtTime(hi, t + d * 0.35)
    s.frequency.exponentialRampToValueAtTime(end, t + d)
    s.connect(shaper)
    s.start(t)
    s.stop(t + d + 0.05)
  }
  shaper.connect(lp).connect(g).connect(o)
}

/* ---------- soundscapes ---------- */
/* Small one-off sounds the scenes sprinkle in. */
const BITS = {
  bird: (c, o, t) => {
    const base = 2600 + rand() * 1400
    const n = 2 + ((rand() * 4) | 0)
    for (let k = 0; k < n; k++) tone(c, o, t + k * (0.09 + rand() * 0.05), { f: base * (0.9 + rand() * 0.25), f2: base * (1.2 + rand() * 0.3), a: 0.01, d: 0.07, v: 0.035 })
  },
  cricket: (c, o, t) => {
    for (let k = 0; k < 3; k++) tone(c, o, t + k * 0.05, { f: 4400, a: 0.004, d: 0.03, v: 0.018 })
  },
  clank: (c, o, t) => {
    tone(c, o, t, { type: 'triangle', f: 760, d: 0.25, v: 0.05 })
    tone(c, o, t, { type: 'triangle', f: 1230, d: 0.18, v: 0.03 })
  },
  beep: (c, o, t) => {
    for (let k = 0; k < 3; k++) tone(c, o, t + k * 0.55, { type: 'square', f: 1040, a: 0.005, hold: 0.18, d: 0.03, v: 0.012 })
  },
  wrench: (c, o, t) => {
    // pit-crew impact wrench: a short rattling buzz
    const s = c.createOscillator()
    s.type = 'square'
    s.frequency.value = 85
    const am = c.createOscillator()
    am.frequency.value = 38
    const amg = c.createGain()
    amg.gain.value = 0.5
    const g = c.createGain()
    g.gain.value = 0.5
    am.connect(amg).connect(g.gain)
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1100
    bp.Q.value = 1.5
    const e = env(c, t, 0.01, 0.05, 0.08, 0.4 + rand() * 0.3)
    s.connect(g).connect(bp).connect(e).connect(o)
    s.start(t)
    am.start(t)
    s.stop(t + 0.9)
    am.stop(t + 0.9)
  },
  gull: (c, o, t) => {
    for (let k = 0; k < 2; k++) tone(c, o, t + k * 0.32, { type: 'triangle', f: 1500, f2: 950, a: 0.02, d: 0.25, v: 0.02 })
  },
  chime: (c, o, t) => {
    const f = [880, 988, 1175, 1319][(rand() * 4) | 0]
    tone(c, o, t, { f, d: 2.2, v: 0.025 })
    tone(c, o, t, { f: f * 2.76, d: 1.2, v: 0.006 })
  },
  flutter: (c, o, t) => burst(c, o, t, { f: 900, q: 0.6, d: 0.6, v: 0.03, type: 'lowpass' }),
}

/* A steady bed: noise through a filter whose level (and optionally pitch) drifts slowly. */
function bed(c, out, { type = 'lowpass', f = 500, q = 0.7, v = 0.05, lfo = 0.08, depth = 0.5, sweep = 0 }) {
  const s = noise(c)
  const fl = c.createBiquadFilter()
  fl.type = type
  fl.frequency.value = f
  fl.Q.value = q
  const g = c.createGain()
  g.gain.value = v
  const l = c.createOscillator()
  l.frequency.value = lfo
  const lg = c.createGain()
  lg.gain.value = v * depth
  l.connect(lg).connect(g.gain)
  if (sweep) {
    const sg = c.createGain()
    sg.gain.value = sweep
    l.connect(sg).connect(fl.frequency)
  }
  s.connect(fl).connect(g).connect(out)
  s.start(0, rand() * 1.5)
  l.start()
  return () => {
    try {
      s.stop()
      l.stop()
    } catch {
      /* already stopped */
    }
  }
}

/* Each scene: steady beds, plus sprinkled bits whose mix depends on the mood. */
const SCENES = {
  // Meadow trail: a park with a breeze, a stream, birds; crickets once the sun goes down
  cycle: {
    beds: [{ f: 380, v: 0.05, lfo: 0.07 }, { type: 'bandpass', f: 1250, q: 1.1, v: 0.02, lfo: 0.37, depth: 0.45 }], // breeze, stream
    bits: (dark) => (dark ? [['cricket', 0.9], ['bird', 0.12]] : [['bird', 0.55]]),
  },
  // Mountain detour: canyon wind, roadwork clanks and a reversing digger's beeper; crickets at night
  bike: {
    beds: [{ type: 'bandpass', f: 460, q: 0.9, v: 0.05, lfo: 0.05, depth: 0.6, sweep: 220 }], // canyon wind
    bits: (dark) => (dark ? [['cricket', 0.7], ['beep', 0.06], ['clank', 0.04]] : [['clank', 0.2], ['beep', 0.07], ['bird', 0.1]]),
  },
  // Golden coast pit stop: waves on the shore, a distant crowd, impact wrenches, gulls
  car: {
    beds: [{ f: 560, v: 0.07, lfo: 0.09, depth: 0.9 }, { type: 'bandpass', f: 420, q: 0.6, v: 0.014, lfo: 0.2, depth: 0.3 }], // waves, crowd
    bits: (dark) => (dark ? [['wrench', 0.13], ['gull', 0.05], ['cricket', 0.3]] : [['wrench', 0.2], ['gull', 0.18]]),
  },
  // Sky castle: high wind, flags flapping, a far-off castle chime
  plane: {
    beds: [{ type: 'bandpass', f: 620, q: 0.7, v: 0.05, lfo: 0.06, depth: 0.6, sweep: 320 }, { type: 'highpass', f: 2800, v: 0.0025, lfo: 0.13 }], // high wind
    bits: (dark) => (dark ? [['chime', 0.1], ['flutter', 0.12]] : [['flutter', 0.22], ['chime', 0.07]]),
  },
}

let scene = null // { id, gain, stops[] }
let bitTimer = 0
function startScene(id) {
  if (!ctx) return
  const t = ctx.currentTime
  if (scene?.id === id) return
  if (scene) {
    const old = scene
    old.gain.gain.cancelScheduledValues(t)
    old.gain.gain.setValueAtTime(old.gain.gain.value, t)
    old.gain.gain.linearRampToValueAtTime(0.0001, t + 1.5)
    setTimeout(() => (old.stops.forEach((s) => s()), old.gain.disconnect()), 1700)
  }
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.linearRampToValueAtTime(1, t + 2)
  gain.connect(ambBus)
  const def = SCENES[id]
  scene = { id, gain, stops: def.beds.map((b) => bed(ctx, gain, b)) }
}
function sprinkle() {
  clearTimeout(bitTimer)
  bitTimer = setTimeout(sprinkle, 400 + rand() * 500)
  if (!ctx || !on || ctx.state !== 'running' || !scene) return
  const id = scene.id
  const dark = getNight() // evening or night
  for (const [name, p] of SCENES[id].bits(dark)) if (rand() < p * 0.45) BITS[name](ctx, scene.gain, ctx.currentTime + rand() * 0.3)
}

/* ---------- stops ---------- */
/* Each stop's theme gets a short tune as its card opens. */
const STINGER = {
  // About: a friendly "hello", two warm marimba notes
  about: (c, o, t) => {
    tone(c, o, t, { f: 659, d: 0.45, v: 0.14 })
    tone(c, o, t, { f: 1318, d: 0.2, v: 0.03 })
    tone(c, o, t + 0.16, { f: 988, d: 0.6, v: 0.14 })
    tone(c, o, t + 0.16, { f: 1976, d: 0.25, v: 0.03 })
  },
  // Experience: a small achievement fanfare
  experience: (c, o, t) => {
    ;[[523, 0], [659, 0.11], [784, 0.22]].forEach(([f, at]) => tone(c, o, t + at, { type: 'sawtooth', f, d: 0.16, v: 0.035 }))
    tone(c, o, t + 0.34, { type: 'sawtooth', f: 1047, a: 0.01, hold: 0.18, d: 0.45, v: 0.04 })
    tone(c, o, t + 0.34, { type: 'triangle', f: 1047, a: 0.01, hold: 0.18, d: 0.5, v: 0.08 })
  },
  // Skills: a retro level-up
  skills: (c, o, t) => {
    ;[392, 523, 659, 784, 1047, 1319].forEach((f, k) => tone(c, o, t + k * 0.05, { type: 'square', f, d: 0.08, v: 0.035 }))
    tone(c, o, t + 0.32, { type: 'square', f: 1568, d: 0.35, v: 0.03 })
  },
  // Projects: two hammer taps on wood, then a sparkle (something built)
  projects: (c, o, t) => {
    for (const at of [0, 0.17]) {
      burst(c, o, t + at, { f: 900, q: 3, d: 0.06, v: 0.3 })
      tone(c, o, t + at, { type: 'triangle', f: 220, d: 0.08, v: 0.08 })
    }
    ;[2093, 2637, 3136].forEach((f, k) => tone(c, o, t + 0.38 + k * 0.06, { f, d: 0.35, v: 0.045 }))
  },
  // Contact: a message "pop" and a double notification ping
  contact: (c, o, t) => {
    tone(c, o, t, { f: 300, f2: 900, a: 0.005, d: 0.08, v: 0.12 })
    tone(c, o, t + 0.14, { f: 1568, d: 0.25, v: 0.1 })
    tone(c, o, t + 0.28, { f: 2093, d: 0.4, v: 0.1 })
  },
}

/* Sounds of what happens at each world's stop. */
const SCENE_FX = {
  // meadow water stall
  squeak: (c, o, t) => tone(c, o, t, { type: 'triangle', f: 2600, f2: 2300, a: 0.02, hold: 0.15, d: 0.1, v: 0.025 }),
  kickstand: (c, o, t) => (tone(c, o, t, { type: 'triangle', f: 1400, d: 0.06, v: 0.05 }), tone(c, o, t + 0.05, { type: 'triangle', f: 950, d: 0.08, v: 0.04 })),
  steps: (c, o, t, n = 4, f = 700) => {
    for (let k = 0; k < n; k++) burst(c, o, t + k * 0.32, { f: f + rand() * 200, q: 0.8, d: 0.06, v: 0.06 })
  },
  clink: (c, o, t) => (tone(c, o, t, { f: 3400, d: 0.3, v: 0.05 }), tone(c, o, t + 0.07, { f: 4200, d: 0.25, v: 0.035 })),
  gulps: (c, o, t) => {
    for (let k = 0; k < 3; k++) tone(c, o, t + k * 0.42, { f: 260, f2: 130, a: 0.01, d: 0.12, v: 0.12 })
  },
  pour: (c, o, t) => {
    const s = noise(c, false)
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1800
    bp.Q.value = 0.7
    const g = env(c, t, 0.08, 0.08, 0.35, 0.6)
    s.connect(bp).connect(g).connect(o)
    s.start(t)
    s.stop(t + 1.2)
    for (let k = 0; k < 6; k++) tone(c, o, t + 0.1 + rand() * 0.8, { f: 900 + rand() * 900, f2: 1600 + rand() * 900, a: 0.003, d: 0.04, v: 0.03 }) // droplets
  },
  swish: (c, o, t) => burst(c, o, t, { f: 2400, q: 0.6, d: 0.22, v: 0.05 }),
  sparkle: (c, o, t) => [1568, 2093, 2637].forEach((f, k) => tone(c, o, t + k * 0.06, { f, d: 0.3, v: 0.05 })),
  pump: (c, o, t) => {
    for (let k = 0; k < 3; k++) burst(c, o, t + k * 0.45, { f: 3500, q: 0.7, d: 0.18, v: 0.045, type: 'highpass' })
  },
  drip: (c, o, t) => {
    for (let k = 0; k < 3; k++) tone(c, o, t + k * 0.22, { f: 1200, f2: 2200, a: 0.002, d: 0.06, v: 0.04 })
  },
  coin: (c, o, t) => (tone(c, o, t, { type: 'square', f: 1976, d: 0.06, v: 0.035 }), tone(c, o, t + 0.07, { type: 'square', f: 2637, d: 0.3, v: 0.035 })),
  // canyon roadworks
  skid: (c, o, t) => burst(c, o, t, { f: 1500, q: 2.5, d: 0.35, v: 0.06 }),
  engineOff: (c, o, t) => engine(c, o, t, { lo: 110, hi: 120, end: 35, d: 0.8, cut: 600, v: 0.1 }),
  boing: (c, o, t) => tone(c, o, t, { type: 'triangle', f: 600, f2: 260, a: 0.01, d: 0.4, v: 0.08 }),
  scratch: (c, o, t) => {
    for (let k = 0; k < 5; k++) burst(c, o, t + k * 0.12, { f: 3000, q: 1.5, d: 0.05, v: 0.025 })
  },
  dots: (c, o, t) => {
    for (let k = 0; k < 3; k++) tone(c, o, t + k * 0.28, { type: 'triangle', f: 660, d: 0.08, v: 0.05 })
  },
  lightbulb: (c, o, t) => (tone(c, o, t, { f: 1568, d: 0.6, v: 0.13 }), tone(c, o, t + 0.08, { f: 2349, d: 0.7, v: 0.09 })),
  whistle: (c, o, t) => tone(c, o, t, { f: 1100, f2: 2000, a: 0.03, d: 0.3, v: 0.05 }),
  // coastal pit lane
  screech: (c, o, t) => burst(c, o, t, { f: 2200, q: 4, d: 0.45, v: 0.06 }),
  airjack: (c, o, t) => burst(c, o, t, { f: 4000, q: 0.5, d: 0.6, v: 0.05, type: 'highpass' }),
  garage: (c, o, t) => {
    for (let k = 0; k < 10; k++) tone(c, o, t + k * 0.07, { type: 'square', f: 110 + rand() * 30, d: 0.04, v: 0.018 }) // roller door rattling up
  },
  clunk: (c, o, t) => (tone(c, o, t, { type: 'triangle', f: 160, d: 0.14, v: 0.12 }), burst(c, o, t, { f: 600, q: 1, d: 0.06, v: 0.1 })),
  wrench2: (c, o, t) => (BITS.wrench(c, o, t), BITS.wrench(c, o, t + 0.12)),
  thunk: (c, o, t) => tone(c, o, t, { type: 'sine', f: 120, f2: 70, d: 0.18, v: 0.16 }),
  slam: (c, o, t) => (tone(c, o, t, { type: 'triangle', f: 130, d: 0.18, v: 0.14 }), burst(c, o, t, { f: 400, q: 0.8, d: 0.1, v: 0.12 })),
  lights: (c, o, t) => {
    // race start lights: three short beeps and a long high one
    for (let k = 0; k < 3; k++) tone(c, o, t + k * 0.4, { type: 'square', f: 880, a: 0.005, hold: 0.12, d: 0.03, v: 0.03 })
    tone(c, o, t + 1.2, { type: 'square', f: 1760, a: 0.005, hold: 0.4, d: 0.1, v: 0.03 })
  },
  cheer: (c, o, t) => {
    const s = noise(c, false)
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 1100
    bp.Q.value = 0.6
    const g = env(c, t, 0.4, 0.05, 1.4, 0.3)
    s.connect(bp).connect(g).connect(o)
    s.start(t)
    s.stop(t + 2.2)
  },
  // sky castle helipad
  settle: (c, o, t) => burst(c, o, t, { f: 1200, q: 0.5, d: 0.5, v: 0.05, type: 'lowpass' }),
  stopWhistle: (c, o, t) => {
    for (let k = 0; k < 2; k++) {
      const o2 = c.createOscillator()
      o2.frequency.value = 2900
      const v = c.createOscillator()
      v.frequency.value = 32
      const vg = c.createGain()
      vg.gain.value = 120
      v.connect(vg).connect(o2.frequency)
      const g = env(c, t + k * 0.32, 0.01, 0.04, 0.05, 0.16)
      o2.connect(g).connect(o)
      o2.start(t + k * 0.32)
      v.start(t + k * 0.32)
      o2.stop(t + k * 0.32 + 0.3)
      v.stop(t + k * 0.32 + 0.3)
    }
  },
  metalSteps: (c, o, t) => {
    for (let k = 0; k < 5; k++) tone(c, o, t + k * 0.28, { type: 'triangle', f: 520 + rand() * 120, d: 0.07, v: 0.035 })
  },
  pen: (c, o, t) => {
    for (let k = 0; k < 3; k++) burst(c, o, t + k * 0.5, { f: 3500, q: 3, d: 0.03, v: 0.06 })
  },
  cleared: (c, o, t) => [784, 1047, 1319, 1568].forEach((f, k) => tone(c, o, t + k * 0.08, { type: 'triangle', f, d: 0.4, v: 0.08 })),
}
Object.assign(FX, SCENE_FX, Object.fromEntries(Object.entries(STINGER).map(([k, f]) => ['stop-' + k, f])))

/* When each sound plays, in seconds after the vehicle has parked (matching the animations). */
const CYCLE_IN = 0.72 // the rider takes this long to get off
const CAR_FIX = (r) => 2.2 + r * (5 / 3.3) // the pit crew's timeline, stretched as in Car.jsx
const CUES = {
  cycle: [[0, 'squeak'], [0.35, 'kickstand'], [CYCLE_IN + 0.4, 'steps'], [CYCLE_IN + 2.8, 'clink'], [CYCLE_IN + 3.05, 'gulps'], [CYCLE_IN + 4.5, 'pour'],
    [CYCLE_IN + 4.6, 'pump'], [CYCLE_IN + 5.7, 'swish'], [CYCLE_IN + 6.5, 'sparkle'], [CYCLE_IN + 7.25, 'drip'], [CYCLE_IN + 8.0, 'coin']],
  bike: [[0, 'skid'], [0.1, 'engineOff'], [0.8, 'steps'], [CYCLE_IN + 0.3, 'boing'], [CYCLE_IN + 0.6, 'scratch'], [CYCLE_IN + 2.0, 'dots'], [CYCLE_IN + 3.7, 'lightbulb'], [CYCLE_IN + 4.95, 'whistle']],
  car: [[0, 'screech'], [0.15, 'airjack'], [0.2, 'garage'], [0.9, 'steps'], [CAR_FIX(0.15), 'clunk'], [CAR_FIX(0.4), 'wrench2'], [CAR_FIX(0.45), 'clunk'],
    [CAR_FIX(1.5), 'thunk'], [CAR_FIX(2.0), 'thunk'], [CAR_FIX(2.2), 'wrench2'], [CAR_FIX(3.05), 'slam'], [CAR_FIX(3.15), 'slam'], [CAR_FIX(3.3), 'lights'], [CAR_FIX(3.3) + 1.3, 'cheer']],
  plane: [[0, 'settle'], [0.2, 'stopWhistle'], [0.8, 'metalSteps'], [PAD_ARRIVE + 0.2, 'swish'], [PAD_ARRIVE + 0.6, 'pen'], [PAD_ARRIVE + 1.2, 'swish'],
    [PAD_ARRIVE + 2.2, 'swish'], [PAD_ARRIVE + 3.2, 'swish'], [PAD_DONE - 1, 'cleared']],
}
let parkedFor = -1
function stopTick() {
  if (!on || !ctx || ctx.state !== 'running') return
  const w = getWorld()
  const parked = getActive() >= 0 && ride.park.k > 0.985 && Math.abs(ride.speed) < 0.6 && (w !== 'plane' || (ride.park.above ?? 9) < 0.03)
  if (!parked) {
    parkedFor = -1
    return
  }
  const before = parkedFor
  if (before < 0 && pending === getActive()) stinger(pending)
  if (before < 0) pending = -1
  parkedFor = before < 0 ? 0 : before + gsap.ticker.deltaRatio() / 60
  for (const [at, name] of CUES[w]) if (at > before && at <= parkedFor) FX[name](ctx, sfxBus, ctx.currentTime + 0.01)
}
/** A stop's card opened: its theme tune. */
let pending = -1
const stinger = (i) => play(STINGER[stops[i]?.id] ? 'stop-' + stops[i].id : 'arrive')
export function stopOpened(i) {
  // Jumping with the navbar flies past other stops: only the one you land on plays, once parked.
  if (ride.jump) pending = i
  else stinger(i)
}

/* Overall mix: effects and the ambient soundscape. */
export const MIX = { sfx: 1.8, amb: 1.25 } // ambience sits well under the effects, so it stays soothing

/* ---------- public ---------- */
function boot() {
  if (ctx) return
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = 1
  // Gentle bus compression keeps peaks soft while lifting everything to a clear level, and a
  // soft high cut takes the edge off so it stays soothing.
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -20
  comp.knee.value = 14
  comp.ratio.value = 3.5
  comp.attack.value = 0.006
  comp.release.value = 0.22
  const soft = ctx.createBiquadFilter()
  soft.type = 'highshelf'
  soft.frequency.value = 6500
  soft.gain.value = -5
  const makeup = ctx.createGain()
  makeup.gain.value = 1.6
  master.connect(soft).connect(comp).connect(makeup).connect(ctx.destination)
  sfxBus = ctx.createGain()
  sfxBus.gain.value = MIX.sfx
  sfxBus.connect(master)
  ambBus = ctx.createGain()
  ambBus.gain.value = MIX.amb
  ambBus.connect(master)
  gsap.ticker.add(stopTick)
  document.addEventListener('visibilitychange', () => {
    if (!on) return
    if (document.hidden) ctx.suspend()
    else ctx.resume()
  })
}
/** Start the (silent, paused) audio engine early, behind the loading screen, so turning sound
 *  on later doesn't stutter while the browser sets audio up. Nothing plays until the click. */
export function prewarm() {
  if (!ctx) boot()
}
export function play(name) {
  if (!on || !ctx || ctx.state !== 'running') return
  FX[name]?.(ctx, sfxBus, ctx.currentTime + 0.01)
}
export function setSound(next) {
  on = next
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* fine, just not remembered */
  }
  subs.forEach((fn) => fn())
  if (on) {
    boot()
    if (!ctx) return
    ctx.resume().then(() => {
      startScene(getWorld())
      sprinkle()
      play('ding')
    })
  } else if (ctx) {
    ctx.suspend()
  }
}
/** The world changed (behind the fade): cross-fade to its soundscape and play its ride's signature. */
const SIGNATURE = { cycle: 'bell', bike: 'rev', car: 'vroom', plane: 'whoosh' }
export function worldChanged(id) {
  if (!on || !ctx) return
  startScene(id)
  play(SIGNATURE[id])
}
// Sound was left on last visit: browsers only allow audio after a click or key press, so wait for one.
if (on) {
  const wake = () => {
    if (!on) return
    boot()
    ctx?.resume().then(() => {
      startScene(getWorld())
      sprinkle()
    })
  }
  for (const e of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(e, wake, { once: true, capture: true })
}
export { SCENES, BITS }
// Development only: lets automated tests watch which sounds fire.
if (import.meta.env.DEV) window.__sound = { FX, state: () => ({ on, ctx: ctx?.state ?? 'none', parkedFor }) }
