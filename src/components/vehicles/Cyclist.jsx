import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ride } from '../../lib/ride.js'
import { getWorld } from '../../lib/world.js'
import { modelMat, voxGeo, voxLine, wheelBoxes } from '../voxel/blocks.jsx'
import { Beam, Glow, Halo, LightPool, Vox } from './parts.jsx'
import { makeSuspension, suspension } from './suspension.js'

/* Block cyclist. Faces +Z, tyres touch y = 0. To use a .glb, replace the children and
 * point the two wheel refs at its wheel nodes. */
const SCALE = 1.35
const R = 0.38
const Z = { rear: -0.58, front: 0.6 }
const BB = [0.36, -0.06]
const CRANK = 0.15
const HIP = [1.0, -0.22]
const THIGH = 0.42
const SHIN = 0.42
const C = { frame: '#e8453c', tyre: '#2b2433', rim: '#f2e6d0', metal: '#77727f', jersey: '#ffc23a', shorts: '#3a3f6b', skin: '#c08457', helmet: '#f7f3ea', pack: '#2f9c8e', shoe: '#f7f3ea' }

const wheel = wheelBoxes(R, 0.12, { tyre: C.tyre, rim: C.rim, hub: C.metal, spokes: 8 })
const line = (a, b, r, c) => voxLine(a, b, r, c, 0.075)
const frame = [
  ...line([0, 0.36, -0.06], [0, 0.9, -0.24], 0.04, C.frame),
  ...line([0, 0.36, -0.06], [0, 0.78, 0.4], 0.04, C.frame),
  ...line([0, 0.8, -0.2], [0, 0.84, 0.38], 0.04, C.frame),
  ...[-0.1, 0.1].flatMap((x) => [
    ...line([x, 0.36, -0.06], [x, R, Z.rear], 0.03, C.frame),
    ...line([x, 0.78, -0.2], [x, R, Z.rear], 0.03, C.frame),
    ...line([x, 0.74, 0.41], [x, R, Z.front], 0.03, C.frame),
  ]),
  ...line([0, 0.74, 0.41], [0, 1.0, 0.36], 0.04, C.metal),
  [0, 1.0, 0.36, 0.6, 0.075, 0.075, C.tyre],
  [0, 0.93, -0.25, 0.2, 0.08, 0.34, C.tyre],
  [0, 0.36, -0.06, 0.18, 0.18, 0.18, C.metal],
  // Chain, chainring teeth, derailleur, pedals, brake levers, cables, bell, mudguard
  ...line([0.09, 0.36, -0.06], [0.09, R, Z.rear], 0.012, '#4a4652'),
  ...line([0.09, 0.42, -0.06], [0.09, R + 0.05, Z.rear], 0.012, '#4a4652'),
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => [0.1, 0.36 + Math.cos(k * 0.785) * 0.11, -0.06 + Math.sin(k * 0.785) * 0.11, 0.025, 0.035, 0.035, '#9a96a2']),
  [0.11, R - 0.1, Z.rear + 0.05, 0.04, 0.1, 0.06, '#4a4652'],
  [-0.27, 1.0, 0.39, 0.04, 0.03, 0.08, '#4a4652'], [0.27, 1.0, 0.39, 0.04, 0.03, 0.08, '#4a4652'],
  ...line([0.18, 0.99, 0.37], [0.04, 0.8, 0.3], 0.008, '#2b2433'),
  [0.16, 1.03, 0.36, 0.05, 0.04, 0.05, '#f2c84b'],
  ...line([0, R + 0.12, Z.rear - 0.25], [0, R + 0.28, Z.rear + 0.05], 0.02, '#2b2433'),
  [0, 0.48, -0.08, 0.06, 0.03, 0.14, '#f2e6d0'],
  [0, 0.86, -0.36, 0.14, 0.11, 0.15, '#2b2433'], [0, 0.82, -0.44, 0.08, 0.05, 0.02, '#ff3b4e'],
  [0, 0.6, 0.12, 0.08, 0.2, 0.08, '#5fd0f5'], [0, 0.72, 0.12, 0.05, 0.04, 0.05, '#ffffff'],
]
const torso = [
  [0, 0, 0, 0.32, 0.2, 0.26, C.shorts],
  [0, 0.16, 0.06, 0.34, 0.16, 0.26, C.jersey], [0, 0.3, 0.16, 0.36, 0.16, 0.26, C.jersey], [0, 0.44, 0.26, 0.4, 0.16, 0.26, C.jersey],
  [0, 0.28, -0.04, 0.3, 0.3, 0.18, C.pack], [0, 0.46, 0.06, 0.3, 0.2, 0.18, C.pack], [0, 0.24, -0.14, 0.2, 0.16, 0.06, '#24786d'],
  ...[-1, 1].flatMap((s) => [
    [s * 0.25, 0.42, 0.34, 0.12, 0.14, 0.14, C.jersey], [s * 0.27, 0.3, 0.42, 0.12, 0.14, 0.14, C.jersey],
    [s * 0.26, 0.18, 0.5, 0.1, 0.14, 0.12, C.skin], [s * 0.24, 0.07, 0.58, 0.1, 0.12, 0.12, C.skin],
  ]),
  [0, 0.66, 0.38, 0.28, 0.26, 0.28, C.skin], [0.07, 0.68, 0.525, 0.05, 0.06, 0.02, '#2b2433'], [-0.07, 0.68, 0.525, 0.05, 0.06, 0.02, '#2b2433'],
  [0, 0.83, 0.37, 0.34, 0.12, 0.36, C.helmet], [0, 0.91, 0.35, 0.22, 0.06, 0.26, C.helmet], [0, 0.85, 0.37, 0.08, 0.14, 0.38, C.frame],
  // Seen from behind: helmet vents, hair, pack straps, reflective strip, pocket zip, jersey stripe
  [-0.08, 0.86, 0.185, 0.05, 0.06, 0.02, '#2b2433'], [0.08, 0.86, 0.185, 0.05, 0.06, 0.02, '#2b2433'], [0, 0.78, 0.18, 0.2, 0.04, 0.02, C.frame],
  [0, 0.6, 0.235, 0.26, 0.1, 0.04, '#3b2a20'],
  [-0.11, 0.4, -0.135, 0.05, 0.32, 0.02, '#1f5f57'], [0.11, 0.4, -0.135, 0.05, 0.32, 0.02, '#1f5f57'],
  [0, 0.34, -0.14, 0.24, 0.04, 0.02, '#eef3f2'], [0, 0.2, -0.175, 0.16, 0.02, 0.02, '#cfd8d6'],
  [0, 0.12, 0.0, 0.36, 0.04, 0.28, C.frame],
  // Jersey seams, number patch, gloves, sunglasses strap, shoulder logos
  [0, 0.3, 0.035, 0.36, 0.015, 0.02, '#e0a52c'], [0, 0.32, -0.12, 0.1, 0.08, 0.01, '#ffffff'], [0, 0.32, -0.125, 0.06, 0.04, 0.01, '#2b2433'],
  [0.24, 0.06, 0.59, 0.12, 0.08, 0.12, '#2b2433'], [-0.24, 0.06, 0.59, 0.12, 0.08, 0.12, '#2b2433'],
  [0, 0.68, 0.2, 0.3, 0.03, 0.03, '#2b2433'], [0.19, 0.46, 0.27, 0.03, 0.06, 0.08, C.frame], [-0.19, 0.46, 0.27, 0.03, 0.06, 0.08, C.frame],
]
/* Standing rider for stops: built around the hips, facing +z. */
const LEG = 0.6
const K = 0.8 // standing size, against the enlarged bike
const standBody = [
  [0, 0.08, 0, 0.32, 0.2, 0.24, C.shorts],
  [0, 0.32, 0, 0.38, 0.32, 0.24, C.jersey], [0, 0.56, 0, 0.42, 0.18, 0.26, C.jersey],
  [0, 0.44, -0.2, 0.32, 0.38, 0.16, C.pack], [0, 0.4, -0.29, 0.22, 0.18, 0.04, '#24786d'],
  // damp patches on the jersey
  [0, 0.42, 0.125, 0.18, 0.2, 0.01, '#d99a1f'], [0.17, 0.5, 0.06, 0.06, 0.14, 0.12, '#d99a1f'], [-0.17, 0.5, 0.06, 0.06, 0.14, 0.12, '#d99a1f'],
]
const standHead = [
  [0, 0.18, 0, 0.36, 0.34, 0.36, C.skin], [0.09, 0.2, 0.185, 0.07, 0.08, 0.02, '#2b2433'], [-0.09, 0.2, 0.185, 0.07, 0.08, 0.02, '#2b2433'],
  [0.12, 0.1, 0.185, 0.08, 0.06, 0.02, '#e0786a'], [-0.12, 0.1, 0.185, 0.08, 0.06, 0.02, '#e0786a'], [0, 0.07, 0.185, 0.08, 0.03, 0.02, '#8a4b3c'],
  [0, 0.4, -0.01, 0.42, 0.14, 0.44, C.helmet], [0, 0.5, -0.02, 0.28, 0.07, 0.32, C.helmet], [0, 0.42, -0.01, 0.1, 0.16, 0.46, C.frame],
]
const arm = [[0, -0.1, 0, 0.14, 0.22, 0.15, C.jersey], [0, -0.3, 0, 0.12, 0.2, 0.13, C.skin]]
const standLeg = [[0, -0.15, 0, 0.17, 0.3, 0.18, C.shorts], [0, -0.42, 0, 0.15, 0.26, 0.16, C.skin], [0, -0.56, 0.05, 0.17, 0.09, 0.26, C.shoe]]
const bottle = [[0, 0, 0, 0.15, 0.26, 0.15, '#5fd0f5'], [0, 0.17, 0, 0.08, 0.08, 0.08, '#ffffff']]
const SWEAT = new THREE.MeshBasicMaterial({ color: '#8fe3ff', transparent: true, opacity: 0.9 })
const STAND = [1.15, 0, -1.0] // where it stands, beside the bike toward the stall (+x)
const COUNTER = [0.31, 0, -1.73] // open ground behind the bike, where the keeper hands over a bottle
const READY = [0.62, 0, 0.3] // beside the bike by the bars, ready to ride on
const thumbL = [[0, -0.44, 0.09, 0.05, 0.12, 0.05, C.skin]]
const SPLASH = new THREE.MeshBasicMaterial({ color: '#bdf0ff', transparent: true, opacity: 0.85 })
const span = (r, a, b) => (r <= a ? 0 : r >= b ? 1 : ease((r - a) / (b - a)))
// Steady walking: eases in and out over the first and last tenth, constant speed in between.
const pace = (r, a, b) => {
  const u = r <= a ? 0 : r >= b ? 1 : (r - a) / (b - a)
  const e = 0.1
  if (u < e) return (u * u) / (2 * e * (1 - e))
  if (u > 1 - e) return 1 - ((1 - u) * (1 - u)) / (2 * e * (1 - e))
  return (u - e / 2) / (1 - e)
}
/* Stall visit, seconds after stepping off. Shared with the keeper and the kid mechanic. */
// Walks run at a normal pace, about 1.6 units a second.
export const VISIT = { walk: [0.35, 1.75], take: 2.8, drink: [3.0, 4.4], pour: [4.5, 5.55], wipe: [5.6, 6.3], thumbs: [6.4, 7.1], back: [8.6, 11.1] }
const ease = (u) => u * u * (3 - 2 * u)

function Stander({ api }) {
  const root = useRef()
  const hips = useRef()
  const head = useRef()
  const armR = useRef()
  const armL = useRef()
  const legs = useRef()
  const drink = useRef()
  const sweat = useRef([])
  const beads = useRef()
  const thumbs = useRef()
  const splash = useRef([])
  const walked = useRef(0)
  const ready = useRef(0)
  api.current = (d, t, rested = 0, dt = 0.016) => {
    const g = root.current
    g.visible = d > 0.12
    if (!g.visible) return
    // Hop off: from the saddle, sideways and down onto the ground, turning to the counter.
    const u = ease(Math.min(1, Math.max(0, (d - 0.12) / 0.88)))
    const r = d >= 1 ? rested : 0
    const V = VISIT
    // Walk up to the counter, then after the thumbs up round to the side of the bike, facing the
    // way ahead with a hand on the bars. Getting back on starts from wherever they stand.
    if (d >= 1) {
      walked.current = pace(r, ...V.walk) * (1 - pace(r, ...V.back))
      ready.current = pace(r, ...V.back)
    } else if (d <= 0.12) walked.current = ready.current = 0
    const w = walked.current
    const rd = ready.current
    const stepping = d >= 1 && ((r > V.walk[0] && r < V.walk[1]) || (r > V.back[0] && r < V.back[1]))
    const bx = STAND[0] + (COUNTER[0] - STAND[0]) * w + (READY[0] - STAND[0]) * rd
    const bz = STAND[2] + (COUNTER[2] - STAND[2]) * w + (READY[2] - STAND[2]) * rd
    g.position.set(
      bx * u,
      (HIP[0] - LEG * K) * (1 - u) + Math.sin(u * Math.PI) * 0.18 + (stepping ? Math.abs(Math.sin(t * 9)) * 0.03 : 0),
      HIP[1] + (bz - HIP[1]) * u,
    )
    const heading = (Math.PI / 2) * u - (Math.PI / 2) * rd // faces the stall and the keeper, then the way ahead
    const walkOut = span(r, V.walk[0] - 0.1, V.walk[0] + 0.1) * (1 - span(r, V.walk[1] - 0.1, V.walk[1] + 0.15))
    const walkBack = span(r, V.back[0] - 0.15, V.back[0] + 0.1) * (1 - span(r, V.back[1] - 0.1, V.back[1] + 0.2))
    g.rotation.y = heading + (4.0 - heading) * walkOut + (0.09 - heading) * walkBack
    const swing = stepping ? Math.sin(t * 9) * 0.45 : 0
    legs.current.children.forEach((l, i) => (l.rotation.x = (1 - u) * -1.1 * (i ? 1 : 0.9) + swing * (i ? 1 : -1)))
    // Bottle: handed over by the keeper, drunk, then poured over the head.
    // Drinks once; on the way back the bottle goes into the bike's bottle cage.
    drink.current.visible = r > V.take && r < V.back[1] - 0.1
    const reach = span(r, 2.45, 2.7) * (1 - span(r, 2.85, 3.05))
    const sip = span(r, V.drink[0], V.drink[0] + 0.4) * (1 - span(r, V.drink[1] - 0.3, V.drink[1]))
    const pour = span(r, V.pour[0], V.pour[0] + 0.3) * (1 - span(r, V.pour[1] - 0.25, V.pour[1]))
    const s = sip
    armR.current.rotation.x = -0.1 - 1.35 * reach - 2.55 * s - 3.0 * pour - swing * (1 - reach)
    armR.current.rotation.z = 0.25 * s + 0.4 * pour
    drink.current.rotation.x = 2.7 * s + 3.1 * pour
    // Wipe the brow, and later give a thumbs up.
    const wipe = r > V.wipe[0] && r < V.wipe[1] ? Math.sin(((r - V.wipe[0]) / (V.wipe[1] - V.wipe[0])) * Math.PI) : 0
    const up = span(r, V.thumbs[0], V.thumbs[0] + 0.25) * (1 - span(r, V.thumbs[1] - 0.2, V.thumbs[1]))
    thumbs.current.visible = up > 0.5
    const bars = rd * (1 - walkBack) // hand resting on the handlebar
    armL.current.rotation.x = -2.5 * wipe - 2.7 * up + Math.sin(t * 1.3) * 0.04 + swing - 0.85 * bars
    armL.current.rotation.z = -0.55 * wipe + Math.sin(t * 9) * 0.12 * wipe - 0.15 * up - 0.45 * bars
    // Water splashing off the head while pouring
    splash.current.forEach((m, k) => {
      const on = r > V.pour[0] + 0.25 && r < V.pour[1] - 0.1
      m.visible = on
      if (!on) return
      const life = ((r - V.pour[0]) * 1.7 + k / splash.current.length) % 1
      const a = k * 2.4
      m.position.set(Math.cos(a) * (0.12 + life * 0.45), 1.22 - life * 1.0 - life * life * 0.5, Math.sin(a) * (0.12 + life * 0.45) + 0.05)
      m.scale.setScalar(1 - life * 0.6)
    })
    // Out of breath: quick rise and fall of the chest, easing as they recover. The pour cools them down.
    const cool = span(r, V.pour[0] + 0.5, V.pour[1])
    const puff = Math.max(0.3, 1 - rested / 14) * u * (1 - 0.6 * cool)
    sweat.current.forEach((m, i) => {
      const life = (t * (0.55 + (i % 3) * 0.12) + i * 0.37) % 1
      const side = i % 2 ? 1 : -1
      m.visible = u > 0.6 && cool < 0.5
      m.position.set(side * (0.17 + (i % 3) * 0.03), 0.3 - life * 0.9 - life * life * 0.6, 0.12 + (i % 4) * 0.02 - life * 0.05)
      m.scale.setScalar(life < 0.12 ? life / 0.12 : 1 - Math.max(0, life - 0.75) * 4)
    })
    beads.current.visible = u > 0.6 && cool < 0.5
    head.current.rotation.x = -0.42 * s + 0.25 * pour
    hips.current.position.y = LEG + Math.abs(Math.sin(t * 4.2)) * 0.03 * puff
    hips.current.scale.set(1 + Math.sin(t * 8.4) * 0.025 * puff, 1, 1 + Math.sin(t * 8.4) * 0.03 * puff)
    hips.current.rotation.x = -0.05 * s
  }
  return (
    <group ref={root} visible={false} name="stander">
      <group scale={K}>
      <group ref={legs} position-y={LEG}>
        <group position-x={0.1}><Vox boxes={standLeg} /></group>
        <group position-x={-0.1}><Vox boxes={standLeg} /></group>
      </group>
      <group ref={hips} position-y={LEG}>
        <Vox boxes={standBody} />
        <group ref={head} position={[0, 0.68, 0.02]}>
          <Vox boxes={standHead} />
          {/* Beads on the forehead, and drops running down and falling */}
          <group ref={beads}>
            {[[-0.11, 0.3], [0.04, 0.32], [0.13, 0.27]].map(([x, y]) => (
              <mesh key={x} position={[x, y, 0.19]} material={SWEAT}><boxGeometry args={[0.045, 0.06, 0.03]} /></mesh>
            ))}
          </group>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} ref={(el) => (sweat.current[i] = el)} material={SWEAT} visible={false}><boxGeometry args={[0.05, 0.075, 0.05]} /></mesh>
          ))}
        </group>
        <group ref={armR} position={[0.27, 0.6, 0.02]}>
          <Vox boxes={arm} />
          <group ref={drink} position={[0, -0.42, 0.06]}><Vox boxes={bottle} /></group>
        </group>
        <group ref={armL} position={[-0.27, 0.6, 0.02]}>
          <Vox boxes={arm} />
          <group ref={thumbs} visible={false}><Vox boxes={thumbL} /></group>
        </group>
        {Array.from({ length: 10 }, (_, k) => (
          <mesh key={k} ref={(el) => (splash.current[k] = el)} material={SPLASH} visible={false}><boxGeometry args={[0.06, 0.09, 0.06]} /></mesh>
        ))}
      </group>
      </group>
    </group>
  )
}

const limb = (w, l, c) => voxGeo([[0, 0, 0, w, l, w, c]])
const G = {
  thigh: limb(0.16, THIGH, C.shorts),
  shin: voxGeo([[0, -0.04, 0, 0.12, SHIN - 0.1, 0.12, C.skin], [0, SHIN / 2 - 0.06, 0, 0.13, 0.12, 0.13, '#f7f3ea']]),
  foot: voxGeo([[0, 0, 0, 0.12, 0.08, 0.24, C.shoe]]),
  crank: limb(0.05, CRANK, C.metal),
}

function Leg({ x, phase, api }) {
  const [thigh, shin, foot, crank] = [useRef(), useRef(), useRef(), useRef()]
  api.push((angle) => {
    if (!thigh.current) return
    const a = angle + phase
    const fy = BB[0] + Math.cos(a) * CRANK
    const fz = BB[1] + Math.sin(a) * CRANK
    const ay = fy + 0.07
    // Two-bone IK in the YZ plane, knee pointing forward.
    const dy = ay - HIP[0]
    const dz = fz - HIP[1]
    const d = Math.min(Math.hypot(dy, dz), THIGH + SHIN - 0.002)
    const along = (THIGH * THIGH - SHIN * SHIN + d * d) / (2 * d)
    const out = Math.sqrt(Math.max(0, THIGH * THIGH - along * along))
    const ky = HIP[0] + (dy / d) * along + (dz / d) * out
    const kz = HIP[1] + (dz / d) * along - (dy / d) * out
    const set = (m, px, y0, z0, y1, z1) => {
      m.position.set(px, (y0 + y1) / 2, (z0 + z1) / 2)
      m.rotation.x = Math.atan2(z1 - z0, y1 - y0)
    }
    set(thigh.current, x, HIP[0], HIP[1], ky, kz)
    set(shin.current, x, ky, kz, ay, fz)
    foot.current.position.set(x, fy + 0.04, fz + 0.05)
    set(crank.current, x * 0.75, BB[0], BB[1], fy, fz)
  })
  const mat = modelMat(0.1)
  return (
    <>
      <mesh ref={thigh} geometry={G.thigh} material={mat} castShadow />
      <mesh ref={shin} geometry={G.shin} material={mat} castShadow />
      <mesh ref={foot} geometry={G.foot} material={mat} castShadow />
      <mesh ref={crank} geometry={G.crank} material={mat} />
    </>
  )
}

export default function Cyclist() {
  const [front, rear, body, bank, rider, stand, kick] = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef(), useRef()]
  const stander = useRef()
  const off = useRef(0)
  const susp = useRef(makeSuspension())
  const rested = useRef(0)
  const api = useMemo(() => [], [])
  api.length = 0
  useFrame(({ clock }, dt) => {
    // Parked at a stall and not moving: get off and have a drink.
    const parked = getWorld() === 'cycle' && ride.park.k > 0.985 && Math.abs(ride.speed) < 0.6
    off.current = THREE.MathUtils.clamp(off.current + (parked ? dt : -dt * 1.6) * 1.4, 0, 1)
    const d = off.current
    rider.current.visible = d < 0.12
    rested.current = d >= 1 ? rested.current + dt : 0
    stander.current(d, clock.elapsedTime, rested.current, dt)
    if (getWorld() === 'cycle') ride.rest = parked && d >= 1 ? rested.current : -1
    front.current.scale.setScalar(1 + (getWorld() === 'cycle' ? ride.tyre ?? 0 : 0))
    kick.current.visible = d > 0.05
    stand.current.rotation.z = THREE.MathUtils.damp(stand.current.rotation.z, d > 0.05 ? -0.12 : 0, 6, dt)
    bank.current.rotation.x = suspension(susp.current, Math.min(dt, 0.05), { gain: 0.004, max: 0.06 }) * (1 - Math.min(d, 1))
    const roll = ride.dist / (R * SCALE)
    front.current.rotation.x = roll
    rear.current.rotation.x = roll
    api.forEach((fn) => fn(roll * 0.45))
    bank.current.rotation.z = THREE.MathUtils.damp(bank.current.rotation.z, d > 0 ? 0 : THREE.MathUtils.clamp(ride.turn * 3.4, -0.3, 0.3), 5, dt)
    body.current.rotation.x = THREE.MathUtils.damp(body.current.rotation.x, Math.min(Math.abs(ride.speed) / 14, 1) * 0.14, 5, dt)
    body.current.position.y = HIP[0] + Math.sin(clock.elapsedTime * 2) * 0.008
  })
  return (
    <group scale={SCALE} ref={bank}>
      {/* Bike leans onto its kickstand when parked */}
      <group ref={stand}>
        <group ref={rear} position={[0, R, Z.rear]}><Vox boxes={wheel} /></group>
        <group ref={front} position={[0, R, Z.front]}><Vox boxes={wheel} /></group>
        <Vox boxes={frame} />
        <Glow p={[0, 0.96, 0.46]} s={[0.1, 0.1, 0.08]} c="#fff1b8" />
        <Glow p={[0, 0.8, -0.36]} s={[0.1, 0.07, 0.04]} c="#ff3b4e" />
        {/* after dark: lamp beam, a pool of light ahead, and a red glow behind */}
        <Beam position={[0, 0.95, 0.5]} length={2.2} radius={0.42} opacity={0.32} darkOnly />
        <Halo p={[0, 0.96, 0.47]} s={[0.24, 0.24, 0.16]} c="#fff1b8" max={0.7} />
        <Halo p={[0, 0.8, -0.37]} s={[0.22, 0.18, 0.1]} c="#ff3b4e" max={0.8} />
        <LightPool p={[0, 0.03, 2.1]} s={[1.9, 3]} c="#ffe2a0" max={0.45} />
        <LightPool p={[0, 0.03, -0.75]} s={[0.9, 0.8]} c="#ff3b4e" max={0.35} />
        <group ref={kick} visible={false}><Vox boxes={line([-0.14, 0.34, -0.12], [-0.3, 0.02, -0.22], 0.025, C.metal)} /></group>
      </group>
      <group ref={rider}>
        <Leg x={0.13} phase={0} api={api} />
        <Leg x={-0.13} phase={Math.PI} api={api} />
        <group ref={body} position={[0, HIP[0], HIP[1]]}><Vox boxes={torso} /></group>
      </group>
      <Stander api={stander} />
    </group>
  )
}
