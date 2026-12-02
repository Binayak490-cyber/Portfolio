import { PitExtras } from '../voxel/stopProps.jsx'
import SoftClouds from './SoftClouds.jsx'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { stops } from '../../portfolioData.js'
import { FULL, PANELS, ROAD_HALF, curvatureAt, panelX, rng } from '../../lib/path.js'
import { hidesRoad, pads } from '../../lib/terrain.js'
import { createLand, inTitle, scatterOn } from '../../lib/land.js'
import { Box, Build, GlowSprite, Inst, Lantern, T, blockMat, glowMat, modelMat } from '../voxel/blocks.jsx'
import { Beam, LightPool } from '../vehicles/parts.jsx'
import { AtStop, GroundDetails, Boat, NEON, VoxelLand, VoxelPad, VoxelRoad, VoxelSign, VoxelWater, bushGeo, flowerGeo, palmGeo, rockGeo, turf } from '../voxel/world.jsx'

const PALETTE = { grass: ['#a9c25a', '#e0b878', '#b9b860', '#9cbd66', '#c9bc6a'], sand: '#f3dda2', rock: '#c98a5a', bed: '#ecd69a', dirt: '#b97a48', stone: '#a9674a' }
const land = createLand({ hill: 5.5, back: 5, bias: 0.1 })
// Sandy patches through the grass; terracotta on the high terraces.
const tops = (x, z, kind, rand) => {
  if (kind !== 0) return null
  const h = land.heightAt(x, z)
  const n = Math.sin(x * 0.31) + Math.sin(z * 0.27 + x * 0.1)
  if (h > 9.5) return rand() < 0.5 ? '#d08a56' : '#c47a4a'
  return n > 1.05 ? '#f0d79a' : null
}

const TAR = ['#5d6068', '#575a62', '#64676f', '#53565e']
const H = ROAD_HALF
// Red and white kerbs on real bends only.
const bends = (() => {
  const step = 1
  const on = []
  for (let d = 0; d < FULL; d += step) {
    const k = curvatureAt(d, 2)
    on.push(Math.abs(k) >= 0.026 ? Math.sign(k) : 0)
  }
  for (let a = 0; a < on.length; ) {
    let b = a
    while (b < on.length && on[b] === on[a]) b++
    if (b - a < 6) on.fill(0, a, b)
    a = b
  }
  return on
})()
function Road() {
  const paint = (lat, d, rand) => {
    const a = Math.abs(lat)
    if (a > H) {
      const b = bends[Math.floor(d)] ?? 0
      if (lat < 0 && pads.some((p) => Math.abs(p.d - d) < 6.8)) return null
      const outer = b && Math.sign(lat) === -b
      const band = Math.floor(d / 1.5) % 2
      if (b) return a > H + 0.5 && !outer ? null : { c: band ? '#f4efe6' : '#d8392f', h: outer ? 0.62 : 0.12 }
      return a < H + 0.5 ? { c: '#cbb07a', h: 0 } : null
    }
    if (a > H - 0.55 && a < H - 0.1) return { c: '#e9e4d8', h: 0.01 }
    if (a < 0.26 && d % 4.5 < 2.4) return { c: '#f2ecdd', h: 0.01 }
    return { c: TAR[(rand() * 4) | 0] }
  }
  return <VoxelRoad runs={[[0, FULL - 1]]} reach={[H + 0.75, H + 0.75]} paint={paint} />
}

/** Eroded sandstone stack of 0.25 blocks: banded layers, overhanging ledges, green top, rubble at the foot. */
const tower = (seed) => {
  const r = rng(seed)
  const b = []
  const B = 0.25
  const bands = ['#b5613f', '#d58a56', '#c27048', '#e0a066', '#a9583c', '#cf7c4e']
  const H = 7
  // Radius of each course, shrinking upward with wobble and the odd ledge
  const lobes = Array.from({ length: 4 }, () => [r() * 6.28, 0.25 + r() * 0.35])
  for (let y = 0; y < H; y += B) {
    const t = y / H
    let base = 1.75 - t * 0.75 + Math.sin(y * 1.7 + seed) * 0.08
    if (Math.abs(y % 1.5 - 1.25) < 0.01) base += 0.22 // overhanging ledge
    const band = bands[Math.floor(y / 0.75 + Math.sin(y) * 0.3) % bands.length]
    for (let x = -2.5; x <= 2.5; x += B)
      for (let z = -2.5; z <= 2.5; z += B) {
        const a = Math.atan2(z, x)
        let rad = base
        for (const [la, lr] of lobes) rad += Math.max(0, Math.cos(a - la)) ** 3 * lr * (1 - t * 0.6)
        const d = Math.hypot(x, z)
        if (d > rad || d < rad - 0.6) continue
        const crack = Math.abs(Math.sin(a * 5 + seed) * Math.cos(y * 2.2)) > 0.97
        const c = crack ? '#7a3b28' : Math.abs(y % 1.5 - 1.25) < 0.01 ? '#e8b07a' : r() < 0.18 ? '#9c4e33' : band
        b.push([x, y + B / 2, z, B, B, B, c])
      }
  }
  // Flat cap with grass, scrub and a cactus
  const topR = 1.0
  for (let x = -1.25; x <= 1.25; x += B)
    for (let z = -1.25; z <= 1.25; z += B) {
      if (Math.hypot(x, z) > topR + r() * 0.2) continue
      b.push([x, H + B / 2, z, B, B, B, r() < 0.25 ? '#8faa48' : '#a5b955'])
      if (r() < 0.12) b.push([x, H + B * 1.5, z, B, B, B, r() < 0.5 ? '#6f9a3f' : '#7fa648'])
    }
  b.push([0.25, H + 0.5, 0, 0.18, 0.6, 0.18, '#4f8f45'], [0.42, H + 0.55, 0, 0.18, 0.18, 0.18, '#4f8f45'], [0.42, H + 0.72, 0, 0.18, 0.18, 0.18, '#4f8f45'])
  // Fallen rubble around the foot
  for (let k = 0; k < 22; k++) {
    const a = r() * 6.28
    const d = 1.9 + r() * 1.2
    const q = B * (1 + ((r() * 2) | 0))
    b.push([Math.round(Math.cos(a) * d * 4) / 4, q / 2, Math.round(Math.sin(a) * d * 4) / 4, q, q, q, r() < 0.5 ? '#b5613f' : '#c98a5a'])
  }
  return b
}

function Scenery() {
  const d = useMemo(() => {
    const o = { palm: [], bush: [], rock: [], rc: [], flower: [], fc: [], turf: [], tc: [], mesa: [] }
    const q = (r) => ((r() * 4) | 0) * (Math.PI / 2)
    scatterOn(land, 91, 13000, ({ x, z, y, kind, near, shore, scr, rand, pick }) => {
      if (kind === 3) return
      const r = rand()
      if (r < (shore < 18 || scr === 0 || scr === 3 ? 0.055 : 0.02)) {
        if (near < 5 || inTitle(x, z) || !land.flatAt(x, z) || hidesRoad(x, z, 5.2)) return
        o.palm.push(T(x, y, z, 0, q(rand), 0))
      } else if (r < 0.065 && scr === 1) {
        if (near < 7.5 || hidesRoad(x, z - 2, 8)) return
        if (o.mesa.some((m) => Math.hypot(m[0] - x, m[2] - z) < 5)) return
        o.mesa.push([x, y, z])
      } else if (r < 0.11) {
        o.rock.push(T(x, y - 0.05, z, 0, q(rand), 0))
        o.rc.push(pick(['#d9a27a', '#c98a5a', '#b5a08c']))
      } else if (r < 0.2) o.bush.push(T(x, y, z, 0, q(rand), 0))
      else if (r < 0.26 && kind === 0) {
        const c = pick(['#ff8fa8', '#ffd36b', '#fff1e0'])
        for (let k = 0; k < 3; k++) {
          o.flower.push(T(x + ((rand() * 4) | 0) * 0.25 - 0.375, y, z + ((rand() * 4) | 0) * 0.25 - 0.375))
          o.fc.push(c)
        }
      } else if (r < 0.42 && kind === 0) {
        o.turf.push(T(x, y, z, 0, q(rand), 0))
        o.tc.push(pick(['#b9c95f', '#9ab54f', '#d4c76a']))
      }
    })
    return o
  }, [])
  const g = useMemo(() => ({ palm: palmGeo(), bush: bushGeo(['#7fa648', '#93b552', '#6b9440']), rock: rockGeo(['#ffffff', '#eeeeee', '#dddddd']), flower: flowerGeo() }), [])
  return (
    <>
      <Inst geo={g.palm} matrices={d.palm} mat={modelMat(0.5)} />
      <Inst geo={g.bush} matrices={d.bush} mat={modelMat(0.25)} />
      <Inst geo={g.rock} matrices={d.rock} colors={d.rc} mat={modelMat(0.25)} />
      <Inst geo={g.flower} matrices={d.flower} colors={d.fc} mat={modelMat(0.25)} shadow={false} />
      <Inst geo={turf} matrices={d.turf} colors={d.tc} mat={modelMat(0.25)} shadow={false} />
      {d.mesa.map(([x, y, z], i) => <Build key={i} boxes={towers[i % 3]} size={0.25} position={[x, y - 0.3, z]} />)}
      {[[0, 3, -38], [0, 10, -31], [3, 16, -40], [0, -33, -44]].map(([i, x, z]) => <Build key={x} boxes={towers[Math.abs(x) % 3]} size={0.25} position={[Math.round(panelX(i) + x), -3.4, z]} scale={0.9} />)}
    </>
  )
}
const towers = [tower(3), tower(14), tower(27)]

/** Block city on an island across the last bay. */
/** Harbour town on an island across the last bay: stepped blocks, window grids, rooftop kit, quay and palms. */
function City() {
  const blink = useRef()
  const d = useMemo(() => {
    const rand = rng(33)
    const m = []
    const c = []
    const lit = []
    const dark = []
    const red = []
    const cx = Math.round(panelX(PANELS - 1) - 2)
    const add = (x, y, z, w, h, dep, col) => {
      m.push(T(x, y, z, 0, 0, 0, w, h, dep))
      c.push(col)
    }
    // Island with a sandy rim and a stone quay
    for (let x = -13; x <= 13; x++) for (let z = -5; z <= 5; z++) {
      const q = (x / 13) ** 2 + (z / 5) ** 2
      if (q < 1.05) add(cx + x, -0.1, -39 + z, 1, 0.9, 1, q > 0.7 ? '#e9d49c' : '#d8c28c')
    }
    for (let x = -8; x <= 8; x += 1) add(cx + x, 0.42, -34.2, 1, 0.16, 0.8, x % 2 ? '#a8a59c' : '#b7b3a9')
    for (let x = -7; x <= 7; x += 3.5) add(cx + x, 0.3, -33.4, 0.25, 0.8, 0.25, '#6b4a30')
    const facades = ['#e8cfa8', '#d9b48f', '#c9a98c', '#e3c9b3', '#b5a2c4', '#a8c3d4']
    for (let k = 0; k < 34; k++) {
      const u = rand() * 2 - 1
      const x = cx + Math.round(u * 10 * 2) / 2
      const z = -36.5 - Math.round(rand() * 5 * 2) / 2
      const h = Math.round((1.5 + rand() * 1.5 + Math.exp(-u * u * 4) * (1 + rand() * 3.5)) * 2) / 2
      const w = 1 + ((rand() * 3) | 0) * 0.5
      const col = facades[(rand() * facades.length) | 0]
      add(x, 0.3 + h / 2, z, w, h, w, col)
      add(x, 0.3 + h + 0.06, z, w + 0.12, 0.12, w + 0.12, '#9a8f86') // roof edge
      // Window grid on the bay side: lit or dark panes with sills
      for (let y = 0.7; y < h - 0.1; y += 0.5)
        for (let o = -w / 2 + 0.25; o < w / 2; o += 0.5) {
          const pane = T(x + o, 0.3 + y, z + w / 2 + 0.01, 0, 0, 0, 0.2, 0.24, 0.04)
          ;(rand() < 0.4 ? lit : dark).push(pane)
          add(x + o, 0.3 + y - 0.15, z + w / 2 + 0.03, 0.26, 0.04, 0.06, '#f2ead8')
        }
      // Setback storey on the tall ones
      if (h > 3.5) {
        add(x, 0.3 + h + 0.5, z, w * 0.6, 1, w * 0.6, col)
        for (const o of [-0.15, 0.15]) lit.push(T(x + o, 0.3 + h + 0.55, z + w * 0.3 + 0.01, 0, 0, 0, 0.18, 0.22, 0.04))
      }
      // Rooftop kit: water tank, vents, antenna with a red light
      const top = 0.3 + h + (h > 3.5 ? 1 : 0)
      const q = rand()
      if (q < 0.3) {
        add(x + 0.2, top + 0.25, z - 0.1, 0.35, 0.4, 0.35, '#8a6a4a')
        add(x + 0.2, top + 0.5, z - 0.1, 0.4, 0.08, 0.4, '#6b4a30')
      } else if (q < 0.55) {
        add(x - 0.2, top + 0.1, z, 0.25, 0.2, 0.25, '#bfc3c9')
        add(x + 0.25, top + 0.1, z + 0.2, 0.2, 0.15, 0.2, '#bfc3c9')
      } else if (q < 0.7 && h > 3) {
        add(x, top + 0.7, z, 0.06, 1.4, 0.06, '#8d8a84')
        red.push(T(x, top + 1.45, z, 0, 0, 0, 0.14, 0.14, 0.14))
      } else if (q < 0.85) add(x, top + 0.04, z, w * 0.8, 0.08, w * 0.8, '#7fb556') // roof garden
      // Awning over a shop at street level
      if (rand() < 0.45) add(x, 0.75, z + w / 2 + 0.15, w * 0.8, 0.06, 0.3, ['#d8392f', '#2f78d0', '#e0a52e'][(rand() * 3) | 0])
    }
    // Palms along the shore
    const palms = []
    for (let x = -11; x <= 11; x += 2.5) palms.push(T(cx + x + rand() * 0.6, 0.3, -34.9 + rand() * 0.5, 0, rand() * 6, 0, 0.45, 0.45, 0.45))
    // Lighthouse at the end of the quay
    for (let y = 0; y < 3; y += 0.5) add(cx + 11, 0.55 + y, -35, 0.7 - y * 0.06, 0.5, 0.7 - y * 0.06, y % 1 ? '#d8392f' : '#f4efe6')
    lit.push(T(cx + 11, 3.55, -35, 0, 0, 0, 0.45, 0.4, 0.45))
    add(cx + 11, 3.85, -35, 0.6, 0.2, 0.6, '#3a3d47')
    return { m, c, lit, dark, red, palms }
  }, [])
  const palm = useMemo(() => palmGeo(), [])
  useFrame(({ clock }) => (blink.current.visible = Math.sin(clock.elapsedTime * 3) > 0))
  return (
    <>
      <Inst matrices={d.m} colors={d.c} mat={blockMat('#ffffff', 0.25)} />
      <Inst matrices={d.lit} mat={glowMat('#ffdf8e')} shadow={false} />
      <Inst matrices={d.dark} mat={blockMat('#3a4a66', 0.25)} shadow={false} />
      <group ref={blink}><Inst matrices={d.red} mat={glowMat('#ff3b30')} shadow={false} /></group>
      <Inst geo={palm} matrices={d.palms} mat={modelMat(0.25)} />
    </>
  )
}

const tyre = (() => {
  const b = []
  for (let k = 0; k < 4; k++)
    for (const [x, z] of [[0, 0.36], [0, -0.36], [0.36, 0], [-0.36, 0], [0.27, 0.27], [-0.27, 0.27], [0.27, -0.27], [-0.27, -0.27]]) b.push([x, 0.15 + k * 0.3, z, 0.28, 0.28, 0.28, k % 2 ? '#2b2933' : '#1f1d26'])
  return b
})()
const cabinet = [
  [0, 0.75, 0, 0.9, 1.5, 1, '#cf2f2c'], [0, 1.55, 0, 1, 0.15, 1.1, '#4a4754'],
  ...[0.35, 0.75, 1.15].map((y) => [-0.47, y, 0, 0.06, 0.1, 0.6, '#f0e8da']),
]
const gantry = (() => {
  const b = []
  for (const x of [-2.5, 2.5]) for (let y = 0.25; y < 5; y += 0.5) b.push([x, y, 0, 0.5, 0.5, 0.5, y % 1 > 0.5 ? '#8d8a86' : '#9d9a95'])
  for (let x = -2.5; x <= 2.5; x += 0.5) {
    b.push([x, 5.25, 0, 0.5, 0.5, 0.5, (x * 2) % 2 ? '#d8392f' : '#f4efe6'])
    b.push([x, 5.65, 0, 0.5, 0.3, 0.7, '#8d8a86'])
  }
  return b
})()

/** Pit-lane streetlamp: pole, arm out over the lane, and a lamp that throws light down after dark. */
const lampPost = [
  [0, 0.15, 0, 0.5, 0.3, 0.5, '#5d5a63'],
  [0, 2.2, 0, 0.2, 4.1, 0.2, '#6d6a73'],
  [-0.65, 4.2, 0, 1.5, 0.16, 0.18, '#6d6a73'],
  [-1.3, 4.08, 0, 0.5, 0.14, 0.34, '#4a4754'],
]
function StreetLamp({ p }) {
  return (
    <group position={p}>
      <Build boxes={lampPost} size={0.25} />
      <mesh position={[-1.3, 3.98, 0]} material={glowMat('#fff2cf')}><boxGeometry args={[0.4, 0.06, 0.26]} /></mesh>
      <GlowSprite p={[-1.3, 3.9, 0]} size={2.8} c="#ffd58a" max={0.8} />
      <group position={[-1.3, 3.9, 0]} rotation-x={Math.PI / 2}><Beam position={[0, 0, 0]} length={3.9} radius={1.3} color="#ffe2a8" opacity={0.15} darkOnly /></group>
      <LightPool p={[-1.3, 0.05, 0]} s={[4.2, 4.2]} c="#ffd98a" max={0.5} />
    </group>
  )
}

function PitStop({ stop, i }) {
  return (
    <>
      <VoxelPad d={pads[i].d} color={['#b5b0a8', '#aaa59d', '#bfbab2']} />
      <VoxelSign stop={stop} i={i} look={{ bg: '#2b2540', fg: '#fff6e2', rim: NEON[i] }} rim="#5a4a70" post="#4a4058" />
      <AtStop i={i} left={5}>
        {[-1.75, 1.75].map((x) => Array.from({ length: 13 }, (_, k) => <Box key={x + k * 9} p={[x, 0.02, -3 + k * 0.5]} s={[0.25, 0.06, 0.5]} c="#d8392f" />))}
        {[-3.25, 3.25].map((z) => <Box key={z} p={[0, 0.02, z]} s={[3.75, 0.06, 0.25]} c="#ffc832" />)}
        <Box p={[0, 0.02, 2.5]} s={[2.25, 0.06, 0.25]} c="#ffc832" />
        {Array.from({ length: 10 }, (_, k) => Math.abs(-4.5 + k) < 1.6 ? null : <Box key={k} p={[2.75, 0.4, -4.5 + k]} s={[0.5, 0.8, 1]} c={k % 2 ? '#f4efe6' : '#d8392f'} />)}
        <group position={[0.25, 0, 4.5]}>
          <Build boxes={gantry} size={0.5} />
          {[-1.25, 0, 1.25].map((x) => <Lantern key={x} p={[x, 4.75, 0]} s={0.42} />)}
          {/* after dark: the gantry floods the pit box with light from above */}
          {[-1.25, 0, 1.25].map((x) => (
            <group key={x} position={[x, 4.5, 0]} rotation-x={Math.PI / 2}><Beam position={[0, 0, 0]} length={4.5} radius={1.1} color="#ffe6b0" opacity={0.12} darkOnly /></group>
          ))}
          <LightPool p={[0, 0.05, -1.2]} s={[5.6, 5.2]} c="#ffe0a0" max={0.55} />
        </group>
        <StreetLamp p={[3.6, 0, 0.6]} />
        <group rotation-y={Math.PI}>
          <StreetLamp p={[2.4, 0, 3.4]} />
        </group>
        <Build boxes={cabinet} size={0.25} position={[3.75, 0, 2.7]} />
        <Build boxes={cabinet} size={0.25} position={[3.75, 0, 3.9]} />
        <Build boxes={tyre} size={0.3} position={[3.75, 0, -2.6]} />
        <Build boxes={tyre} size={0.3} position={[3.75, 0, -3.8]} />
        <Build boxes={tyre} size={0.3} position={[4.9, 0, -3.2]} scale={[1, 0.5, 1]} />
      </AtStop>
    </>
  )
}

export default function CoastWorld() {
  return (
    <>
      <VoxelLand land={land} palette={PALETTE} tops={tops} />
      <VoxelWater land={land} shallow="#5fe0d2" mid="#2fb9cc" deep="#1f86b3" />
      <Road />
      <Scenery />
      <GroundDetails land={land} seed={23} greens={['#b9c95f', '#9ab54f', '#d4c76a']} stones={['#e3cfa0', '#c9a87a', '#b5a08c']} mushrooms={false} />
      <City />
      <SoftClouds sky />
      {stops.map((s, i) => <PitStop key={s.id} stop={s} i={i} />)}
      {stops.map((s, i) => <PitExtras key={s.id} i={i} />)}
      <Boat x={panelX(0) + 5} z={-28} r={0.4} />
      <Boat x={panelX(0) - 6} z={-38} r={2.2} />
      <Boat x={panelX(3) + 3} z={-28} r={4} />
    </>
  )
}
