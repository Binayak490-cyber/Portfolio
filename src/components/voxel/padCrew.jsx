import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ride } from '../../lib/ride.js'
import { getWorld } from '../../lib/world.js'
import { stops } from '../../portfolioData.js'
import { Box, Build, glowMat } from './blocks.jsx'
import { Vox } from '../vehicles/parts.jsx'

/* Rooftop ground crew for the paper plane. Lives in the helipad's AtStop frame:
 * +x is left of travel (the side the camera sees), +z straight ahead, y = 0 the roof.
 * A marshaller waves the plane in, then three crew come out of the stair hut, smooth
 * the wings and check the nose (about 5 seconds), give a thumbs up and go back in. */

const C = { suit: '#2c3e6e', vest: '#d6ee3a', band: '#f4efe6', dark: '#26222e', helmet: '#f7f4ee', ear: '#ff7a2e', skin: '#c08457' }
const SCALE = 1.3
const LEG = 0.72
const leg = [[0, -0.2, 0, 0.17, 0.4, 0.18, C.suit], [0, -0.52, 0, 0.16, 0.26, 0.17, C.suit], [0, -0.67, 0.04, 0.17, 0.1, 0.27, C.dark], [0, -0.46, 0, 0.175, 0.05, 0.18, C.band]]
const torso = [
  [0, 0.12, 0, 0.36, 0.24, 0.24, C.suit], [0, 0.4, 0, 0.44, 0.36, 0.28, C.vest], [0, 0.64, 0, 0.5, 0.16, 0.3, C.vest],
  [0, 0.34, 0, 0.45, 0.05, 0.29, C.band], [0, 0.48, 0, 0.45, 0.05, 0.29, C.band],
  [0.12, 0.62, 0, 0.06, 0.2, 0.31, C.band], [-0.12, 0.62, 0, 0.06, 0.2, 0.31, C.band],
  [0, 0.24, 0, 0.38, 0.05, 0.26, C.dark], [0.1, 0.24, 0.13, 0.08, 0.05, 0.02, '#d9b24a'],
  [-0.14, 0.55, 0.15, 0.08, 0.1, 0.02, C.suit], // radio
]
const head = [
  [0, 0.15, 0, 0.32, 0.3, 0.32, C.skin], [0, 0.32, 0, 0.38, 0.12, 0.38, C.helmet], [0, 0.27, 0.2, 0.38, 0.04, 0.1, C.helmet],
  [0, 0.39, 0, 0.1, 0.03, 0.4, C.ear],
  ...[-1, 1].map((s) => [s * 0.18, 0.15, 0, 0.07, 0.16, 0.15, C.ear]),
  ...[-1, 1].map((s) => [s * 0.08, 0.17, 0.161, 0.05, 0.05, 0.01, C.dark]),
  [0, 0.06, 0.161, 0.1, 0.03, 0.01, '#9a5a3a'],
]
const arm = [[0, -0.12, 0, 0.14, 0.26, 0.15, C.vest], [0, -0.32, 0, 0.12, 0.18, 0.13, C.suit], [0, -0.22, 0, 0.145, 0.04, 0.155, C.band], [0, -0.45, 0, 0.13, 0.11, 0.14, C.dark]]
const thumb = [[0, -0.47, 0.09, 0.05, 0.12, 0.05, C.dark]]
const cloth = [[0, -0.53, 0.06, 0.2, 0.06, 0.18, '#5fb8f0'], [0.04, -0.57, 0.08, 0.12, 0.04, 0.1, '#4a9ad6']]
const clipboard = [[0, -0.5, 0.12, 0.28, 0.36, 0.03, '#8a5d34'], [0, -0.52, 0.136, 0.23, 0.28, 0.01, '#fbf8f0'], [0, -0.35, 0.14, 0.1, 0.05, 0.03, '#9ca0a8'], ...[-0.44, -0.5, -0.56, -0.62].map((y) => [0, y, 0.142, 0.16, 0.015, 0.005, '#7a8296'])]
const pen = [[0, -0.52, 0.08, 0.03, 0.03, 0.2, '#d8392f']]

function Wand() {
  return (
    <group position={[0, -0.62, 0]}>
      <mesh material={glowMat('#ff8a1f')}><boxGeometry args={[0.08, 0.36, 0.08]} /></mesh>
      <mesh position-y={0.2} material={glowMat('#3a3d47')}><boxGeometry args={[0.1, 0.08, 0.1]} /></mesh>
    </group>
  )
}

function Figure({ api, tool }) {
  const root = useRef()
  const body = useRef()
  const legs = useRef()
  const armR = useRef()
  const armL = useRef()
  const thumbs = useRef()
  const face = useRef()
  api.current = { root, body, legs, armR, armL, thumbs, face }
  return (
    <group ref={root} scale={SCALE} visible={tool === 'wands'}>
      <group ref={legs} position-y={LEG}>
        <group position-x={0.11}><Vox boxes={leg} /></group>
        <group position-x={-0.11}><Vox boxes={leg} /></group>
      </group>
      <group ref={body} position-y={LEG}>
        <Vox boxes={torso} />
        <group ref={face} position={[0, 0.72, 0.02]}><Vox boxes={head} /></group>
        <group ref={armR} position={[-0.32, 0.62, 0.02]}>
          <Vox boxes={arm} />
          <group ref={thumbs} visible={false}><Vox boxes={thumb} /></group>
          {tool === 'wands' && <Wand />}
          {tool === 'cloth' && <Vox boxes={cloth} />}
          {tool === 'clipboard' && <Vox boxes={pen} />}
        </group>
        <group ref={armL} position={[0.32, 0.62, 0.02]}>
          <Vox boxes={arm} />
          {tool === 'wands' && <Wand />}
          {tool === 'cloth' && <Vox boxes={cloth} />}
          {tool === 'clipboard' && <Vox boxes={clipboard} />}
        </group>
      </group>
    </group>
  )
}

/* ---------- stair hut ---------- */

export const HUT = { x: -3.5, z: -3.3 }
const W = (x, y, z, w, h, d, c) => [x, y, z, w, h, d, c]
const hut = (() => {
  const { x, z } = HUT
  const f = x + 1.1 // door face
  return [
    W(x, 1.6, z, 2.2, 3.2, 2.6, '#e3ddd0'),
    W(x, 0.15, z, 2.26, 0.3, 2.66, '#a9a296'),
    W(x, 3.05, z, 2.24, 0.12, 2.64, '#3f6fa8'),
    W(x, 3.3, z, 2.5, 0.2, 2.9, '#3f6fa8'), W(x, 3.42, z, 2.3, 0.06, 2.7, '#4a7db8'),
    // Corner pillars
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => W(x + sx * 1.08, 1.6, z + sz * 1.28, 0.14, 3.2, 0.14, '#c9c2b4'))),
    // Doorway, frame, step, exit light
    W(f + 0.01, 1.2, z, 0.02, 2.3, 1.3, '#1c1a22'),
    W(f + 0.03, 2.4, z, 0.06, 0.12, 1.5, '#8d8a84'), ...[-1, 1].map((s) => W(f + 0.03, 1.2, z + s * 0.71, 0.06, 2.4, 0.1, '#8d8a84')),
    W(f + 0.3, 0.05, z, 0.6, 0.1, 1.6, '#b9b3a6'),
    // Windows, vent, ladder rungs and a fire box on the walls
    W(x, 2.1, z + 1.31, 1.0, 0.6, 0.02, '#9fd6e8'), W(x, 2.1, z + 1.32, 1.08, 0.06, 0.02, '#f4efe6'), W(x, 2.1, z + 1.32, 0.06, 0.66, 0.02, '#f4efe6'),
    W(x - 0.5, 3.65, z - 0.6, 0.7, 0.5, 0.7, '#b9bdc4'), ...[-0.15, 0, 0.15].map((k) => W(x - 0.5, 3.91, z - 0.6 + k, 0.6, 0.02, 0.06, '#6b6f78')),
    W(f + 0.02, 1.2, z + 1.0, 0.04, 0.5, 0.36, '#d8392f'), W(f + 0.04, 1.2, z + 1.0, 0.02, 0.3, 0.2, '#f4efe6'),
    ...[0.6, 1.0, 1.4, 1.8].map((y) => W(f + 0.04, y, z - 1.0, 0.04, 0.05, 0.34, '#8d8a84')),
    W(x + 0.6, 3.6, z + 0.9, 0.06, 0.4, 0.06, '#8d8a84'), // antenna mount
  ]
})()
const doorBoxes = [W(0, 0, -0.65, 0.08, 2.3, 1.3, '#4a7db8'), W(0.05, 0.45, -0.65, 0.02, 0.5, 0.7, '#9fd6e8'), W(0.06, -0.15, -1.1, 0.04, 0.08, 0.18, '#d9b24a'), W(0.05, -0.75, -0.65, 0.02, 0.06, 1.1, '#3f6fa8')]

// Windsock on the far corner
const sockPole = [W(0, 1.3, 0, 0.12, 2.6, 0.12, '#8d8a84'), W(0, 0.05, 0, 0.5, 0.1, 0.5, '#6b6f78'), W(0, 2.6, 0, 0.3, 0.06, 0.3, '#6b6f78')]
const sock = [0, 1, 2, 3, 4].map((k) => W(0.25 + k * 0.32, 0, 0, 0.32, 0.42 - k * 0.05, 0.42 - k * 0.05, k % 2 ? '#f4efe6' : '#ff7a2e'))

// Green tick badge that pops up when the plane is cleared
const TICK = ['.......', '......#', '.....##', '#...##.', '##.##..', '.###...', '..#....']
const tick = (() => {
  const b = [W(0, 0, 0, 1.0, 1.0, 0.08, '#fbf8f0'), W(0, 0, -0.01, 1.12, 1.12, 0.06, '#2e7d3a')]
  TICK.forEach((row, r) => [...row].forEach((ch, c) => ch === '#' && b.push(W((c - 3) * 0.12, (3 - r) * 0.12, 0.05, 0.12, 0.12, 0.04, '#3fb54a'))))
  return b
})()

/* ---------- paths ---------- */

// The hut is drawn mirrored onto the far-left corner, past the nose, so it never hides the plane. Its door faces -x.
const HUT_DZ = 6.6
export const HUT_AT = { x: -HUT.x, z: HUT.z + HUT_DZ }
const INSIDE = [-(HUT.x + 0.1), HUT_AT.z]
const DOOR = [-(HUT.x + 1.6), HUT_AT.z]
const JOBS = [
  { tool: 'cloth', job: 'wing', path: [INSIDE, DOOR, [0, 3.4], [-2.2, 2.4], [-2.15, -0.55]], face: Math.PI / 2, delay: 0 },
  { tool: 'cloth', job: 'wing', path: [INSIDE, DOOR, [2.15, 1.7], [2.15, -0.55]], face: -Math.PI / 2, delay: 0.35 },
  { tool: 'clipboard', job: 'nose', path: [INSIDE, DOOR, [0.3, 3.5], [-1.75, 3.0]], face: 2.06, delay: 0.7 },
].map((j) => {
  const len = [0]
  for (let k = 1; k < j.path.length; k++) len.push(len[k - 1] + Math.hypot(j.path[k][0] - j.path[k - 1][0], j.path[k][1] - j.path[k - 1][1]))
  return { ...j, len, L: len[len.length - 1] }
})
function along(j, s, out) {
  let k = 1
  while (k < j.len.length - 1 && s > j.len[k]) k++
  const a = j.path[k - 1]
  const b = j.path[k]
  const u = THREE.MathUtils.clamp((s - j.len[k - 1]) / (j.len[k] - j.len[k - 1]), 0, 1)
  out.x = a[0] + (b[0] - a[0]) * u
  out.z = a[1] + (b[1] - a[1]) * u
  out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
  return out
}

const MARSHAL = { x: -2.6, z: 3.4, face: Math.atan2(2.6, -3.4) }
const SPEED = 3.2 // walking speed, units per second
const WORK = 5 // seconds on the plane once everyone is in place
export const ARRIVE = Math.max(...JOBS.map((j) => 0.7 + j.delay + j.L / SPEED))
export const DONE = ARRIVE + WORK // thumbs up during the last second
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u))
const span = (r, a, b) => ease((r - a) / (b - a))
function turn(cur, tgt, k, dt) {
  const d = Math.atan2(Math.sin(tgt - cur), Math.cos(tgt - cur))
  return cur + d * (1 - Math.exp(-k * dt))
}

export function PadCrew({ i }) {
  const crew = [useRef(), useRef(), useRef()]
  const marshal = useRef()
  const door = useRef()
  const glow = useRef()
  const badge = useRef()
  const sockRef = useRef()
  const st = useRef({ s: 0, open: 0, dist: [0, 0, 0], p: { x: 0, z: 0, yaw: 0 } })
  const q = useRef({ a: new THREE.Quaternion() })
  useFrame(({ clock, camera }, dt) => {
    dt = Math.min(dt, 0.05)
    const t = clock.elapsedTime
    const S = st.current
    const off = ride.t - stops[i].at
    const here = getWorld() === 'plane' && Math.abs(off) < 0.04
    const parked = here && ride.park.k > 0.985 && (ride.park.above ?? 9) < 0.03 && Math.abs(ride.speed) < 0.6
    S.s = parked ? S.s + dt : 0
    const s = S.s

    // Crew: out to their jobs, work, thumbs up, back inside.
    let busy = false
    JOBS.forEach((j, k) => {
      const m = crew[k].current
      if (!m?.root.current) return
      const out = parked && s > 0.7 + j.delay && s < DONE
      const before = S.dist[k]
      S.dist[k] = THREE.MathUtils.clamp(before + (out ? 1 : -1) * SPEED * dt, 0, j.L)
      const moving = Math.abs(S.dist[k] - before) > 1e-4
      if (S.dist[k] > 0 || out) busy = true
      const g = m.root.current
      g.visible = S.dist[k] > 0.02
      const p = along(j, S.dist[k], S.p)
      const atJob = S.dist[k] >= j.L - 1e-3 && parked && s < DONE + 0.2
      const want = atJob ? j.face : out ? p.yaw : p.yaw + Math.PI
      g.rotation.y = moving || !atJob ? (moving ? want : turn(g.rotation.y, want, 8, dt)) : turn(g.rotation.y, want, 8, dt)
      const step = moving ? Math.sin(t * 13 + k) : 0
      g.position.set(p.x, Math.abs(step) * 0.06, p.z)
      m.legs.current.children.forEach((l, n) => (l.rotation.x = step * 0.6 * (n ? 1 : -1)))
      const r = s - ARRIVE // time on the job
      const work = atJob ? span(r, -0.3, 0.3) * (1 - span(r, WORK - 1.2, WORK - 0.9)) : 0
      const cheer = atJob ? span(r, WORK - 1.1, WORK - 0.8) : 0
      m.thumbs.current.visible = cheer > 0.5
      let armR = -step * 0.5
      let armL = step * 0.5
      let zR = 0
      let zL = 0
      if (j.job === 'wing') {
        // Crouch and smooth the paper flat with both hands, one then the other.
        const crouch = work
        m.body.current.position.y = LEG - 0.34 * crouch
        m.legs.current.position.y = LEG - 0.34 * crouch
        m.legs.current.children[0].rotation.x += -1.4 * crouch
        m.legs.current.children[1].rotation.x += 0.6 * crouch
        m.body.current.rotation.x = 0.5 * crouch
        armR += (-0.7 + Math.sin(t * 7) * 0.35) * work
        armL += (-0.7 + Math.sin(t * 7 + Math.PI) * 0.35) * work
        zR = Math.cos(t * 3.5) * 0.25 * work
        zL = -Math.cos(t * 3.5) * 0.25 * work
      } else {
        // Hold up the clipboard, look at the plane, tick things off.
        m.face.current.rotation.x = 0.35 * work
        m.face.current.rotation.y = Math.sin(t * 0.9) * 0.4 * work
        armL += -1.15 * work
        zL = -0.25 * work
        armR += (-1.0 + Math.sin(t * 11) * 0.08) * work
        zR = (0.35 + Math.cos(t * 7) * 0.06) * work
      }
      m.armR.current.rotation.x = armR - 2.6 * cheer
      m.armR.current.rotation.z = zR * (1 - cheer) + 0.2 * cheer
      m.armL.current.rotation.x = armL
      m.armL.current.rotation.z = zL
    })

    // Hut door swings out while anyone is out or about to be.
    S.open = THREE.MathUtils.damp(S.open, busy || (parked && s > 0.2 && s < DONE) ? 1 : 0, 5, dt)
    door.current.rotation.y = -1.6 * ease(S.open)
    glow.current.material.opacity = 0.4 * ease(S.open)

    // Marshaller
    const mm = marshal.current
    if (mm?.root.current) {
      const g = mm.root.current
      let face = MARSHAL.face
      let rX = 0
      let lX = 0
      let rZ = 0
      let lZ = 0
      if (here && off < 0 && !parked) {
        // Come ahead: both wands up, beckoning
        rX = lX = -2.7 + Math.sin(t * 6) * 0.4
        rZ = -0.15
        lZ = 0.15
      } else if (parked && s < 1.6) {
        // Stop: wands crossed overhead
        const k = span(s, 0, 0.3)
        rX = lX = -2.9 * k
        rZ = 0.5 * k
        lZ = -0.5 * k
      } else if (parked && s < DONE + 0.6) {
        // Waits with the wands down, watching the crew
        mm.face.current.rotation.y = Math.sin(t * 0.7) * 0.5
        rX = lX = -0.15
      } else if (parked || (here && off > 0)) {
        // Cleared: turns to the way out and points the plane on, then waves it off
        face = MARSHAL.face - 0.9
        const wave = Math.sin(t * 5) * 0.35
        rX = parked ? -1.55 : -2.7
        rZ = parked ? -0.2 : -0.3 + wave
        lX = parked ? -0.1 : -2.7
        lZ = parked ? 0 : 0.3 - wave
      }
      if (!(parked && s >= 1.6 && s < DONE + 0.6)) mm.face.current.rotation.y = THREE.MathUtils.damp(mm.face.current.rotation.y, 0, 4, dt)
      g.rotation.y = turn(g.rotation.y, face, 4, dt)
      const d = (a, b) => THREE.MathUtils.damp(a, b, 9, dt)
      mm.armR.current.rotation.x = d(mm.armR.current.rotation.x, rX)
      mm.armL.current.rotation.x = d(mm.armL.current.rotation.x, lX)
      mm.armR.current.rotation.z = d(mm.armR.current.rotation.z, rZ)
      mm.armL.current.rotation.z = d(mm.armL.current.rotation.z, lZ)
    }

    // Tick badge over the nose, facing the camera
    const b = badge.current
    const pop = parked ? span(s, DONE - 1.1, DONE - 0.8) * (1 - span(s, DONE + 1.4, DONE + 1.8)) : 0
    b.visible = pop > 0.01
    if (b.visible) {
      b.parent.getWorldQuaternion(q.current.a).invert()
      b.quaternion.copy(q.current.a).multiply(camera.quaternion)
      b.scale.setScalar(pop * (1 + 0.15 * Math.sin(Math.min(1, s - DONE + 1.1) * Math.PI * 3) * (1 - span(s, DONE - 0.6, DONE))))
      b.position.y = 2.6 + Math.sin(t * 3) * 0.08
    }

    sockRef.current.rotation.y = 2.4 + Math.sin(t * 0.8) * 0.25 + Math.sin(t * 2.3) * 0.08
    sockRef.current.rotation.z = -0.12 + Math.sin(t * 1.7) * 0.06
  })
  return (
    <>
      <group scale-x={-1} position-z={HUT_DZ}>
        <Build boxes={hut} size={0.25} />
        <group ref={door} position={[HUT.x + 1.15, 1.2, HUT.z + 0.65]}><Build boxes={doorBoxes} size={0.1} /></group>
        <mesh position={[HUT.x + 1.15, 2.62, HUT.z]} material={glowMat('#4fe07a')}><boxGeometry args={[0.06, 0.18, 0.6]} /></mesh>
        <mesh ref={glow} position={[HUT.x + 2.0, 0.09, HUT.z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[1.8, 1.6]} />
          <meshBasicMaterial color="#ffe6a8" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {JOBS.map((j, k) => <Figure key={k} api={crew[k]} tool={j.tool} />)}
      <group position={[MARSHAL.x, 0, MARSHAL.z]}>
        <Figure api={marshal} tool="wands" />
      </group>
      <group position={[-4.3, 0, -1.2]}>
        <Build boxes={sockPole} size={0.1} />
        <group ref={sockRef} position-y={2.35}><Build boxes={sock} size={0.1} /></group>
      </group>
      <group ref={badge} position={[0, 2.6, 0.6]} visible={false}><Build boxes={tick} size={0.12} /></group>
      <Box p={[0, 0.09, 3.0]} s={[1.6, 0.02, 0.12]} c="#ffc832" />
    </>
  )
}
