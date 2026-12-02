import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ride } from '../../lib/ride.js'
import { getWorld } from '../../lib/world.js'
import { stops } from '../../portfolioData.js'
import { Box, Build, glowMat } from './blocks.jsx'
import { Vox } from '../vehicles/parts.jsx'
import { VISIT } from '../vehicles/Cyclist.jsx'

/* People and moving bits at the water stall. Drawn in the stall's own frame:
 * the counter faces -x (toward the trail), +z is the way the ride goes.
 * The parked bike stands at about (-5.3, -0.5). */

const BIKE = { x: -5.3, z: -0.5 }
// Keeper: waits in front of the counter, meets the rider on the open ground behind the bike (in full view).
const K_IDLE = [-2.4, -1.0]
const K_MEET = [-2.85, -3.95]
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u))
const span = (r, a, b) => ease((r - a) / (b - a))
const pace = (r, a, b) => {
  const u = r <= a ? 0 : r >= b ? 1 : (r - a) / (b - a)
  const e = 0.1
  if (u < e) return (u * u) / (2 * e * (1 - e))
  if (u > 1 - e) return 1 - ((1 - u) * (1 - u)) / (2 * e * (1 - e))
  return (u - e / 2) / (1 - e)
}
const W = (x, y, z, w, h, d, c) => [x, y, z, w, h, d, c]

/* ---------- figures ---------- */

const LEG = 0.72
const legBoxes = (pants, shoe) => [[0, -0.2, 0, 0.17, 0.4, 0.18, pants], [0, -0.52, 0, 0.16, 0.26, 0.17, pants], [0, -0.67, 0.04, 0.17, 0.1, 0.27, shoe]]
const armBoxes = (sleeve, skin) => [[0, -0.12, 0, 0.14, 0.26, 0.15, sleeve], [0, -0.34, 0, 0.12, 0.2, 0.13, skin], [0, -0.46, 0, 0.13, 0.08, 0.14, skin]]
const thumb = (skin) => [[0, -0.48, 0.09, 0.05, 0.12, 0.05, skin]]
const face = (skin, hair) => [
  [0, 0.15, 0, 0.32, 0.3, 0.32, skin], [0, 0.29, -0.02, 0.34, 0.06, 0.32, hair], [0, 0.2, -0.15, 0.34, 0.2, 0.04, hair],
  ...[-1, 1].map((s) => [s * 0.08, 0.17, 0.161, 0.05, 0.05, 0.01, '#2b2433']),
  [0, 0.07, 0.161, 0.12, 0.03, 0.01, '#9a5a3a'], ...[-1, 1].map((s) => [s * 0.12, 0.1, 0.161, 0.05, 0.04, 0.01, '#e0786a']),
]

const KEEP = { shirt: '#3f9a5a', apron: '#f4efe6', pants: '#6b4a32', skin: '#c08457', hair: '#3b2a20', hat: '#e8c66a', band: '#d8392f' }
const keeper = {
  leg: legBoxes(KEEP.pants, '#3b2a20'),
  body: [
    [0, 0.12, 0, 0.36, 0.24, 0.24, KEEP.pants], [0, 0.4, 0, 0.44, 0.36, 0.28, KEEP.shirt], [0, 0.64, 0, 0.5, 0.16, 0.3, KEEP.shirt],
    [0, 0.3, 0.145, 0.38, 0.56, 0.02, KEEP.apron], [0, 0.42, 0.16, 0.16, 0.1, 0.01, '#5fb8f0'], [0, 0.56, 0.15, 0.2, 0.04, 0.01, KEEP.apron],
    ...[-1, 1].map((s) => [s * 0.15, 0.62, 0.0, 0.04, 0.04, 0.3, KEEP.apron]),
  ],
  head: [...face(KEEP.skin, KEEP.hair), [0, 0.33, 0, 0.62, 0.04, 0.62, KEEP.hat], [0, 0.4, 0, 0.36, 0.12, 0.36, KEEP.hat], [0, 0.37, 0, 0.37, 0.04, 0.37, KEEP.band], [0, 0.08, 0.17, 0.2, 0.04, 0.02, '#3b2a20']],
  arm: armBoxes(KEEP.shirt, KEEP.skin),
}
const KID = { shirt: '#d8392f', denim: '#3f6fb0', skin: '#a8714a', hair: '#24201c', cap: '#f2bd1f' }
const kid = {
  leg: legBoxes(KID.denim, '#f4efe6'),
  body: [
    [0, 0.12, 0, 0.36, 0.24, 0.24, KID.denim], [0, 0.4, 0, 0.44, 0.36, 0.28, KID.shirt], [0, 0.64, 0, 0.5, 0.16, 0.3, KID.shirt],
    [0, 0.34, 0.145, 0.34, 0.44, 0.02, KID.denim], [0, 0.4, 0.16, 0.14, 0.1, 0.01, '#2f5a94'],
    ...[-1, 1].map((s) => [s * 0.13, 0.6, 0.0, 0.06, 0.06, 0.31, KID.denim]), [0.1, 0.62, 0.16, 0.05, 0.05, 0.01, '#f2bd1f'], [-0.1, 0.62, 0.16, 0.05, 0.05, 0.01, '#f2bd1f'],
    [-0.16, 0.2, -0.13, 0.1, 0.14, 0.04, '#9ca0a8'], // spanner in the back pocket
  ],
  head: [...face(KID.skin, KID.hair), [0, 0.33, 0, 0.36, 0.1, 0.36, KID.cap], [0, 0.31, -0.24, 0.3, 0.04, 0.16, KID.cap], [0, 0.39, 0, 0.06, 0.03, 0.06, '#d8392f']],
  arm: armBoxes(KID.shirt, KID.skin),
}
const bottle = [[0, -0.52, 0.12, 0.15, 0.26, 0.15, '#5fd0f5'], [0, -0.35, 0.12, 0.08, 0.08, 0.08, '#ffffff']]
const oilCan = [[0, -0.52, 0.1, 0.18, 0.16, 0.12, '#d8392f'], [0, -0.5, 0.26, 0.04, 0.04, 0.22, '#9ca0a8'], [0, -0.42, 0.1, 0.1, 0.04, 0.04, '#26222e']]
// Floor pump: stands on the ground in front of the kid, the handle rides on the hands.
const pumpBase = [W(0, 0.04, 0, 0.5, 0.08, 0.16, '#26222e'), W(0, 0.45, 0, 0.12, 0.8, 0.12, '#d8392f'), W(0, 0.55, 0.07, 0.1, 0.12, 0.02, '#f4efe6'), W(0.1, 0.12, -0.2, 0.04, 0.04, 0.4, '#26222e')]
const pumpHandle = [W(0, 0, 0, 0.5, 0.07, 0.08, '#26222e'), W(0, -0.25, 0, 0.05, 0.5, 0.05, '#9ca0a8')]

function Figure({ api, look, scale, right, left }) {
  const root = useRef()
  const body = useRef()
  const legs = useRef()
  const armR = useRef()
  const armL = useRef()
  const thumbs = useRef()
  const head = useRef()
  const toolR = useRef()
  api.current = { root, body, legs, armR, armL, thumbs, head, toolR }
  return (
    <group ref={root} scale={scale}>
      <group ref={legs} position-y={LEG}>
        <group position-x={0.11}><Vox boxes={look.leg} /></group>
        <group position-x={-0.11}><Vox boxes={look.leg} /></group>
      </group>
      <group ref={body} position-y={LEG}>
        <Vox boxes={look.body} />
        <group ref={head} position={[0, 0.72, 0.02]}><Vox boxes={look.head} /></group>
        <group ref={armR} position={[-0.32, 0.62, 0.02]}>
          <Vox boxes={look.arm} />
          <group ref={thumbs} visible={false}><Vox boxes={thumb(look.arm[1][6])} /></group>
          <group ref={toolR} visible={false}>{right}</group>
        </group>
        <group ref={armL} position={[0.32, 0.62, 0.02]}>
          <Vox boxes={look.arm} />
          {left}
        </group>
      </group>
    </group>
  )
}

/* ---------- path for the kid ---------- */

const PATH = [[0.3, 1.0], [0.3, 2.5], [-2.6, 2.5], [BIKE.x + 0.85, BIKE.z + 1.25], [BIKE.x + 0.85, BIKE.z - 0.55]]
const LEN = [0]
for (let k = 1; k < PATH.length; k++) LEN.push(LEN[k - 1] + Math.hypot(PATH[k][0] - PATH[k - 1][0], PATH[k][1] - PATH[k - 1][1]))
function along(s, out) {
  let k = 1
  while (k < LEN.length - 1 && s > LEN[k]) k++
  const a = PATH[k - 1]
  const b = PATH[k]
  const u = THREE.MathUtils.clamp((s - LEN[k - 1]) / (LEN[k] - LEN[k - 1]), 0, 1)
  out.x = a[0] + (b[0] - a[0]) * u
  out.z = a[1] + (b[1] - a[1]) * u
  out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
  return out
}
const SPEED = 1.7 // normal walking pace
const KID_T = { out: 0.5, pump: [4.6, 6.0], oil: [7.2, 7.9], thumbs: [7.95, 8.5] }
function turn(cur, tgt, k, dt) {
  const d = Math.atan2(Math.sin(tgt - cur), Math.cos(tgt - cur))
  return cur + d * (1 - Math.exp(-k * dt))
}

/* ---------- chalkboard ---------- */

function boardTexture() {
  const c = document.createElement('canvas')
  c.width = 48
  c.height = 40
  const x = c.getContext('2d')
  x.fillStyle = '#2f3a33'
  x.fillRect(0, 0, 48, 40)
  x.fillStyle = '#3a473f'
  for (let i = 0; i < 40; i++) x.fillRect((i * 17) % 48, (i * 11) % 40, 1, 1)
  x.imageSmoothingEnabled = false
  x.font = 'bold 9px monospace'
  x.textAlign = 'center'
  x.fillStyle = '#ffd84f'
  x.fillText('FREE', 24, 11)
  x.fillStyle = '#e8f6ff'
  x.fillText('WATER', 24, 21)
  // Little bike
  x.fillStyle = '#ff8a7a'
  const px = (a, b) => x.fillRect(a, b, 1, 1)
  for (const [cx, cy] of [[17, 32], [31, 32]]) for (let a = 0; a < 16; a++) px(Math.round(cx + Math.cos(a / 2.55) * 4), Math.round(cy + Math.sin(a / 2.55) * 4))
  for (let k = 0; k < 8; k++) px(17 + k, 32 - Math.round(k * 0.6)), px(24 + k * 0.9, 27 + Math.round(k * 0.6))
  x.fillRect(23, 26, 4, 1)
  x.fillRect(29, 25, 3, 1)
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
const aFrame = [W(-0.16, 0.6, 0, 0.06, 1.15, 0.9, '#8a5d34'), W(0.16, 0.6, 0, 0.06, 1.15, 0.9, '#8a5d34'), W(0, 1.2, 0, 0.1, 0.08, 0.9, '#6b4626')]

/* ---------- small bits ---------- */

const rackBoxes = (() => {
  const b = []
  for (const z of [-1.6, -0.5, 0.6])
    for (const s of [-1, 1]) b.push(W(0, 0.45, z + s * 0.35, 0.09, 0.9, 0.09, '#8d929c'))
  for (const z of [-1.6, -0.5, 0.6]) b.push(W(0, 0.92, z, 0.09, 0.09, 0.8, '#8d929c'), W(0, 0.02, z, 0.3, 0.04, 0.9, '#6b6f78'))
  return b
})()
const tipJar = [W(0, 0.18, 0, 0.3, 0.36, 0.3, '#cfeef7'), W(0, 0.38, 0, 0.34, 0.05, 0.34, '#a9743f'), W(0.04, 0.06, 0.02, 0.18, 0.08, 0.18, '#f2c84b'), W(-0.05, 0.12, -0.03, 0.12, 0.05, 0.12, '#d9b24a'), W(0, 0.2, 0.16, 0.18, 0.1, 0.01, '#fbf8f0')]
const FLAPS = [-2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5]
const WATER = new THREE.MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0.85 })
const OIL = new THREE.MeshBasicMaterial({ color: '#3a2a12' })

function Butterflies() {
  const g = useRef()
  const fly = useMemo(() => [
    { c: [-2.4, 1.0, -3.7], r: 0.7, s: 1.3, col: '#ff9ad5' },
    { c: [-2.6, 1.3, -3.5], r: 0.9, s: -1.0, col: '#ffd84f' },
    { c: [2.0, 1.1, 3.7], r: 0.8, s: 1.1, col: '#8fd0ff' },
    { c: [-3.3, 1.6, 3.2], r: 0.6, s: -1.4, col: '#ffffff' },
  ], [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    g.current.children.forEach((b, k) => {
      const f = fly[k]
      const a = t * f.s + k
      b.position.set(f.c[0] + Math.cos(a) * f.r, f.c[1] + Math.sin(t * 2.3 + k) * 0.25, f.c[2] + Math.sin(a) * f.r)
      b.rotation.y = -a * Math.sign(f.s)
      const flap = Math.sin(t * 22 + k) * 0.9
      b.children[0].rotation.z = flap
      b.children[1].rotation.z = -flap
    })
  })
  return (
    <group ref={g}>
      {fly.map((f, k) => (
        <group key={k}>
          <group><mesh position-x={0.09} material={glowMat(f.col)}><boxGeometry args={[0.16, 0.02, 0.14]} /></mesh></group>
          <group><mesh position-x={-0.09} material={glowMat(f.col)}><boxGeometry args={[0.16, 0.02, 0.14]} /></mesh></group>
          <mesh material={glowMat('#26222e')}><boxGeometry args={[0.04, 0.04, 0.16]} /></mesh>
        </group>
      ))}
    </group>
  )
}

export function StallCrew({ i }) {
  const keep = useRef()
  const boy = useRef()
  const pump = useRef()
  const handle = useRef()
  const drips = useRef()
  const oil = useRef()
  const flaps = useRef()
  const st = useRef({ dist: 0, p: { x: 0, z: 0, yaw: 0 } })
  const tex = useMemo(boardTexture, [])
  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05)
    const t = clock.elapsedTime
    const off = ride.t - stops[i].at
    const here = getWorld() === 'cycle' && Math.abs(off) < 0.04
    const r = here ? ride.rest ?? -1 : -1
    const on = r >= 0

    // Keeper: waves the rider in, fills a bottle at the jug, hands it over, wipes the counter, thumbs up, waves goodbye.
    const k = keep.current
    if (k?.root.current) {
      const fill = on ? span(r, 0.1, 0.3) * (1 - span(r, 0.55, 0.75)) : 0
      const give = on ? span(r, 2.45, 2.65) * (1 - span(r, 2.85, 3.05)) : 0
      // Carries the bottle out to the open ground in front of the bike and back again.
      const out = on ? pace(r, 0.8, 2.6) * (1 - pace(r, 3.1, 4.95)) : 0
      const going = on && r > 0.8 && r < 2.6
      const coming = on && r > 3.1 && r < 4.95
      const scrub = on ? span(r, 5.0, 5.3) * (1 - span(r, 6.1, 6.4)) : 0
      const cheer = on ? span(r, VISIT.thumbs[0] + 0.1, VISIT.thumbs[0] + 0.35) * (1 - span(r, VISIT.thumbs[1] - 0.1, VISIT.thumbs[1] + 0.1)) : 0
      const wave = here && !on ? 1 : 0
      const waving = Math.sin(t * 7) * 0.45
      k.toolR.current.visible = on && r > 0.2 && r < VISIT.take
      k.thumbs.current.visible = cheer > 0.5
      const step = going || coming ? Math.sin(t * 9) : 0
      k.root.current.position.set(K_IDLE[0] + (K_MEET[0] - K_IDLE[0]) * out, Math.abs(step) * 0.05, K_IDLE[1] + (K_MEET[1] - K_IDLE[1]) * out)
      k.root.current.rotation.y = going ? -2.97 : coming ? 0.17 : -Math.PI / 2 + 2.78 * fill // faces the trail, turns to the jug to fill
      k.legs.current.children.forEach((l, n) => (l.rotation.x = step * 0.6 * (n ? 1 : -1)))
      k.body.current.rotation.x = 0.18 * give + 0.12 * scrub
      k.armR.current.rotation.x = -1.2 * fill - 1.45 * give - 2.7 * wave - 2.6 * cheer - step * 0.4
      k.armR.current.rotation.z = wave * (waving - 0.25) + 0.2 * cheer
      k.armL.current.rotation.x = (-1.0 + Math.sin(t * 6) * 0.15) * scrub + step * 0.5
      k.armL.current.rotation.z = Math.cos(t * 6) * 0.3 * scrub
      k.head.current.rotation.x = 0.2 * scrub
      if (wave) k.root.current.position.y = Math.abs(waving) * 0.03
    }
    // Tap drips, faster while the bottle fills
    const filling = on && r > 0.2 && r < 0.7
    drips.current.children.forEach((m, n) => {
      const life = (t * (filling ? 3.2 : 0.7) + n / drips.current.children.length) % 1
      m.position.y = 1.98 - life * 0.42
      m.visible = filling || n === 0
      m.scale.set(1, filling ? 2.2 : 1, 1)
    })

    // Kid mechanic: out from behind the stall, pumps the front tyre, oils the chain, thumbs up, back.
    const b = boy.current
    if (b?.root.current) {
      const S = st.current
      const target = !on ? 0 : r < KID_T.out ? 0 : r < KID_T.pump[1] ? LEN[3] : r < KID_T.thumbs[1] ? LEN[4] : 0
      const before = S.dist
      S.dist += THREE.MathUtils.clamp(target - S.dist, -SPEED * dt, SPEED * dt)
      const moving = Math.abs(S.dist - before) > 1e-4
      const p = along(S.dist, S.p)
      const g = b.root.current
      g.visible = S.dist > 0.02
      const at3 = Math.abs(S.dist - LEN[3]) < 0.02
      const at4 = Math.abs(S.dist - LEN[4]) < 0.02
      const want = moving ? (S.dist < before ? p.yaw + Math.PI : p.yaw) : at3 || at4 ? -Math.PI / 2 : g.rotation.y
      g.rotation.y = moving ? want : turn(g.rotation.y, want, 8, dt)
      const step = moving ? Math.sin(t * 10) : 0
      g.position.set(p.x, Math.abs(step) * 0.05, p.z)
      b.legs.current.children.forEach((l, n) => (l.rotation.x = step * 0.6 * (n ? 1 : -1)))
      const pumping = on && at3 && r > KID_T.pump[0] && r < KID_T.pump[1]
      const oiling = on && at4 && r > KID_T.oil[0] && r < KID_T.oil[1]
      const cheer = on && r > KID_T.thumbs[0] && r < KID_T.thumbs[1] ? 1 : 0
      const stroke = pumping ? (Math.sin((r - KID_T.pump[0]) * 2 * Math.PI * 2.2 - Math.PI / 2) + 1) / 2 : 0 // 0 top, 1 pushed down
      pump.current.visible = on && at3 && r > KID_T.pump[0] - 0.2 && r < KID_T.pump[1] + 0.2
      handle.current.position.y = 1.05 - 0.45 * stroke
      const crouch = oiling ? 1 : 0.35 * stroke
      b.body.current.position.y = LEG - 0.3 * crouch
      b.legs.current.position.y = LEG - 0.3 * crouch
      b.legs.current.children[0].rotation.x += -1.3 * crouch
      b.legs.current.children[1].rotation.x += 0.5 * crouch
      b.body.current.rotation.x = 0.35 * stroke + 0.45 * (oiling ? 1 : 0)
      const handsDown = pumping ? -1.15 + stroke * 0.55 : 0
      b.armR.current.rotation.x = -step * 0.5 + handsDown + (oiling ? -1.0 + Math.sin(t * 5) * 0.1 : 0) - 2.6 * cheer
      b.armR.current.rotation.z = pumping ? 0.35 : 0.2 * cheer
      b.armL.current.rotation.x = step * 0.5 + handsDown
      b.armL.current.rotation.z = pumping ? -0.35 : 0
      b.toolR.current.visible = oiling || (on && at4 && r < KID_T.oil[1] + 0.1)
      b.thumbs.current.visible = cheer > 0.5
      // The tyre swells a little with each push and settles fuller.
      const fuller = on ? span(r, KID_T.pump[0], KID_T.pump[1]) * 0.03 : 0
      ride.tyre = pumping ? fuller + stroke * 0.035 : THREE.MathUtils.damp(ride.tyre ?? 0, fuller, 6, dt)
      if (!here) ride.tyre = 0
      oil.current.visible = oiling
      oil.current.position.set(p.x - 0.75, 0, p.z)
      oil.current.children.forEach((m, n) => {
        const life = (t * 1.6 + n / 3) % 1
        m.position.set(0, 0.7 - life * 0.6, 0)
      })
    }

    flaps.current.children.forEach((f, n) => (f.rotation.z = Math.sin(t * 3.2 + n * 0.7) * 0.18 + Math.sin(t * 7.1 + n) * 0.05))
  })
  return (
    <>
      {/* Keeper out in front of the counter, by the water jug (the awning would hide them behind it) */}
      <Figure api={keep} look={keeper} scale={1.3} right={<Vox boxes={bottle} />} />
      {/* Jug tap and drips */}
      <mesh position={[-1.3, 2.05, -1.25]} material={glowMat('#9ca0a8')}><boxGeometry args={[0.14, 0.08, 0.1]} /></mesh>
      <group ref={drips} position={[-1.34, 0, -1.25]}>
        {[0, 1, 2].map((n) => <mesh key={n} material={WATER}><boxGeometry args={[0.05, 0.07, 0.05]} /></mesh>)}
      </group>
      <group position={[-1.15, 1.47, 1.75]}><Build boxes={tipJar} size={0.05} /></group>
      {/* Kid mechanic with a floor pump and an oil can */}
      <Figure api={boy} look={kid} scale={1.0} right={<Vox boxes={oilCan} />} />
      <group position={[BIKE.x + 0.15, 0, BIKE.z + 1.25]}>
        <group ref={pump} visible={false}>
          <Build boxes={pumpBase} size={0.05} />
          <group ref={handle} position-y={1.05}><Build boxes={pumpHandle} size={0.05} /></group>
        </group>
      </group>
      <group ref={oil}>
        {[0, 1, 2].map((n) => <mesh key={n} material={OIL}><boxGeometry args={[0.05, 0.07, 0.05]} /></mesh>)}
      </group>
      {/* Bike rack on the trail side of the parked bike */}
      <group position={[BIKE.x - 0.75, 0, BIKE.z]}><Build boxes={rackBoxes} size={0.05} /></group>
      {/* Chalkboard */}
      <group position={[-2.2, 0, 3.9]}>
        <Build boxes={aFrame} size={0.1} />
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.2, 0.65, 0]} rotation-y={(side * Math.PI) / 2}>
            <planeGeometry args={[0.8, 0.66]} />
            <meshBasicMaterial map={tex} />
          </mesh>
        ))}
      </group>
      {/* Awning valance that flutters */}
      <group ref={flaps}>
        {FLAPS.map((z, n) => (
          <group key={z} position={[-1.78, 2.98, z]}>
            <Box p={[0, -0.2, 0]} s={[0.06, 0.4, 0.5]} c={n % 2 ? '#f7f4ee' : '#2f78d0'} />
          </group>
        ))}
      </group>
      <Butterflies />
    </>
  )
}
