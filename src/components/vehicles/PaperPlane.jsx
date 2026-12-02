import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ride } from '../../lib/ride.js'
import { FOLD, KEEL } from '../../lib/parking.js'
import { HOVER } from '../../lib/vehicles.js'
import { VIEW } from '../../lib/camera.js'
import { Halo, Vox } from './parts.jsx'
import { getWorld } from '../../lib/world.js'

/* Faces +Z. Hovers HOVER units up the surface normal. To use a .glb, replace the
 * children of <group ref={glide}>. */
/* Stepped paper: rows of blocks widening toward the tail, with a folded keel. */
const S = 0.12
const body = (() => {
  const b = []
  for (let k = 0; k <= 17; k++) {
    const z = 1.2 - k * S
    const half = Math.round((k / 17) * 7.4) // blocks either side
    for (let i = -half; i <= half; i++) {
      const a = Math.abs(i)
      if (k > 14 && a > half - (k - 14)) continue // clipped wing tips
      const y = a === 0 ? -0.02 : Math.min(0.15, 0.03 + a * 0.022)
      const c = a >= half - 1 && k > 5 ? '#e8453c' : a === 0 ? '#b9c4e6' : a === 2 ? '#dfe5f6' : (i + k) % 2 ? '#ffffff' : '#f5f5fb'
      b.push([i * S, y, z, S, 0.07, S, c])
    }
    const deep = Math.round((k / 17) * 3)
    for (let q = 1; q <= deep; q++) b.push([0, -0.05 - q * 0.1, z, S * 0.8, 0.1, S, q % 2 ? '#c9d3ee' : '#b7c3e6'])
  }
  // Folded centre ridge and tail flaps
  for (let k = 0; k < 16; k++) b.push([0, 0.025, 1.12 - k * S, S * 0.5, 0.05, S, '#aeb9df'])
  for (const sx of [-4, -3, 3, 4]) b.push([sx * S, 0.17, 1.2 - 17 * S, S, 0.05, S, '#e8453c'])
  return b
})()

const shadeTex = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.75)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
})()

export default function PaperPlane() {
  const glide = useRef()
  const trail = useRef()
  const shade = useRef()
  const sway = useRef({ bank: 0, pitch: 0 })
  useFrame(({ clock }, dt) => {
    const e = clock.elapsedTime
    const v = THREE.MathUtils.clamp(ride.speed / 30, -1, 1)
    const g = glide.current
    const s = sway.current
    const above = getWorld() === 'plane' ? ride.park.above : 9
    // Air under the wings: all motion fades out on the way down and is exactly zero at rest.
    const air = THREE.MathUtils.smoothstep(above, 0.02, 2.2)
    const bank = Math.sin(e * 0.9) * 0.08 + Math.sin(e * 0.53) * 0.04 + THREE.MathUtils.clamp(ride.turn * 7, -0.6, 0.6)
    s.bank = THREE.MathUtils.damp(s.bank, bank, 3, dt)
    s.pitch = THREE.MathUtils.damp(s.pitch, Math.sin(e * 1.3 + 1.2) * 0.025, 3, dt)
    g.position.y = HOVER + (Math.sin(e * 1.3) * 0.08 + Math.sin(e * 2.1) * 0.025) * air
    g.rotation.set(s.pitch * air, Math.sin(e * 0.7) * 0.05 * air, s.bank * air)
    // The keel touches first, then folds flat under the plane as it settles.
    g.scale.set(1.15, 1.15 * THREE.MathUtils.clamp((above + KEEL * FOLD) / KEEL, FOLD, 1), 1.15)
    trail.current.scale.z = THREE.MathUtils.damp(trail.current.scale.z, (0.25 + Math.abs(v) * 1.6) * air, 5, dt) || 0.0001
    trail.current.visible = air > 0.02
    shade.current.position.y = g.position.y - above / VIEW.vehicle - (KEEL * FOLD) / VIEW.vehicle + 0.012
    shade.current.material.opacity = 0.5 * (1 - THREE.MathUtils.smoothstep(above, 0, 0.9))
    shade.current.visible = above < 0.9 && ride.park.nearPad
  })

  return (
    <>
    {/* Contact shadow on the helipad */}
    <mesh ref={shade} rotation-x={-Math.PI / 2} position-z={0.0} scale={[1.45, 1.75, 1]} visible={false}>
      <planeGeometry args={[2, 2]} />
      <meshBasicMaterial map={shadeTex} color="#0b1f45" transparent depthWrite={false} />
    </mesh>
    <group ref={glide} position-y={HOVER} scale={1.15}>
      <Vox boxes={body} size={S} />
      {/* after dark: glowing leading edges, red/green wingtip lights, white tail strobe */}
      {[1, -1].map((sx) => (
        <group key={sx} position={[sx * 0.42, 0.13, 0.3]} rotation-y={Math.atan2(sx * 0.84, -1.8)}>
          <Halo p={[0, 0, 0]} s={[0.05, 0.05, 1.98]} c="#9fe3ff" max={0.75} />
          <Halo p={[0, 0, 0]} s={[0.14, 0.1, 2.02]} c="#5fbfff" max={0.25} />
        </group>
      ))}
      <Halo p={[0.84, 0.17, -0.62]} s={[0.12, 0.12, 0.12]} c="#ff3344" max={1} blink={1.1} />
      <Halo p={[0.84, 0.17, -0.62]} s={[0.34, 0.3, 0.34]} c="#ff3344" max={0.35} blink={1.1} />
      <Halo p={[-0.84, 0.17, -0.62]} s={[0.12, 0.12, 0.12]} c="#33ff77" max={1} blink={1.1} />
      <Halo p={[-0.84, 0.17, -0.62]} s={[0.34, 0.3, 0.34]} c="#33ff77" max={0.35} blink={1.1} />
      <Halo p={[0, 0.2, -0.86]} s={[0.1, 0.1, 0.1]} c="#ffffff" max={1} blink={0.8} phase={0.4} />
      <group ref={trail} position={[0, 0.12, -0.85]}>
        {[-0.86, 0.86].map((x) => (
          <mesh key={x} position={[x, 0, -0.75]}>
            <boxGeometry args={[0.05, 0.05, 1.4]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
    </>
  )
}
