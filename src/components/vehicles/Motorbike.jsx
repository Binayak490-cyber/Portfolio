import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ride } from '../../lib/ride.js'
import { getWorld } from '../../lib/world.js'
import { voxLine, voxProfile, wheelBoxes } from '../voxel/blocks.jsx'
import { Beam, Glow, Halo, LightPool, Vox } from './parts.jsx'
import { makeSuspension, suspension } from './suspension.js'

/* Block sport bike. Faces +Z, tyres touch y = 0. */
const SCALE = 1.2
const WR = 0.44
const REAR = -0.76
const FRONT = 0.84
const C = { body: '#b9272b', panel: '#dc3d34', trim: '#f3ede0', tyre: '#242128', metal: '#8f949c', suit: '#343a46', accent: '#f3ede0' }
const wheel = (w) => wheelBoxes(WR, w, { tyre: C.tyre, rim: '#c9ced6', hub: C.metal, spokes: 5 })
const rearWheel = wheel(0.28)
const frontWheel = wheel(0.22)
const line = (a, b, r, c) => voxLine(a, b, r, c, 0.085)
const seated = [
  ...[-1, 1].flatMap((s) => [
    ...line([s * 0.12, 0.96, -0.36], [s * 0.26, 0.8, 0.1], 0.1, C.suit),
    ...line([s * 0.26, 0.8, 0.1], [s * 0.25, 0.46, -0.2], 0.07, C.suit),
    [s * 0.26, 0.4, -0.14, 0.13, 0.12, 0.28, C.tyre],
    ...line([s * 0.24, 1.34, 0.02], [s * 0.36, 1.12, 0.22], 0.07, C.suit),
    ...line([s * 0.36, 1.12, 0.22], [s * 0.33, 1.05, 0.42], 0.06, C.suit),
  ]),
  [0, 0.98, -0.36, 0.38, 0.17, 0.26, C.suit], [0, 1.1, -0.24, 0.4, 0.17, 0.28, C.suit], [0, 1.23, -0.12, 0.44, 0.17, 0.28, C.suit], [0, 1.35, 0.0, 0.46, 0.15, 0.26, C.suit],
  [0, 1.24, -0.28, 0.1, 0.34, 0.1, C.accent],
  [0, 1.56, 0.16, 0.34, 0.32, 0.36, C.accent], [0, 1.55, 0.34, 0.28, 0.13, 0.06, '#23252d'], [0, 1.74, 0.14, 0.24, 0.06, 0.26, C.panel],
  // Seen from behind: helmet stripe and vent, collar, jacket panel with stripes and a back protector
  [0, 1.6, -0.025, 0.09, 0.3, 0.03, C.panel], [0, 1.68, -0.02, 0.22, 0.05, 0.02, '#23252d'], [0, 1.43, -0.06, 0.3, 0.07, 0.12, '#1e2128'],
  [0, 1.16, -0.4, 0.34, 0.36, 0.04, '#2a2f39'], [-0.12, 1.16, -0.425, 0.04, 0.34, 0.02, C.panel], [0.12, 1.16, -0.425, 0.04, 0.34, 0.02, C.panel],
  [0, 1.24, -0.43, 0.14, 0.06, 0.02, '#f3ede0'], [0, 1.06, -0.43, 0.2, 0.05, 0.02, '#4b5260'],
  [-0.22, 1.38, -0.08, 0.13, 0.11, 0.2, C.panel], [0.22, 1.38, -0.08, 0.13, 0.11, 0.2, C.panel],
  [-0.06, 0.92, -0.52, 0.11, 0.12, 0.1, '#1e2128'], [0.06, 0.92, -0.52, 0.11, 0.12, 0.1, '#1e2128'],
  ...[-1, 1].flatMap((s) => [
    [s * 0.33, 1.04, 0.44, 0.1, 0.1, 0.11, '#1e2128'], // gloves
    [s * 0.26, 0.48, -0.26, 0.14, 0.2, 0.14, '#1e2128'], [s * 0.26, 0.6, -0.24, 0.15, 0.04, 0.15, C.panel], // boots
  ]),
]
const bike = [
  ...voxProfile([[-0.5, 0.42], [0.36, 0.3], [0.5, 0.62], [0.34, 0.86], [-0.2, 0.74], [-0.46, 0.66]], 0.36, C.body, 0.085),
  ...voxProfile([[0.1, 0.7], [0.66, 0.6], [0.88, 0.86], [0.6, 1.1], [0.28, 0.98]], 0.42, C.panel, 0.085),
  ...voxProfile([[-0.2, 0.76], [-0.5, 0.78], [-1.04, 1.04], [-1.0, 0.88], [-0.5, 0.58]], 0.26, C.panel, 0.085),
  [0, 0.74, -0.3, 0.3, 0.09, 0.5, C.tyre], [0, 1.16, 0.62, 0.28, 0.17, 0.09, '#a9dcf0'], [0, 1.08, 0.7, 0.28, 0.1, 0.09, '#a9dcf0'],
  ...[-1, 1].flatMap((s) => [
    ...line([s * 0.17, WR, FRONT], [s * 0.15, 0.95, 0.5], 0.04, C.metal),
    ...line([s * 0.19, WR, REAR], [s * 0.16, 0.46, -0.1], 0.04, C.metal),
    [s * 0.24, 1.02, 0.46, 0.28, 0.07, 0.07, C.tyre],
    [s * 0.24, 0.42, -0.5, 0.13, 0.13, 0.8, C.metal], [s * 0.215, 0.58, 0.04, 0.02, 0.09, 0.7, C.trim],
  ]),
  ...[-1, 1].flatMap((s) => [
    [s * 0.24, 0.42, -0.93, 0.11, 0.11, 0.05, '#3a3a40'], // exhaust tips
    [s * 0.16, 0.98, -1.02, 0.07, 0.06, 0.05, '#ff9a1f'], // indicators
  ]),
  // Tail: hugger over the tyre, number plate, grab rail
  [0, 0.9, -0.78, 0.2, 0.05, 0.42, C.body], [0, 0.78, -1.07, 0.24, 0.16, 0.03, '#f3ede0'], [0, 0.8, -1.085, 0.16, 0.03, 0.01, '#23252d'], [0, 0.75, -1.085, 0.12, 0.03, 0.01, '#23252d'],
  [0, 1.06, -0.82, 0.26, 0.04, 0.05, C.metal],
  // Fairing vents, number board, radiator, engine fins, chain, mirrors, disc brakes, fork guards
  ...[0.66, 0.74, 0.82].flatMap((y) => [[-0.215, y, 0.5, 0.01, 0.03, 0.2, '#23252d'], [0.215, y, 0.5, 0.01, 0.03, 0.2, '#23252d']]),
  [0, 0.92, 0.92, 0.2, 0.12, 0.02, '#f3ede0'], [0, 0.92, 0.93, 0.08, 0.06, 0.01, '#23252d'],
  [0, 0.58, 0.36, 0.3, 0.2, 0.04, '#2a2d35'], ...[0.52, 0.56, 0.6, 0.64].map((y) => [0, y, 0.385, 0.28, 0.012, 0.01, '#6b6f78']),
  ...[0.4, 0.46, 0.52].flatMap((y) => [[-0.19, y, 0.02, 0.02, 0.03, 0.3, '#5f636c'], [0.19, y, 0.02, 0.02, 0.03, 0.3, '#5f636c']]),
  ...voxLine([0.21, WR, REAR], [0.21, 0.44, -0.08], 0.012, '#4a4652', 0.03),
  ...[-1, 1].flatMap((s) => [[s * 0.33, 1.2, 0.52, 0.12, 0.08, 0.03, '#23252d'], [s * 0.3, 1.14, 0.52, 0.02, 0.1, 0.02, '#5f636c']]),
  [0.18, WR, FRONT, 0.02, 0.22, 0.22, '#9ca0a8'], [0.2, WR, REAR, 0.02, 0.2, 0.2, '#9ca0a8'],
  [-0.17, 0.62, 0.7, 0.05, 0.16, 0.05, '#23252d'], [0.17, 0.62, 0.7, 0.05, 0.16, 0.05, '#23252d'],
  [0, 1.02, -0.05, 0.36, 0.02, 0.12, C.panel], [0, 1.03, 0.2, 0.12, 0.02, 0.1, '#f3ede0'],
]

/* ---------- standing rider and his thought cloud ---------- */

const LEG = 0.78
const STAND_X = -1.15 // on the bike's right (-x), the side the detour leaves from
const SEAT_HIP = 0.98
const standLeg = [[0, -0.22, 0, 0.17, 0.44, 0.18, C.suit], [0, -0.58, 0, 0.15, 0.3, 0.17, C.suit], [0, -0.73, 0.04, 0.17, 0.12, 0.28, '#1e2128'], [0, -0.66, 0.02, 0.18, 0.04, 0.2, C.panel]]
const standBody = [
  [0, 0.1, 0, 0.36, 0.2, 0.24, C.suit],
  [0, 0.36, 0, 0.44, 0.34, 0.28, C.suit], [0, 0.6, 0, 0.5, 0.18, 0.3, C.suit],
  [-0.12, 0.42, 0.145, 0.04, 0.36, 0.02, C.panel], [0.12, 0.42, 0.145, 0.04, 0.36, 0.02, C.panel],
  [0, 0.42, -0.15, 0.36, 0.36, 0.04, '#2a2f39'], [-0.22, 0.64, 0, 0.14, 0.12, 0.3, C.panel], [0.22, 0.64, 0, 0.14, 0.12, 0.3, C.panel],
  [0, 0.72, 0, 0.3, 0.06, 0.2, '#1e2128'],
]
const standHead = [
  [0, 0.18, 0, 0.38, 0.36, 0.4, C.accent], [0, 0.17, 0.2, 0.3, 0.14, 0.03, '#23252d'], [0, 0.18, 0.215, 0.22, 0.04, 0.01, '#5a6a8a'],
  [0, 0.37, 0, 0.1, 0.03, 0.42, C.panel], [0, 0.18, -0.2, 0.1, 0.3, 0.02, C.panel], [0, 0.02, 0.06, 0.3, 0.06, 0.3, '#1e2128'],
]
const standArm = [[0, -0.12, 0, 0.14, 0.26, 0.15, C.suit], [0, -0.32, 0, 0.12, 0.18, 0.13, C.suit], [0, -0.46, 0, 0.13, 0.12, 0.14, '#1e2128'], [0, -0.57, 0.02, 0.05, 0.12, 0.05, '#1e2128']]

/** Pixel thought cloud with a symbol: '?!', '...', or a lightbulb. */
function cloudTexture(kind) {
  const W = 48
  const H = 36
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  const blobs = [[14, 20, 10], [24, 14, 11], [35, 19, 10], [24, 24, 10], [11, 26, 6], [37, 26, 6]]
  const inside = (px, py) => blobs.some(([bx, by, br]) => (px - bx) ** 2 + (py - by) ** 2 <= br * br)
  for (let py = 0; py < H; py++)
    for (let px = 0; px < W; px++) {
      if (!inside(px + 0.5, py + 0.5)) continue
      const edge = !inside(px - 0.5, py + 0.5) || !inside(px + 1.5, py + 0.5) || !inside(px + 0.5, py - 0.5) || !inside(px + 0.5, py + 1.5)
      x.fillStyle = edge ? '#2a1b45' : py > 27 ? '#dde0ec' : py < 9 ? '#ffffff' : '#f4f5fa'
      x.fillRect(px, py, 1, 1)
    }
  // Glyphs drawn at 2x so every stroke is two pixels thick, with a dark outline around them.
  const glyph = (rows, ox, oy, col, k = 2) => {
    const cells = []
    rows.forEach((row, ry) => [...row].forEach((ch, rx) => ch !== '.' && cells.push([ox + rx * k, oy + ry * k, ch])))
    x.fillStyle = '#2a1b45'
    for (const [px, py] of cells) x.fillRect(px - 1, py - 1, k + 2, k + 2)
    for (const [px, py, ch] of cells) {
      x.fillStyle = ch === 'w' ? '#fffbe0' : ch === 'o' ? '#5a5660' : col
      x.fillRect(px, py, k, k)
    }
  }
  const Q = ['.XXX.', 'X...X', '....X', '..XX.', '..X..', '.....', '..X..']
  if (kind === 'what') {
    glyph(Q, 11, 9, '#e8392f')
    glyph(['X', 'X', 'X', 'X', 'X', '.', 'X'], 25, 9, '#e8392f')
    glyph(Q, 30, 9, '#2f6fd0')
  } else if (kind === 'doubt') {
    glyph(['X.X.X'], 13, 17, '#4a4652', 4)
  } else {
    glyph(['.XXX.', 'XwXXX', 'XwXXX', 'XXXXX', '.XXX.', '.ooo.', '..o..'], 19, 10, '#ffd23f')
    x.fillStyle = '#ff9a1f'
    for (const [px, py, w, h] of [[13, 14, 3, 2], [32, 14, 3, 2], [15, 9, 2, 2], [31, 9, 2, 2]]) x.fillRect(px, py, w, h)
  }
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
const DETOUR_YAW = -0.95 // turn to face the detour: forward and to the right
const ease = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u))
const span = (r, a, b) => ease((r - a) / (b - a))

function ThinkingRider({ api }) {
  const root = useRef()
  const body = useRef()
  const head = useRef()
  const armR = useRef()
  const armL = useRef()
  const legs = useRef()
  const cloud = useRef()
  const puffs = useRef()
  const faces = useRef()
  const tex = useMemo(() => ({ what: cloudTexture('what'), doubt: cloudTexture('doubt'), idea: cloudTexture('idea') }), [])
  const q = useMemo(() => new THREE.Quaternion(), [])

  api.current = (d, r, t, camera) => {
    const g = root.current
    g.visible = d > 0.12
    if (!g.visible) return
    // 1. Swing off the bike and stand beside it.
    const u = ease((d - 0.12) / 0.88)
    g.position.set(STAND_X * u, (SEAT_HIP - LEG) * (1 - u) + Math.sin(u * Math.PI) * 0.25, -0.15)
    legs.current.children.forEach((l, i) => (l.rotation.x = (1 - u) * -1.15 * (i ? 1 : 0.85)))

    const confused = r < 1.9
    const doubt = r >= 1.9 && r < 3.7
    const idea = r >= 3.7 && r < 4.9
    const point = span(r, 4.9, 5.4)
    // 2. Scratch the helmet. 3. Tap the chin and look both ways. 4. Lightbulb hop. 5. Point right.
    const scratch = span(r, 0.1, 0.4) * (1 - span(r, 1.7, 1.95))
    const chin = span(r, 1.9, 2.2) * (1 - span(r, 3.5, 3.75))
    armR.current.rotation.x = -2.9 * scratch - 2.1 * chin - 1.68 * point // arm raised straight out in front
    armR.current.rotation.z = Math.sin(t * 16) * 0.18 * scratch + 0.12 * point
    armR.current.position.y = 0.62 + Math.sin(t * 16) * 0.015 * scratch
    const hop = idea ? Math.max(0, Math.sin(((r - 3.7) / 0.45) * Math.PI)) * (r < 4.15 ? 1 : 0) : 0
    armL.current.rotation.x = idea ? -1.2 * Math.min(1, (r - 3.7) * 4) * (1 - span(r, 4.6, 4.9)) : Math.sin(t * 1.3) * 0.04
    armL.current.rotation.z = 0.35 * (idea ? 1 : 0)
    body.current.position.y = LEG + hop * 0.18
    body.current.rotation.y = DETOUR_YAW * point
    head.current.rotation.y = doubt ? Math.sin((r - 1.9) * 2.6) * 0.75 * span(r, 1.9, 2.2) - 0.35 * span(r, 3.2, 3.7) : 0
    head.current.rotation.x = confused ? 0.12 * scratch : doubt ? 0.15 : 0
    legs.current.rotation.y = DETOUR_YAW * 0.8 * point
    legs.current.position.y = LEG + hop * 0.18

    // Thought cloud: pops between states, then pops away when he points.
    const show = d >= 0.999 && r > 0.25 && r < 5.0
    cloud.current.visible = show
    puffs.current.visible = show
    if (show) {
      const kind = confused ? 'what' : doubt ? 'doubt' : 'idea'
      const m = cloud.current.material
      if (m.map !== tex[kind]) {
        m.map = tex[kind]
        m.needsUpdate = true
        faces.current.since = r
      }
      const since = r - (faces.current.since ?? r)
      const pop = since < 0.2 ? 0.6 + since * 2.6 : 1 + Math.max(0, 0.12 - (since - 0.2)) // little overshoot
      const out = 1 - span(r, 4.75, 5.0)
      cloud.current.scale.setScalar(Math.min(pop, 1.12) * out * (r < 0.55 ? span(r, 0.25, 0.55) : 1))
      cloud.current.position.y = 3.9 + Math.sin(t * 2) * 0.05
      puffs.current.children.forEach((p, k) => p.scale.setScalar(out * span(r, 0.25 + k * 0.08, 0.35 + k * 0.08)))
    }
    // Billboards face the camera
    for (const b of [cloud.current, ...puffs.current.children]) {
      b.parent.getWorldQuaternion(q)
      b.quaternion.copy(q.invert().multiply(camera.quaternion))
    }
  }

  const puffMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f2f3f8', depthTest: false, transparent: true }), [])
  const rimMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#2a1b45', depthTest: false, transparent: true }), [])
  return (
    <group ref={root} visible={false}>
      <group ref={faces} scale={1.15}>
        <group ref={legs} position-y={LEG}>
          <group position-x={0.11}><Vox boxes={standLeg} /></group>
          <group position-x={-0.11}><Vox boxes={standLeg} /></group>
        </group>
        <group ref={body} position-y={LEG}>
          <Vox boxes={standBody} />
          <group ref={head} position={[0, 0.76, 0.02]}><Vox boxes={standHead} /></group>
          <group ref={armR} position={[-0.32, 0.62, 0.02]}><Vox boxes={standArm} /></group>
          <group ref={armL} position={[0.32, 0.62, 0.02]}><Vox boxes={standArm} /></group>
        </group>
      </group>
      <group ref={puffs}>
        {[[0.2, 2.25, 0.14], [0.45, 2.6, 0.2], [0.75, 3.0, 0.27]].map(([px, py, sz], k) => (
          <group key={k} position={[px, py, 0]}>
            <mesh material={rimMat} renderOrder={20}><planeGeometry args={[sz + 0.05, sz + 0.05]} /></mesh>
            <mesh material={puffMat} renderOrder={21} position-z={0.001}><planeGeometry args={[sz, sz]} /></mesh>
          </group>
        ))}
      </group>
      <mesh ref={cloud} position={[1.55, 3.9, 0]} renderOrder={22} visible={false}>
        <planeGeometry args={[3.2, 2.4]} />
        <meshBasicMaterial transparent depthTest={false} map={tex.what} />
      </mesh>
    </group>
  )
}

export default function Motorbike() {
  const [front, rear, lean, brake, rider] = [useRef(), useRef(), useRef(), useRef(), useRef()]
  const thinker = useRef()
  const off = useRef(0)
  const rested = useRef(0)
  const susp = useRef(makeSuspension())
  useFrame(({ clock, camera }, dt) => {
    // At a road closure, once stopped: get off, think it over, point to the detour.
    const parked = getWorld() === 'bike' && ride.park.k > 0.985 && Math.abs(ride.speed) < 0.6
    off.current = THREE.MathUtils.clamp(off.current + (parked ? dt * 1.4 : -dt * 2.2), 0, 1)
    const d = off.current
    rested.current = d >= 1 ? rested.current + dt : 0
    rider.current.visible = d < 0.12
    thinker.current(d, rested.current, clock.elapsedTime, camera)
    lean.current.rotation.x = suspension(susp.current, Math.min(dt, 0.05), { gain: 0.003, max: 0.06 })
    const roll = ride.dist / (WR * SCALE)
    front.current.rotation.x = roll
    rear.current.rotation.x = roll
    // Brake light: full red while held at a stop, or whenever slowing into one.
    const slow = 1 - Math.min(Math.abs(ride.speed) / 6, 1)
    const b = ride.park.k * (0.35 + 0.65 * slow)
    brake.current.children.forEach((m, i) => (m.material.opacity = b * [0.95, 0.3, 0.1][i]))
    // Banks hard into bends, pivoting on the contact patch.
    lean.current.rotation.z = THREE.MathUtils.damp(lean.current.rotation.z, d > 0.05 ? 0.1 : THREE.MathUtils.clamp(ride.turn * 6, -0.72, 0.72), 5, dt)
  })
  return (
    <group scale={SCALE}>
    <ThinkingRider api={thinker} />
    <group ref={lean}>
      <group ref={rider}><Vox boxes={seated} /></group>
      <group ref={rear} position={[0, WR, REAR]}><Vox boxes={rearWheel} /></group>
      <group ref={front} position={[0, WR, FRONT]}><Vox boxes={frontWheel} /></group>
      <Vox boxes={bike} />
      <Glow p={[0, 0.82, 0.88]} s={[0.26, 0.1, 0.06]} c="#fff6cf" />
      <Glow p={[0, 0.97, -1.06]} s={[0.22, 0.1, 0.05]} c="#e8223c" />
      <group ref={brake} position={[0, 0.95, -1.1]}>
        {[0.28, 0.5, 0.85].map((r) => (
          <mesh key={r} scale={[r * 1.4, r * 0.8, r * 0.6]}>
            <boxGeometry />
            <meshBasicMaterial color="#ff1430" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
        ))}
      </group>
      <Beam position={[0, 0.82, 0.9]} opacity={0.16} />
      {/* after dark */}
      <Halo p={[0, 0.82, 0.89]} s={[0.5, 0.26, 0.14]} c="#fff6cf" max={0.6} />
      <Halo p={[0, 0.97, -1.08]} s={[0.44, 0.24, 0.12]} c="#e8223c" max={0.8} />
      <LightPool p={[0, 0.03, 3.1]} s={[2.4, 4.2]} c="#ffe2a0" max={0.5} />
      <LightPool p={[0, 0.03, -1.6]} s={[1.3, 1.1]} c="#ff2a3e" max={0.35} />
    </group>
    </group>
  )
}
