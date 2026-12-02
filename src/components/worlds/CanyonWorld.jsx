import { RoadworkExtras } from '../voxel/stopProps.jsx'
import SoftClouds from './SoftClouds.jsx'
import { boulderGeo, logGeo, shrubGeo, spireGeo } from '../voxel/props.js'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { stops } from '../../portfolioData.js'
import { PANELS, ROAD_HALF, panelX, rng } from '../../lib/path.js'
import { GRAVEL_HALF, STUB, detours, frameOnDetour, highway, nearDetour } from '../../lib/detour.js'
import { hidesRoad } from '../../lib/terrain.js'
import { createLand, deck, inTitle, scatterOn } from '../../lib/land.js'
import { Box, Build, GlowSprite, Inst, T, modelMat } from '../voxel/blocks.jsx'
import { AtStop, GroundDetails, VoxelLand, VoxelRoad, VoxelSign, VoxelWater, bushGeo, flowerGeo, oakGeo, pineGeo, rockGeo, turf } from '../voxel/world.jsx'

const PALETTE = { grass: ['#8fae55', '#a09a5a', '#7fa053', '#8aab58', '#96a85a'], sand: '#cdb98c', rock: '#908f89', bed: '#a39776', dirt: '#8a6242', stone: '#7f7b74' }
const CLIFF = ['#8f7a64', '#86827b', '#97836a', '#7c7871']
/** 0 to 1 inside the pit beyond each dead end. */
function pit(x, z) {
  let k = 0
  for (let i = 0; i < PANELS; i++) {
    const r = Math.hypot((x - panelX(i) - 22.7) / 4.4, (z + 12 + STUB + 3.3) / 3.4)
    k = Math.max(k, 1 - r)
  }
  return k
}
const land = createLand({
  hill: 8,
  back: 8,
  bias: 0.12,
  keepLow: (x, z) => nearDetour(x, z) < 5,
  shape(x, z, o) {
    const k = pit(x, z)
    if (k > 0 && o.kind !== 3) {
      o.top = deck(x) - 1 - Math.floor(k * 3.4)
      o.kind = 4
    } else if (nearDetour(x, z) < 3 && o.kind !== 3) {
      o.top = deck(x)
      o.kind = 0
    } else if (o.lift >= 3 && o.kind === 0) o.kind = 2
  },
})
const tops = (x, z, kind, rand) => {
  if (kind === 2) return rand() < 0.42 ? '#8fa457' : CLIFF[(rand() * 4) | 0] // mossy ledges
  if (kind === 4) return rand() < 0.5 ? '#8a6242' : '#7a5638'
  return null
}

const H = ROAD_HALF
const TAR = ['#4b505a', '#454a54', '#525761', '#40454f']
function Highway() {
  const paint = (lat, d, rand) => {
    const a = Math.abs(lat)
    const k = highway.findIndex(([p, q]) => d >= p && d <= q)
    const end = highway[k]?.[1] ?? 0
    const dead = k >= 0 && k < detours.length
    if (a > H) {
      if (a < H + 0.3) return { c: '#9c8a66', h: -0.02 }
      if (dead && d > (lat > 0 ? detours[k].from - 0.8 : end - 3.4)) return null
      if (a < H + 0.75) {
        const post = Math.floor(d / 0.5) % 5 === 0
        return lat < 0 ? { c: post ? '#6b4a30' : '#946a42', h: post ? 0.85 : 0.58 } : { c: post ? '#7d8188' : '#b9bdc4', h: post ? 0.62 : 0.5 }
      }
      return null
    }
    if (dead && end - d < 1.6 && rand() < 0.75 - (end - d) * 0.4) return rand() < 0.4 ? null : { c: '#6b4d38', h: -0.12 - rand() * 0.15 } // crumbling edge
    if (a > H - 0.55 && a < H - 0.1) return { c: '#dcd9ce', h: 0.01 }
    if (a < 0.26 && d % 4.5 < 2.4) return { c: '#e2ded2', h: 0.01 }
    return { c: TAR[(rand() * 4) | 0] }
  }
  return <VoxelRoad runs={highway} reach={[H + 0.8, H + 0.8]} paint={paint} />
}

const GRAVEL = ['#a08a6c', '#b39c7c', '#8f7b60', '#9d968c', '#877f75']
function Bypass() {
  return detours.map((dt, i) => {
    const G = GRAVEL_HALF
    const paint = (lat, s, rand) => {
      const a = Math.abs(lat)
      if (a > G) {
        if (s < dt.s0 + 3.4 || s > dt.s1 - 1) return null
        return a > G + 0.25 && Math.floor(s / 0.5) % 5 === 0 ? { c: '#f0e6d2', h: 0.55 } : a < G + 0.5 ? { c: '#7f6a4c', h: 0.03 } : null
      }
      return { c: Math.abs(a - 0.55) < 0.22 ? '#7f6a50' : GRAVEL[(rand() * 5) | 0], h: rand() < 0.08 ? 0.1 : 0.02 }
    }
    return <VoxelRoad key={i} runs={[[dt.s0 + 0.9, dt.s1 + 1]]} frame={(s, f) => frameOnDetour(dt, s, f)} reach={[G + 0.55, G + 0.55]} paint={paint} lift={0.02} seed={60 + i} sink={0.6} />
  })
}

function Wilds() {
  const d = useMemo(() => {
    const o = { oak: [], pine: [], bush: [], rock: [], flower: [], fc: [], turf: [], tc: [] }
    const q = (r) => ((r() * 4) | 0) * (Math.PI / 2)
    scatterOn(land, 808, 15000, ({ x, z, y, kind, near, scr, rand, pick }) => {
      if (kind === 3 || kind === 4) return
      const nd = nearDetour(x, z)
      if (nd < 2.8) return
      const r = rand()
      if (r < [0.06, 0.045, 0.1, 0.07][scr]) {
        if (near < 5.4 || nd < 4.5 || kind !== 0 || inTitle(x, z) || !land.flatAt(x, z) || hidesRoad(x, z, 4.8) || nearDetour(x, z - 3) < 3) return
        o[rand() < [0.5, 0.25, 0.15, 0.6][scr] ? 'oak' : 'pine'].push(T(x, y, z, 0, q(rand), 0, 1, 0.9 + ((rand() * 3) | 0) * 0.1, 1))
      } else if (r < 0.15) o.rock.push(T(x, y - 0.05, z, 0, q(rand), 0, 1, 1, 1))
      else if (r < 0.24) o.bush.push(T(x, y, z, 0, q(rand), 0))
      else if (r < 0.28 && kind === 0) {
        o.flower.push(T(x, y, z))
        o.fc.push(pick(['#f4f1e4', '#e9c95a', '#b9a5d9']))
      } else if (r < 0.5 && kind === 0) {
        o.turf.push(T(x, y, z, 0, q(rand), 0))
        o.tc.push(pick(['#7f9a45', '#a0b45a', '#8fa850']))
      }
    })
    return o
  }, [])
  const g = useMemo(() => ({ oak: oakGeo(), pine: pineGeo(), bush: bushGeo(['#6b8a3f', '#7f9a4a', '#5c7a38']), rock: rockGeo(), flower: flowerGeo() }), [])
  return (
    <>
      <Inst geo={g.oak} matrices={d.oak} mat={modelMat(0.5)} />
      <Inst geo={g.pine} matrices={d.pine} mat={modelMat(0.5)} />
      <Inst geo={g.bush} matrices={d.bush} mat={modelMat(0.25)} />
      <Inst geo={g.rock} matrices={d.rock} mat={modelMat(0.25)} />
      <Inst geo={g.flower} matrices={d.flower} colors={d.fc} mat={modelMat(0.25)} shadow={false} />
      <Inst geo={turf} matrices={d.turf} colors={d.tc} mat={modelMat(0.25)} shadow={false} />
    </>
  )
}

const OR = '#ea6a1e'
const WH = '#f6f1e6'
const barricade = (() => {
  const b = []
  for (const x of [-1, 1]) for (let y = 0.25; y < 1.6; y += 0.5) b.push([x, y, 0, 0.25, 0.5, 0.25, '#8d8a84'])
  for (const x of [-1, 1]) b.push([x, 0.1, 0, 0.25, 0.2, 1, '#8d8a84'])
  ;[0.5, 1, 1.5].forEach((y, r) => {
    for (let k = 0; k < 5; k++) b.push([-1 + k * 0.5, y, -0.15, 0.5, 0.36, 0.25, (k + r) % 2 ? WH : OR])
  })
  return b
})()
function Beacon({ p, phase }) {
  const bulb = useRef()
  const halo = useRef()
  useFrame(({ clock }) => {
    const on = Math.max(0, Math.sin(clock.elapsedTime * 5.2 + phase)) ** 0.6
    bulb.current.color.setRGB(0.6 + on * 0.4, 0.28 + on * 0.42, 0.03)
    halo.current.opacity = on * 0.34
  })
  return (
    <group position={p}>
      <Box p={[0, -0.2, 0]} s={[0.36, 0.14, 0.36]} c="#4a4754" />
      <mesh><boxGeometry args={[0.3, 0.3, 0.3]} /><meshBasicMaterial ref={bulb} /></mesh>
      <mesh><boxGeometry args={[0.62, 0.62, 0.62]} /><meshBasicMaterial ref={halo} color="#ffc04a" transparent depthWrite={false} /></mesh>
      <GlowSprite size={4.2} c="#ff9a1a" max={1} flash={(t) => Math.max(0, Math.sin(t * 5.2 + phase)) ** 0.6} />
    </group>
  )
}
const Barricade = ({ p, phase }) => (
  <group position={p}>
    <Build boxes={barricade} size={0.25} />
    <Beacon p={[-1, 1.98, 0]} phase={phase} />
    <Beacon p={[1, 1.98, 0]} phase={phase + 2.6} />
  </group>
)
const cone = [[0, 0.06, 0, 0.62, 0.12, 0.62, '#b9511a'], [0, 0.25, 0, 0.42, 0.26, 0.42, OR], [0, 0.47, 0, 0.32, 0.18, 0.32, WH], [0, 0.65, 0, 0.24, 0.18, 0.24, OR], [0, 0.82, 0, 0.14, 0.16, 0.14, OR]]
const pipe = [[0, 0.125, 0, 1, 0.25, 2.5, '#b5b1a8'], [0, 0.875, 0, 1, 0.25, 2.5, '#c2beb5'], [-0.375, 0.5, 0, 0.25, 0.5, 2.5, '#aba79e'], [0.375, 0.5, 0, 0.25, 0.5, 2.5, '#aba79e'], [0, 0.5, 0.9, 0.5, 0.5, 0.1, '#3a3630']]
const jersey = [[0, 0.25, 0, 0.75, 0.5, 2, '#a8a59c'], [0, 0.7, 0, 0.5, 0.5, 2, '#bdbab0'], [0, 0.72, 0, 0.54, 0.16, 2.02, OR]]
const warn = (() => {
  const b = [[0, 0.5, 0, 0.2, 1, 0.2, '#8d8a84']]
  const rows = [1, 2, 3, 2, 1]
  rows.forEach((n, r) => { for (let k = 0; k < n; k++) b.push([(k - (n - 1) / 2) * 0.26, 1.2 + r * 0.26, 0, 0.26, 0.26, 0.16, k === (n - 1) / 2 && r !== 1 ? '#2a241c' : '#f2bd1f']) })
  return b
})()

/** Dead end. Local +x is left of travel, +z straight ahead. */
function RoadClosed({ stop, i }) {
  const bits = useMemo(() => {
    const r = rng(900 + i)
    const b = []
    for (let k = 0; k < 9; k++) {
      const x = -2 + (k % 9) * 0.5
      const len = 0.5 + ((r() * 3) | 0) * 0.5
      b.push([x, -0.25, STUB + len / 2 - 0.5, 0.5, 0.4, len, k % 2 ? '#8f8d86' : '#78766f'])
      b.push([x, -0.25, STUB + len + 0.1, 0.12, 0.12, 0.8, '#8a4b2c'])
    }
    for (const x of [-1.5, 1.5]) b.push([x, -0.75, STUB + 0.75, 0.5, 0.5, 3, '#a8a59c'])
    for (let k = 0; k < 34; k++) {
      const z = STUB - 0.5 + r() * 6
      const deep = THREE.MathUtils.smoothstep(z, STUB + 0.4, STUB + 2.4)
      const q = 0.25 * (1 + ((r() * 3) | 0))
      b.push([Math.round((r() - 0.5) * (9 + deep * 5)) / 2, q / 2 - Math.round(deep * 7) / 2, Math.round(z * 2) / 2, q, q, q, ['#8b8a84', '#9d9a93', '#7d6a52', '#8a6444'][(r() * 4) | 0]])
    }
    return b
  }, [])
  return (
    <>
      <AtStop i={i}>
        <Build boxes={bits} size={0.25} />
        <Barricade p={[1.25, 0, 5]} phase={0} />
        <Barricade p={[-1.5, 0, 5]} phase={2.2} />
        {[[2.25, 1.25], [2, 2.5], [1.25, 3.5], [-3.25, 4.75], [-4.5, 5], [2.75, 4.25]].map(([x, z]) => <Build key={`${x}${z}`} boxes={cone} size={0.25} position={[x, 0, z]} />)}
        {[-2, 2].map((x) => <Build key={x} boxes={warn} size={0.26} position={[x, 0, STUB - 1]} />)}
      </AtStop>
      <AtStop i={i} left={5.5}>
        {Array.from({ length: 7 }, (_, a) => Array.from({ length: 7 }, (_, b) => Math.hypot(a - 3, b - 3) < 3.7 && <Box key={a * 9 + b} p={[a - 3, -0.04, b - 2]} s={[1, 0.16, 1]} c={(a + b) % 3 ? '#93795a' : '#866c4f'} />))}
        {[[0, 0], [1.05, 0], [2.1, 0], [0.52, 1], [1.57, 1], [1.05, 2]].map(([x, y]) => <Build key={`${x}${y}`} boxes={pipe} size={0.25} position={[x, y, 1]} />)}
        {[0.5, 2.75].map((z) => <Build key={z} boxes={jersey} size={0.25} position={[-1.5, 0, z]} />)}
        <Build boxes={jersey} size={0.25} position={[1.25, 0, -2]} rotation-y={Math.PI / 2} />
        <Build boxes={cone} size={0.25} position={[-1.25, 0, -1.5]} />
      </AtStop>
      <VoxelSign stop={stop} i={i} left={8.5} ahead={6.5} look={{ bg: '#f2bd1f', fg: '#2a241c', rim: '#2a241c', sub: 'ROAD CLOSED — DETOUR' }} rim="#8d8a84" post="#6f6c66" />
    </>
  )
}

function Rocks() {
  const d = useMemo(() => {
    const o = { spire: [[], [], []], boulder: [], log: [], shrub: [] }
    const taken = []
    const q = (r) => ((r() * 4) | 0) * (Math.PI / 2)
    scatterOn(land, 919, 14000, ({ x, z, y, kind, near, rand }) => {
      if (kind === 3 || kind === 4 || nearDetour(x, z) < 3.2 || inTitle(x, z)) return
      const r = rand()
      if (r < 0.012 && near > 7 && land.flatAt(x, z)) {
        if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < 4.5) || hidesRoad(x, z - 1, 5.5) || nearDetour(x, z - 3) < 4) return
        taken.push([x, z])
        o.spire[(rand() * 3) | 0].push(T(x, y, z, 0, q(rand), 0, 0.9 + rand() * 0.3, 0.8 + rand() * 0.5, 0.9 + rand() * 0.3))
      } else if (r < 0.025 && near > 5) o.boulder.push(T(x, y, z, 0, rand() * 6, 0, 0.8 + rand() * 0.6, 0.8 + rand() * 0.5, 0.8 + rand() * 0.6))
      else if (r < 0.032 && near > 5.5 && kind === 0) o.log.push(T(x, y, z, 0, rand() * 6, 0))
      else if (r < 0.09) o.shrub.push(T(x, y, z, 0, rand() * 6, 0, 1 + rand(), 1 + rand(), 1 + rand()))
    })
    return o
  }, [])
  const g = useMemo(() => ({ spires: [spireGeo(3), spireGeo(7), spireGeo(12)], boulder: boulderGeo(), log: logGeo(), shrub: shrubGeo() }), [])
  return (
    <>
      {g.spires.map((geo, i) => <Inst key={i} geo={geo} matrices={d.spire[i]} mat={modelMat(0.25)} />)}
      <Inst geo={g.boulder} matrices={d.boulder} mat={modelMat(0.125)} />
      <Inst geo={g.log} matrices={d.log} mat={modelMat(0.125)} />
      <Inst geo={g.shrub} matrices={d.shrub} mat={modelMat(0.05)} shadow={false} />
    </>
  )
}

export default function CanyonWorld() {
  return (
    <>
      <VoxelLand land={land} palette={PALETTE} tops={tops} />
      <VoxelWater land={land} shallow="#58c8cf" mid="#349fc4" deep="#26719f" />
      <Highway />
      <Bypass />
      <Wilds />
      <Rocks />
      <GroundDetails land={land} seed={22} greens={['#7f9a45', '#a0b45a', '#6b8a3f']} stones={['#8f8d86', '#a39f96', '#7d6a52']} />
      <SoftClouds sky />
      {stops.map((s, i) => <RoadClosed key={s.id} stop={s} i={i} />)}
      {stops.map((s, i) => <RoadworkExtras key={s.id} i={i} />)}
    </>
  )
}
