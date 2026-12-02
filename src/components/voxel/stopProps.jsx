import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ROOF } from '../../lib/parking.js'
import { ride } from '../../lib/ride.js'
import { getWorld } from '../../lib/world.js'
import { stops } from '../../portfolioData.js'
import { Box, Build, Lantern } from './blocks.jsx'
import { AtStop } from './world.jsx'
import { Color } from 'three'
/* Lamp colours parsed once, not every frame. */
const C_RED_ON = new Color('#ff2b2b'), C_RED_OFF = new Color('#4a1a1a'), C_GRN_ON = new Color('#39ff6a'), C_GRN_OFF = new Color('#1a3a1a')
const C_BEACON_ON = new Color('#ff3b30'), C_BEACON_OFF = new Color('#5a1a1a')
import { HUT_AT, PadCrew } from './padCrew.jsx'
import { RiderFlag } from './riderFlag.jsx'

/* Extra detail around each stop. AtStop: local +x is left of travel, +z straight ahead. */

const W = (x, y, z, w, h, d, c) => [x, y, z, w, h, d, c]
const bench = [W(0, 0.45, 0, 1.6, 0.1, 0.45, '#b5834f'), W(0, 0.75, -0.2, 1.6, 0.25, 0.08, '#a37343'), ...[-0.7, 0.7].flatMap((x) => [W(x, 0.22, 0.12, 0.1, 0.44, 0.1, '#6b4626'), W(x, 0.22, -0.12, 0.1, 0.44, 0.1, '#6b4626')])]
const menu = [W(0, 0.7, 0, 0.9, 1.1, 0.08, '#2f3a33'), W(0, 0.7, 0.05, 0.98, 1.18, 0.04, '#8a5d34'), ...[0.95, 0.8, 0.65, 0.5].map((y, k) => W(-0.1 + (k % 2) * 0.08, y, -0.06, 0.55 - (k % 2) * 0.15, 0.05, 0.02, k ? '#e8e2d2' : '#5fd0f5')), W(0.3, 0.95, -0.06, 0.12, 0.08, 0.02, '#ffd84f'), W(-0.3, 0.2, 0.25, 0.08, 0.4, 0.08, '#6b4626'), W(0.3, 0.2, 0.25, 0.08, 0.4, 0.08, '#6b4626')]
const pot = (c) => [W(0, 0.18, 0, 0.36, 0.36, 0.36, '#b5613f'), W(0, 0.38, 0, 0.4, 0.06, 0.4, '#a0532f'), W(0, 0.5, 0, 0.3, 0.2, 0.3, '#5fa33f'), W(0.08, 0.64, 0.05, 0.12, 0.1, 0.12, c), W(-0.08, 0.6, -0.06, 0.1, 0.08, 0.1, c)]
const cooler = [W(0, 0.25, 0, 0.8, 0.5, 0.5, '#2f78d0'), W(0, 0.53, 0, 0.84, 0.08, 0.54, '#f7f4ee'), W(0, 0.6, 0, 0.3, 0.05, 0.08, '#2a2d35')]
const bin = [W(0, 0.3, 0, 0.4, 0.6, 0.4, '#4f9138'), W(0, 0.62, 0, 0.44, 0.06, 0.44, '#3f7a2c'), W(0, 0.35, 0.21, 0.18, 0.18, 0.02, '#f7f4ee')]
const bottlePyramid = (() => {
  const b = []
  for (let r = 0; r < 3; r++) for (let k = 0; k <= 2 - r; k++) b.push(W((k - (2 - r) / 2) * 0.22, 0.12 + r * 0.24, 0, 0.18, 0.22, 0.18, r % 2 ? '#6fd8ff' : '#4fc3f5'), W((k - (2 - r) / 2) * 0.22, 0.25 + r * 0.24, 0, 0.08, 0.04, 0.08, '#ffffff'))
  return [W(0, 0.0, 0, 0.8, 0.02, 0.3, '#a9743f'), ...b]
})()

export function StallExtras({ i }) {
  return (
    <>
      <AtStop i={i} left={6.3} ahead={4}><Build boxes={menu} size={0.1} /></AtStop>
      <AtStop i={i} left={12.6} ahead={-2.5}><Build boxes={bench} size={0.1} /></AtStop>
      <AtStop i={i} left={7.2} ahead={-3.2}><Build boxes={pot('#ff7fa6')} size={0.1} /></AtStop>
      <AtStop i={i} left={11.6} ahead={4.2}><Build boxes={pot('#ffd84f')} size={0.1} /></AtStop>
      <AtStop i={i} left={7.8} ahead={-4.3}><Build boxes={cooler} size={0.1} /></AtStop>
      <AtStop i={i} left={6.8} ahead={-4.4}><Build boxes={bin} size={0.1} /></AtStop>
      <AtStop i={i} left={8.5} ahead={-2.2} y={1.45}><Build boxes={bottlePyramid} size={0.05} /></AtStop>
    </>
  )
}

/* ---------- roadwork ---------- */

const Y = '#f2bd1f'
const digger = (() => {
  const b = []
  // tracks
  for (const x of [-0.75, 0.75]) {
    b.push(W(x, 0.25, 0, 0.45, 0.5, 2.2, '#2a2730'))
    for (let z = -1; z <= 1.01; z += 0.25) b.push(W(x, 0.03, z, 0.47, 0.06, 0.12, '#3c3842'))
  }
  b.push(W(0, 0.6, 0, 1.8, 0.2, 1.8, '#3a3640'))
  b.push(W(0, 1.05, -0.15, 1.7, 0.7, 1.4, Y), W(0.45, 1.65, 0.2, 0.75, 0.7, 0.75, Y), W(0.45, 1.7, 0.58, 0.65, 0.5, 0.02, '#9fd6e8'), W(0.83, 1.7, 0.2, 0.02, 0.5, 0.6, '#9fd6e8'))
  b.push(W(0.45, 2.04, 0.2, 0.85, 0.08, 0.85, '#2a2730'), W(-0.4, 1.5, -0.6, 0.12, 0.5, 0.12, '#2a2730'))
  b.push(W(0, 0.9, -0.95, 1.6, 0.4, 0.3, '#2a2730')) // counterweight
  // boom and arm
  for (let k = 0; k < 6; k++) b.push(W(-0.25, 1.4 + k * 0.22, 0.9 + k * 0.22, 0.3, 0.3, 0.3, Y))
  for (let k = 0; k < 5; k++) b.push(W(-0.25, 2.5 - k * 0.3, 2.3 + k * 0.08, 0.26, 0.3, 0.26, Y))
  b.push(W(-0.25, 0.9, 2.65, 0.7, 0.35, 0.45, '#5a5660'), W(-0.25, 0.7, 2.85, 0.7, 0.1, 0.1, '#7a7680'))
  b.push(W(0.45, 1.5, -0.86, 0.5, 0.1, 0.02, '#2a2730'))
  return b
})()
const toilet = [W(0, 0.05, 0, 1.1, 0.1, 1.1, '#5f6670'), W(0, 1.15, 0, 1, 2.1, 1, '#3f8ed8'), W(0, 2.25, 0, 1.1, 0.12, 1.1, '#f7f4ee'), W(0, 1.1, 0.51, 0.7, 1.8, 0.02, '#2f78c0'), W(0.25, 1.15, 0.53, 0.06, 0.25, 0.04, '#f7f4ee'), W(0, 1.75, 0.53, 0.3, 0.1, 0.02, '#1f2c3f')]
const light = [W(0, 0.1, 0, 0.6, 0.2, 0.6, '#3a3640'), W(0, 1.2, 0, 0.12, 2.2, 0.12, '#8d8a84'), W(0, 2.6, 0.02, 0.4, 1.0, 0.3, '#2a2730'), W(0, 2.6, 0.18, 0.46, 1.06, 0.02, Y)]
const sandbags = (() => {
  const b = []
  for (let r = 0; r < 2; r++) for (let k = 0; k < 7 - r; k++) b.push(W(-1.5 + k * 0.5 + r * 0.25, 0.15 + r * 0.28, 0, 0.48, 0.28, 0.4, (k + r) % 2 ? '#c9b07a' : '#bba46e'))
  return b
})()
const barrow = [W(0, 0.45, 0, 0.6, 0.35, 0.8, '#d8392f'), W(0, 0.6, 0, 0.5, 0.06, 0.7, '#8a6a4a'), W(0, 0.15, 0.4, 0.1, 0.3, 0.3, '#2a2730'), W(-0.2, 0.35, -0.6, 0.06, 0.06, 0.7, '#8d8a84'), W(0.2, 0.35, -0.6, 0.06, 0.06, 0.7, '#8d8a84'), W(0, 0.18, -0.25, 0.5, 0.06, 0.06, '#8d8a84')]

function TrafficLight({ i }) {
  const lamp = useRef()
  useFrame(({ clock }) => {
    const red = Math.sin(clock.elapsedTime * 1.2) > -0.6
    lamp.current.children[0].material.color.copy(red ? C_RED_ON : C_RED_OFF)
    lamp.current.children[1].material.color.copy(red ? C_GRN_OFF : C_GRN_ON)
  })
  return (
    <AtStop i={i} left={-3.5} ahead={3.2}>
      <Build boxes={light} size={0.1} />
      <group ref={lamp} position={[0, 2.6, 0.2]}>
        <mesh position-y={0.25}><boxGeometry args={[0.22, 0.22, 0.04]} /><meshBasicMaterial /></mesh>
        <mesh position-y={-0.25}><boxGeometry args={[0.22, 0.22, 0.04]} /><meshBasicMaterial /></mesh>
      </group>
    </AtStop>
  )
}

export function RoadworkExtras({ i }) {
  return (
    <>
      <AtStop i={i} left={10.5} ahead={1.5}><group rotation-y={0.5}><Build boxes={digger} size={0.1} /></group></AtStop>
      <AtStop i={i} left={12.8} ahead={-2.2}><Build boxes={toilet} size={0.1} /></AtStop>
      <TrafficLight i={i} />
      <AtStop i={i} left={0} ahead={6.9}><Build boxes={sandbags} size={0.1} /></AtStop>
      <AtStop i={i} left={7.5} ahead={-1.8}><group rotation-y={-0.6}><Build boxes={barrow} size={0.1} /></group></AtStop>
    </>
  )
}

/* ---------- pit stop ---------- */

const pump = [W(0, 0.1, 0, 0.9, 0.2, 0.7, '#8d8a84'), W(0, 0.95, 0, 0.7, 1.5, 0.5, '#d8392f'), W(0, 1.75, 0, 0.8, 0.12, 0.6, '#f4efe6'), W(0, 1.3, 0.26, 0.45, 0.3, 0.02, '#20242c'), W(0, 1.32, 0.27, 0.35, 0.12, 0.01, '#39ff9a'), W(0.38, 1.0, 0.05, 0.08, 0.3, 0.12, '#2a2730'), W(0.45, 0.65, 0.3, 0.06, 0.06, 0.6, '#2a2730'), W(0.45, 0.4, 0.6, 0.06, 0.5, 0.06, '#2a2730')]
const crew = (suit) => [
  W(-0.1, 0.32, 0, 0.14, 0.64, 0.16, '#2a2730'), W(0.1, 0.32, 0, 0.14, 0.64, 0.16, '#2a2730'),
  W(0, 0.85, 0, 0.42, 0.5, 0.26, suit), W(0, 0.92, 0.135, 0.18, 0.08, 0.02, '#f4efe6'),
  W(-0.27, 0.8, 0.05, 0.12, 0.42, 0.14, suit), W(0.27, 0.8, 0.05, 0.12, 0.42, 0.14, suit),
  W(0, 1.25, 0, 0.3, 0.3, 0.3, '#f4efe6'), W(0, 1.25, 0.15, 0.24, 0.1, 0.02, '#2a2730'), W(0, 1.39, 0, 0.32, 0.06, 0.32, suit),
]
const flag = (() => {
  const b = [W(0, 1.4, 0, 0.08, 2.8, 0.08, '#8d8a84')]
  for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) b.push(W(0.12 + x * 0.14, 2.55 - y * 0.14, 0, 0.14, 0.14, 0.03, (x + y) % 2 ? '#f4efe6' : '#20242c'))
  return b
})()
const board = [W(-0.5, 0.9, 0, 0.1, 1.8, 0.1, '#4a4754'), W(0.5, 0.9, 0, 0.1, 1.8, 0.1, '#4a4754'), W(0, 1.8, 0, 1.3, 0.6, 0.1, '#20242c'), ...[1.92, 1.8, 1.68].map((y, k) => W(-0.15, y, 0.06, 0.7 - k * 0.15, 0.06, 0.01, ['#ffd84f', '#39ff9a', '#f4efe6'][k])), W(0.45, 1.8, 0.06, 0.18, 0.3, 0.01, '#d8392f')]
const extinguisher = [W(0, 0.3, 0, 0.2, 0.6, 0.2, '#d8392f'), W(0, 0.65, 0, 0.12, 0.1, 0.12, '#2a2730'), W(0.12, 0.6, 0, 0.12, 0.04, 0.04, '#2a2730')]

/** Pit garage the crew wait in. Front faces the pit box; the roller door follows ride.pit. */
const GX = 11.2 // front face, measured left of the road
const garage = (() => {
  const b = []
  const H = 2.7
  const wall = (x, z, w, d, h, y0 = 0, c = '#d9d2c4') => b.push(W(x, y0 + h / 2, z, w, h, d, c))
  b.push(W(GX + 2.25, 0.03, 0, 4.5, 0.06, 6.4, '#5d5a62')) // concrete floor
  wall(GX + 4.4, 0, 0.3, 6.4, H) // back
  for (const s of [-1, 1]) {
    wall(GX + 2.25, s * 3.05, 4.5, 0.3, H) // sides
    wall(GX + 0.15, s * 2.55, 0.3, 0.7, H, 0, '#cfc7b8') // front piers
    for (let y = 0.4; y < H; y += 0.7) b.push(W(GX + 2.25, y, s * 3.21, 4.0, 0.05, 0.02, '#bfb6a6')) // panel lines
  }
  wall(GX + 0.15, 0, 0.3, 4.4, 0.5, H - 0.5, '#cfc7b8') // lintel
  b.push(W(GX + 2.25, H + 0.1, 0, 4.9, 0.2, 6.7, '#3f4450')) // roof
  for (let z = -3; z <= 3.01; z += 0.5) b.push(W(GX + 2.25, H + 0.22, z, 4.9, 0.05, 0.08, '#2f333d'))
  // Red and white team stripe and a sign over the door
  b.push(W(GX - 0.02, H - 0.25, 0, 0.04, 0.22, 4.4, '#d8392f'), W(GX - 0.03, H - 0.25, 0, 0.04, 0.08, 4.4, '#f4efe6'))
  b.push(W(GX - 0.08, H + 0.55, 0, 0.12, 0.6, 2.4, '#20242c'), W(GX - 0.15, H + 0.55, 0, 0.02, 0.4, 2.1, '#d8392f'), W(GX - 0.16, H + 0.55, 0, 0.02, 0.1, 1.6, '#f4efe6'))
  // Inside: workbench, tyre rack, lamp
  b.push(W(GX + 4.0, 0.45, -1.8, 0.6, 0.9, 1.6, '#8a6a4a'), W(GX + 4.0, 0.92, -1.8, 0.7, 0.06, 1.7, '#5a4a40'))
  for (let k = 0; k < 3; k++) b.push(W(GX + 4.0, 0.3 + k * 0.4, 1.8, 0.45, 0.35, 0.8, '#1f1d26'))
  return b
})()

function Garage({ i }) {
  const door = useRef()
  const glow = useRef()
  useFrame(() => {
    const here = Math.abs(ride.t - stops[i].at) < 0.04 && getWorld() === 'car'
    const open = here ? Math.min(1, (ride.pit ?? 0) / 0.3) : 0
    const k = open * open * (3 - 2 * open)
    // Rolls up into the lintel
    door.current.scale.y = Math.max(0.02, 1 - k)
    door.current.position.y = 2.2 - (2.2 * (1 - k)) / 2
    glow.current.material.opacity = 0.45 * k
  })
  return (
    <AtStop i={i}>
      <Build boxes={garage} size={0.25} />
      <mesh ref={glow} position={[GX + 2.2, 0.05, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[4, 5.6]} />
        <meshBasicMaterial color="#ffe6a8" transparent opacity={0} depthWrite={false} />
      </mesh>
      <group ref={door} position={[GX + 0.2, 1.1, 0]}>
        <Box p={[0, 0, 0]} s={[0.1, 2.2, 4.4]} c="#b9bec7" />
        {[-0.8, -0.4, 0, 0.4, 0.8].map((y) => <Box key={y} p={[-0.06, y, 0]} s={[0.02, 0.06, 4.3]} c="#8d929c" />)}
      </group>
    </AtStop>
  )
}

export function PitExtras({ i }) {
  return (
    <>
      <Garage i={i} />
      <AtStop i={i} left={10.2} ahead={3.6}><Build boxes={pump} size={0.1} /></AtStop>
      <AtStop i={i} left={10.6} ahead={-4.2}><Build boxes={flag} size={0.07} /></AtStop>
      <AtStop i={i} left={13.2} ahead={4.6}><Build boxes={board} size={0.1} /></AtStop>
      <AtStop i={i} left={7.4} ahead={3.3}><Build boxes={extinguisher} size={0.05} /></AtStop>
    </>
  )
}

/* ---------- helipad ---------- */

const rail = (() => {
  const b = []
  for (let k = -4.5; k <= 4.51; k += 0.5) {
    const c = Math.round(k * 2) % 2 ? '#f4efe6' : '#d8392f'
    for (const [x, z] of [[k, -4.9], [k, 4.9], [-4.9, k], [4.9, k]]) b.push(W(x, 0.45, z, 0.5, 0.1, 0.5, c))
    if (Math.round(k * 2) % 4 === 0) for (const [x, z] of [[k, -4.9], [k, 4.9], [-4.9, k], [4.9, k]]) b.push(W(x, 0.22, z, 0.08, 0.45, 0.08, '#8d8a84'))
  }
  return b
})()

export function PadExtras({ i }) {
  const beacon = useRef()
  useFrame(({ clock }) => beacon.current.material.color.copy(Math.sin(clock.elapsedTime * 4 + i) > 0 ? C_BEACON_ON : C_BEACON_OFF))
  return (
    <AtStop i={i} y={ROOF}>
      <Build boxes={rail} size={0.1} />
      <PadCrew i={i} />
      {i === stops.length - 1 && <RiderFlag position={[3.9, 0, -3.9]} facing={Math.PI} />}
      <mesh ref={beacon} position={[HUT_AT.x - 0.6, 3.92, HUT_AT.z + 0.9]}><boxGeometry args={[0.2, 0.2, 0.2]} /><meshBasicMaterial /></mesh>
      {(i === stops.length - 1 ? [[-4.3, 4.3], [-4.3, -4.3]] : [[-4.3, 4.3], [4.3, -4.3], [-4.3, -4.3]]).map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <Box p={[0, 0.4, 0]} s={[0.12, 0.8, 0.12]} c="#8d8a84" />
          <Lantern p={[0, 0.9, 0]} s={0.24} />
        </group>
      ))}
    </AtStop>
  )
}
