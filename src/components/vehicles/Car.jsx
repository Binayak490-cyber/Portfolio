import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ride } from '../../lib/ride.js'
import { getWorld } from '../../lib/world.js'
import { voxProfile, wheelBoxes } from '../voxel/blocks.jsx'
import { Beam, Glow, Halo, LightPool, Vox } from './parts.jsx'
import { makeSuspension, suspension } from './suspension.js'

/* Block sports coupe. Faces +Z, tyres touch y = 0. */
const WR = 0.38
const C = { body: '#e8363f', deep: '#c22a35', dark: '#26222e', glass: '#2f4364', tyre: '#242128', hub: '#e9e2f2', trim: '#fff3e0' }
const WHEELS = [[-0.7, 1.02], [0.7, 1.02], [-0.7, -1.0], [0.7, -1.0]]
const wheel = wheelBoxes(WR, 0.32, { tyre: C.tyre, rim: C.hub, hub: '#8f949c', spokes: 5 })
const body = [
  ...voxProfile([[-1.62, 0.36], [-1.45, 0.24], [-1.42, 0.5], [-1.18, 0.78], [-0.82, 0.78], [-0.58, 0.5], [-0.56, 0.22], [0.58, 0.22], [0.6, 0.5], [0.84, 0.78], [1.2, 0.78], [1.44, 0.5], [1.46, 0.22], [1.76, 0.26], [1.8, 0.48], [1.5, 0.7], [0.7, 0.84], [-1.3, 0.92], [-1.66, 0.86]], 1.5, C.body, 0.1),
  [0, 0.4, 0, 1.3, 0.36, 2.7, C.dark],
  ...voxProfile([[0.8, 0.8], [0.1, 1.2], [-0.6, 1.2], [-1.45, 0.86]], 1.14, C.glass, 0.1),
  [0, 1.25, -0.25, 1.12, 0.1, 0.8, C.body],
  ...[-0.55, 0.55].flatMap((x) => [[x, 1.05, -0.25, 0.08, 0.4, 0.1, C.body], [x, 1.0, 0.25, 0.08, 0.2, 0.1, C.body]]),
  ...[-0.2, 0.2].flatMap((x) => [[x, 0.86, 0.95, 0.16, 0.06, 0.5, C.trim], [x, 0.76, 1.4, 0.16, 0.06, 0.3, C.trim], [x, 1.31, -0.25, 0.16, 0.05, 0.8, C.trim]]),
  [0, 0.2, 1.7, 1.5, 0.1, 0.36, C.dark], [0, 0.32, -1.64, 1.3, 0.22, 0.12, C.dark],
  [0, 1.2, -1.5, 1.56, 0.1, 0.34, C.dark], [-0.55, 1.04, -1.48, 0.1, 0.24, 0.2, C.dark], [0.55, 1.04, -1.48, 0.1, 0.24, 0.2, C.dark],
  ...[-0.82, 0.82].map((x) => [x, 0.98, 0.42, 0.2, 0.14, 0.16, C.body]),
  ...[-0.3, 0.3].map((x) => [x, 0.26, -1.74, 0.14, 0.14, 0.12, '#9a9aa2']),
  ...[-0.765, 0.765].map((x) => [x, 0.4, 0, 0.06, 0.12, 1, C.deep]),
  [0, 0.5, -1.7, 0.42, 0.15, 0.04, C.trim], [0, 0.51, -1.725, 0.3, 0.04, 0.01, C.dark],
  ...[-0.45, -0.15, 0.15, 0.45].map((x) => [x, 0.19, -1.68, 0.05, 0.12, 0.14, C.dark]),
  // Door lines and handles, side vents, grille slats, headlight housings, fuel cap, wipers, antenna
  ...[-0.755, 0.755].flatMap((x) => [
    [x, 0.6, 0.55, 0.01, 0.38, 0.02, C.deep], [x, 0.6, -0.5, 0.01, 0.38, 0.02, C.deep], [x, 0.74, 0.0, 0.01, 0.02, 1.05, C.deep],
    [x * 1.01, 0.7, 0.3, 0.02, 0.04, 0.14, '#cfd2d8'],
    ...[0.42, 0.48, 0.54].map((y) => [x * 1.005, y, -0.85, 0.01, 0.025, 0.3, C.dark]),
  ]),
  ...[0.32, 0.38, 0.44].map((y) => [0, y, 1.77, 0.7, 0.025, 0.02, '#4a4652']),
  [0, 0.38, 1.765, 0.78, 0.18, 0.01, C.dark],
  ...[-0.52, 0.52].flatMap((x) => [[x, 0.6, 1.73, 0.42, 0.2, 0.04, C.dark], [x * 1.25, 0.5, 1.74, 0.08, 0.05, 0.02, '#ff9a1f']]),
  [0.7, 0.86, -1.1, 0.12, 0.12, 0.02, C.deep], [0.7, 0.86, -1.1, 0.06, 0.06, 0.03, '#cfd2d8'],
  [-0.2, 0.85, 0.82, 0.4, 0.02, 0.03, C.dark], [0.2, 0.85, 0.82, 0.4, 0.02, 0.03, C.dark],
  [0.4, 1.45, -0.6, 0.02, 0.3, 0.02, C.dark],
  [0, 1.255, -0.25, 1.0, 0.01, 0.7, '#d93241'],
]

/* ---------- pit crew ---------- */

const CREW = { suit: '#d8392f', trim: '#f4efe6', dark: '#26222e', skin: '#c08457' }
const LEG = 0.72
const mLeg = [[0, -0.2, 0, 0.17, 0.4, 0.18, CREW.suit], [0, -0.52, 0, 0.16, 0.26, 0.17, CREW.suit], [0, -0.67, 0.04, 0.17, 0.1, 0.27, CREW.dark], [0, -0.42, 0.09, 0.17, 0.05, 0.02, CREW.trim]]
const mBody = [
  [0, 0.12, 0, 0.36, 0.24, 0.24, CREW.suit], [0, 0.4, 0, 0.44, 0.36, 0.28, CREW.suit], [0, 0.64, 0, 0.5, 0.16, 0.3, CREW.suit],
  [0, 0.4, 0.145, 0.5, 0.06, 0.02, CREW.trim], [0, 0.4, -0.145, 0.5, 0.06, 0.02, CREW.trim], [0, 0.44, -0.15, 0.2, 0.14, 0.02, CREW.trim], [0, 0.44, -0.16, 0.12, 0.06, 0.01, CREW.suit],
  [0, 0.24, 0, 0.38, 0.05, 0.26, CREW.dark],
]
const mHead = [[0, 0.17, 0, 0.36, 0.34, 0.38, CREW.trim], [0, 0.16, 0.19, 0.3, 0.13, 0.03, '#1e2128'], [0, 0.34, 0, 0.1, 0.03, 0.4, CREW.suit], [0, 0.17, -0.19, 0.1, 0.28, 0.02, CREW.suit]]
const mArm = [[0, -0.12, 0, 0.14, 0.26, 0.15, CREW.suit], [0, -0.32, 0, 0.12, 0.18, 0.13, CREW.suit], [0, -0.45, 0, 0.13, 0.11, 0.14, CREW.dark]]
const thumb = [[0, -0.47, 0.09, 0.05, 0.12, 0.05, CREW.dark]]
const gun = [[0, -0.5, 0.12, 0.12, 0.14, 0.26, '#3a3d47'], [0, -0.5, 0.3, 0.08, 0.08, 0.14, '#9ca0a8'], [0, -0.42, 0.05, 0.05, 0.1, 0.05, '#ffc832']]
const wrench = [[0, -0.5, 0.18, 0.05, 0.05, 0.36, '#b9bdc4'], [0, -0.5, 0.38, 0.12, 0.05, 0.08, '#b9bdc4']]

function Mechanic({ api, tool }) {
  const root = useRef()
  const body = useRef()
  const legs = useRef()
  const armR = useRef()
  const armL = useRef()
  const bit = useRef()
  const thumbs = useRef()
  api.current = { root, body, legs, armR, armL, bit, thumbs }
  return (
    <group ref={root} visible={false} scale={0.95}>
      <group ref={legs} position-y={LEG}>
        <group position-x={0.11}><Vox boxes={mLeg} /></group>
        <group position-x={-0.11}><Vox boxes={mLeg} /></group>
      </group>
      <group ref={body} position-y={LEG}>
        <Vox boxes={mBody} />
        <group position={[0, 0.72, 0.02]}><Vox boxes={mHead} /></group>
        <group ref={armR} position={[-0.32, 0.62, 0.02]}>
          <Vox boxes={mArm} />
          <group ref={thumbs} visible={false}><Vox boxes={thumb} /></group>
          <Vox boxes={tool === 'gun' ? gun : wrench} />
          {tool === 'gun' && (
            <mesh ref={bit} position={[0, -0.5, 0.38]}>
              <boxGeometry args={[0.1, 0.1, 0.04]} />
              <meshBasicMaterial color="#ffc832" />
            </mesh>
          )}
        </group>
        <group ref={armL} position={[0.32, 0.62, 0.02]}><Vox boxes={mArm} /></group>
      </group>
    </group>
  )
}

const engine = [
  [0, 0.9, 1.08, 0.7, 0.16, 0.6, '#4a4754'], [0, 0.99, 1.08, 0.6, 0.04, 0.5, '#d8392f'], [0, 1.02, 1.08, 0.3, 0.02, 0.36, '#f4efe6'],
  [0.38, 0.95, 1.38, 0.2, 0.14, 0.2, '#2a2730'], [0.38, 1.03, 1.38, 0.14, 0.02, 0.14, '#ffc832'],
  [-0.38, 0.95, 0.88, 0.16, 0.16, 0.16, '#9ca0a8'], [-0.38, 0.95, 1.38, 0.2, 0.12, 0.22, '#2f78d0'],
  [0, 0.88, 1.55, 0.9, 0.12, 0.05, '#6b6f78'], ...[-0.3, -0.1, 0.1, 0.3].map((x) => [x, 0.97, 0.82, 0.05, 0.08, 0.05, '#b9bdc4']),
]
// Hinged at the nose, so it tips forward and the engine stays in view from behind.
const hood = [[0, 0.03, -0.5, 1.32, 0.06, 1.0, '#e8363f'], [-0.2, 0.065, -0.5, 0.16, 0.02, 1.0, '#fff3e0'], [0.2, 0.065, -0.5, 0.16, 0.02, 1.0, '#fff3e0'], [0, 0.0, -0.5, 1.2, 0.02, 0.9, '#3a3640'], [0, 0.03, -1.0, 1.0, 0.04, 0.04, '#c22a35']]

// Boot lid hinged just behind the rear window; the bay below shows a spare wheel and a toolbox.
const bootLid = [[0, 0.03, -0.2, 1.3, 0.06, 0.42, '#e8363f'], [-0.2, 0.065, -0.2, 0.16, 0.02, 0.42, '#fff3e0'], [0.2, 0.065, -0.2, 0.16, 0.02, 0.42, '#fff3e0'], [0, 0.0, -0.2, 1.2, 0.02, 0.38, '#3a3640']]
const bootBay = [
  [0, 0.86, -1.45, 1.2, 0.04, 0.36, '#2a2730'],
  ...[-1, 1].flatMap((s) => [[s * 0.22, 0.92, -1.45, 0.06, 0.1, 0.3, '#242128']]),
  [-0.22, 0.92, -1.45, 0.34, 0.08, 0.3, '#242128'], [-0.22, 0.97, -1.45, 0.14, 0.02, 0.12, '#9ca0a8'],
  [0.3, 0.93, -1.45, 0.34, 0.12, 0.22, '#d8392f'], [0.3, 1.0, -1.45, 0.18, 0.02, 0.04, '#2a2730'],
]
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u))
const span = (r, a, b) => ease((r - a) / (b - a))
// Where each mechanic works (car-local, +x is the car's left side, the side in view), and where they come from.
const POSTS = [
  { at: [1.55, 0.95], face: -Math.PI / 2, from: [5.4, 0.55], tool: 'gun', wheel: 1 },
  { at: [1.5, -1.0], face: -Math.PI / 2, from: [5.4, -0.75], tool: 'gun', wheel: 3 },
  { at: [1.05, 1.15], face: -Math.PI / 2 - 0.5, from: [6.1, 0.0], tool: 'wrench', part: 'hood' },
  { at: [0.25, -2.45], face: 0, from: [5.6, -1.15], tool: 'wrench', part: 'boot' },
]

export default function Car() {
  const spin = useRef([])
  const steer = useRef([])
  const drift = useRef()
  const shell = useRef()
  const susp = useRef(makeSuspension())
  const crew = [useRef(), useRef(), useRef(), useRef()]
  const hub = useRef([])
  const hinge = useRef()
  const trunk = useRef()
  const bay = useRef()
  const motor = useRef()
  const steam = useRef()
  const crewRoot = useRef()
  const off = useRef(0)
  const rested = useRef(0)
  // The crew belong to the pit stop, not the car: once the car has stopped, their place in the
  // world is pinned, so they stay behind when it drives off. Runs after the car is posed.
  const pin = useRef({ parked: false, lift: 0, anchor: null, local: new THREE.Matrix4(), inv: new THREE.Matrix4() })
  useEffect(() => {
    ride.afterCarPose = () => {
      const g = crewRoot.current
      if (!g?.parent) return
      const p = pin.current
      g.parent.updateWorldMatrix(true, false)
      if (p.parked || !p.anchor) {
        g.matrix.copy(p.local.makeTranslation(0, p.lift, 0))
        g.updateMatrixWorld(true)
        if (p.parked) p.anchor = (p.anchor ?? new THREE.Matrix4()).copy(g.matrixWorld)
      } else {
        g.matrix.multiplyMatrices(p.inv.copy(g.parent.matrixWorld).invert(), p.anchor)
        g.updateMatrixWorld(true)
      }
    }
    return () => (ride.afterCarPose = null)
  }, [])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    // Pit stop: once stopped on the jacks, the crew run out, change the left tyres and fix the engine.
    const parked = getWorld() === 'car' && ride.park.k > 0.985 && Math.abs(ride.speed) < 0.6
    off.current = THREE.MathUtils.clamp(off.current + (parked ? dt / 2.2 : -dt / 1.8), 0, 1)
    if (getWorld() === 'car') ride.pit = off.current // the garage door follows this
    const d = off.current
    rested.current = d >= 1 ? rested.current + dt : 0
    // The fix runs about 5 seconds: the timeline below was laid out for 3.3, so stretch it.
    const FIX = 5
    const r = rested.current * (3.3 / FIX)
    crewRoot.current.visible = d > 0.001
    pin.current.parked = parked
    pin.current.lift = -ride.park.y / (1.45 * 1.08) // stand on the ground, not on the lifted car
    const done = span(r, 3.3, 3.7)
    POSTS.forEach((p, k) => {
      const m = crew[k].current
      if (!m?.root.current) return
      const run = ease((d - 0.3) / 0.7) // the door opens first
      const x = p.from[0] + (p.at[0] - p.from[0]) * run
      const z = p.from[1] + (p.at[1] - p.from[1]) * run
      const g = m.root.current
      g.visible = true
      g.position.set(x, Math.abs(Math.sin(d * Math.PI * 6)) * 0.08 * (d > 0.3 && d < 1 ? 1 : 0), z)
      const heading = Math.atan2(p.at[0] - p.from[0], p.at[1] - p.from[1]) * (parked ? 1 : -1) + (parked ? 0 : 0)
      g.rotation.y = d < 1 ? (parked ? heading : heading + Math.PI) * (1 - span(d, 0.85, 1)) + p.face * span(d, 0.85, 1) : p.face
      const jog = d > 0.3 && d < 1 ? Math.sin(t * 14) : 0
      m.legs.current.children.forEach((l, i) => (l.rotation.x = jog * 0.6 * (i ? 1 : -1)))
      m.armL.current.rotation.x = -jog * 0.5
      m.thumbs.current.visible = done > 0.5
      if (p.tool === 'gun') {
        // Kneel, gun the nuts off, pull the wheel, fit the new one, gun it tight, stand, thumbs up.
        const kneel = span(r, 0, 0.35) * (1 - done)
        m.body.current.position.y = LEG - 0.28 * kneel
        m.legs.current.position.y = LEG - 0.28 * kneel
        m.legs.current.children[0].rotation.x += -1.3 * kneel
        m.legs.current.children[1].rotation.x += 0.5 * kneel
        const gunning = (r > 0.4 && r < 1.1) || (r > 2.2 && r < 2.9)
        m.armR.current.rotation.x = -1.45 * kneel + (jog * 0.5) - 2.6 * done
        m.armR.current.rotation.z = done * 0.2
        if (m.bit.current) m.bit.current.rotation.z = gunning ? t * 40 : 0
        m.body.current.rotation.z = gunning ? Math.sin(t * 50) * 0.02 : 0
        const w = hub.current[p.wheel]
        if (w) w.position.x = 0.7 + 0.42 * span(r, 1.1, 1.5) * (1 - span(r, 1.8, 2.2))
      } else {
        // Lift the bonnet, work the wrench, close it, thumbs up.
        const late = p.part === 'boot' ? 0.25 : 0
        const lean = span(r, 0.5 + late, 0.8 + late) * (1 - span(r, 2.9, 3.2))
        m.body.current.rotation.x = 0.45 * lean
        m.armL.current.rotation.x = -2.4 * span(r, 0.05, 0.4) * (1 - span(r, 0.6, 0.8)) - 2.4 * span(r, 2.9, 3.05) * (1 - span(r, 3.1, 3.3)) - jog * 0.5
        m.armR.current.rotation.x = -1.3 * lean + Math.sin(t * 9) * 0.35 * lean - 2.6 * done
        m.armR.current.rotation.z = Math.cos(t * 9) * 0.2 * lean + done * 0.2
      }
    })
    const lift = span(r, 0.4, 0.8) * (1 - span(r, 3.0, 3.15))
    trunk.current.rotation.x = 1.05 * lift
    bay.current.visible = lift > 0.02
    const open = span(r, 0.15, 0.55) * (1 - span(r, 3.0, 3.15))
    hinge.current.rotation.x = 1.3 * open
    motor.current.visible = open > 0.02
    steam.current.visible = open > 0.3
    steam.current.children.forEach((p, k) => {
      const life = (t * 0.6 + k / 4) % 1
      p.position.set(Math.sin(k * 2 + t) * 0.15, 1.1 + life * 0.9, 1.15)
      p.scale.setScalar((0.12 + life * 0.22) * Math.sin(life * Math.PI) + 0.001)
    })
    shell.current.rotation.x = suspension(susp.current, Math.min(dt, 0.05))
    const roll = ride.dist / WR
    spin.current.forEach((w) => w && (w.rotation.x = roll))
    // Tail steps out: nose points into the bend, front wheels counter-steer.
    const moving = Math.min(Math.abs(ride.speed) / 14, 1)
    const yaw = THREE.MathUtils.clamp(-ride.turn * 3.4, -0.32, 0.32) * (0.35 + 0.65 * moving)
    drift.current.rotation.y = THREE.MathUtils.damp(drift.current.rotation.y, yaw, 4, dt)
    steer.current.forEach((w) => w && (w.rotation.y = -drift.current.rotation.y * 0.9))
    shell.current.rotation.z = THREE.MathUtils.damp(shell.current.rotation.z, -ride.turn * 0.6, 5, dt)
    shell.current.position.y = Math.sin(clock.elapsedTime * 11) * 0.003
  })
  return (
    <group ref={drift} scale={1.08}>
      {WHEELS.map(([x, z], i) => (
        <group key={i} position={[x, WR, z]} ref={(el) => ((steer.current[i] = z > 0 ? el : null), (hub.current[i] = el))}>
          <group ref={(el) => (spin.current[i] = el)}><Vox boxes={wheel} /></group>
        </group>
      ))}
      <group ref={crewRoot} visible={false} matrixAutoUpdate={false}>
        {POSTS.map((p, k) => <Mechanic key={k} api={crew[k]} tool={p.tool} />)}
      </group>
      <group ref={shell}>
        <Vox boxes={body} />
        <group ref={motor} visible={false}><Vox boxes={engine} /></group>
        <group ref={hinge} position={[0, 0.83, 1.62]}><Vox boxes={hood} /></group>
        <group ref={bay} visible={false}><Vox boxes={bootBay} /></group>
        <group ref={trunk} position={[0, 0.9, -1.25]}><Vox boxes={bootLid} /></group>
        <group ref={steam} visible={false}>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k}><boxGeometry /><meshBasicMaterial color="#f2f2f6" transparent opacity={0.7} depthWrite={false} /></mesh>
          ))}
        </group>
        {[-0.52, 0.52].map((x) => (
          <group key={x}>
            <Glow p={[x, 0.6, 1.72]} s={[0.34, 0.14, 0.1]} c="#fff6cf" />
            <Beam position={[x, 0.58, 1.8]} length={3} radius={0.5} opacity={0.28} />
            <Halo p={[x, 0.6, 1.74]} s={[0.6, 0.32, 0.16]} c="#fff6cf" max={0.55} />
          </group>
        ))}
        <Glow p={[0, 0.72, -1.7]} s={[1.36, 0.12, 0.06]} c="#ff2b4e" />
        {/* after dark: light thrown ahead, red tail glow on the tarmac */}
        <Halo p={[0, 0.72, -1.74]} s={[1.6, 0.3, 0.12]} c="#ff2b4e" max={0.7} />
        <LightPool p={[0, 0.03, 4.4]} s={[3.6, 5.4]} c="#ffe2a0" max={0.55} />
        <LightPool p={[0, 0.03, -2.5]} s={[2.6, 1.6]} c="#ff2440" max={0.45} />
        <mesh position={[0, 0.72, -1.76]}>
          <boxGeometry args={[1.46, 0.26, 0.05]} />
          <meshBasicMaterial color="#ff2b4e" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}
