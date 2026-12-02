import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import gsap from 'gsap'
import * as THREE from 'three'
import { VEHICLES } from '../lib/vehicles.js'
import { useWorld } from '../lib/world.js'
import Cyclist from './vehicles/Cyclist.jsx'
import Motorbike from './vehicles/Motorbike.jsx'
import Car from './vehicles/Car.jsx'
import PaperPlane from './vehicles/PaperPlane.jsx'

// One component per id in lib/vehicles.js. Swap any of these for a .glb component.
const MODELS = { cycle: Cyclist, bike: Motorbike, car: Car, plane: PaperPlane }
const TINY = 0.001
const COUNT = 42
const LIFE = 0.75
const PUFFS = 14
const PUFF_LIFE = 0.9

/** Confetti burst plus a shockwave ring, fired on every switch. */
function Burst({ api }) {
  const mesh = useRef()
  const ring = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])
  const c = useMemo(() => new THREE.Color(), [])
  const state = useRef({ age: Math.max(LIFE, PUFF_LIFE), mid: 1 })
  const bits = useMemo(() => Array.from({ length: COUNT }, () => ({ v: new THREE.Vector3(), s: 1, spin: 0 })), [])
  // Soft cloud puffs that billow out around the vehicle while the world changes
  const puff = useRef()
  const puffs = useMemo(() => Array.from({ length: PUFFS }, () => ({ v: new THREE.Vector3(), s: 1 })), [])

  api.current = (def) => {
    state.current = { age: 0, mid: def.mid }
    bits.forEach((b, i) => {
      b.v.randomDirection()
      b.v.y = Math.abs(b.v.y) * 0.9 + 0.1
      b.v.multiplyScalar(2.6 + Math.random() * 3)
      b.s = 0.07 + Math.random() * 0.12
      b.spin = (Math.random() - 0.5) * 16
      mesh.current.setColorAt(i, c.set(def.burst[i % def.burst.length]))
    })
    mesh.current.instanceColor.needsUpdate = true
    puffs.forEach((p, i) => {
      const a = (i / PUFFS) * Math.PI * 2 + Math.random() * 0.4
      p.v.set(Math.cos(a), 0.15 + Math.random() * 0.5, Math.sin(a)).multiplyScalar(1.1 + Math.random() * 0.9)
      p.s = 0.5 + Math.random() * 0.45
    })
    ring.current.material.color.set(def.burst[0])
  }

  useFrame((_, dt) => {
    const s = state.current
    const on = s.age < Math.max(LIFE, PUFF_LIFE)
    puff.current.visible = on && s.age < PUFF_LIFE
    if (puff.current.visible) {
      const q = Math.min(s.age / PUFF_LIFE, 1)
      const grow = 1 - (1 - q) ** 2
      puffs.forEach((p, i) => {
        o.position.copy(p.v).multiplyScalar(0.35 + grow * 0.9)
        o.position.y += s.mid * 0.6
        o.rotation.set(0, i, 0)
        o.scale.setScalar(p.s * (0.4 + grow * 0.9))
        o.updateMatrix()
        puff.current.setMatrixAt(i, o.matrix)
      })
      puff.current.instanceMatrix.needsUpdate = true
      puff.current.material.opacity = 0.85 * (1 - q) ** 1.5
    }
    mesh.current.visible = on && s.age < LIFE
    ring.current.visible = mesh.current.visible
    if (!on) return
    s.age += Math.min(dt, 0.05)
    if (s.age >= LIFE) return
    const k = Math.min(s.age / LIFE, 1)
    const reach = 1 - (1 - k) ** 3
    bits.forEach((b, i) => {
      o.position.copy(b.v).multiplyScalar(reach * 0.55)
      o.position.y += s.mid - k * k * 0.9
      o.rotation.set(b.spin * k, b.spin * k * 0.7, 0)
      o.scale.setScalar(b.s * (1 - k * k) + 0.0001)
      o.updateMatrix()
      mesh.current.setMatrixAt(i, o.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
    ring.current.position.y = s.mid
    ring.current.scale.setScalar(0.3 + reach * 2.2)
    ring.current.material.opacity = (1 - k) ** 2 * 0.8
  })

  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false} visible={false}>
        <boxGeometry args={[1.3, 1.3, 1.3]} />
        <meshBasicMaterial />
      </instancedMesh>
      <instancedMesh ref={puff} args={[undefined, undefined, PUFFS]} frustumCulled={false} visible={false}>
        <boxGeometry args={[1, 0.8, 1]} />
        <meshBasicMaterial color="#f7f9ff" transparent depthWrite={false} />
      </instancedMesh>
      <mesh ref={ring} rotation-x={Math.PI / 2} visible={false}>
        <torusGeometry args={[1, 0.05, 4, 4]} />
        <meshBasicMaterial transparent depthWrite={false} />
      </mesh>
    </>
  )
}

export default function VehicleManager() {
  const active = useWorld() // swaps together with the scenery, behind the fade
  const groups = useRef({})
  const burst = useRef()
  const first = useRef(true)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const instant = first.current || reduced
    first.current = false
    for (const { id } of VEHICLES) {
      const g = groups.current[id]
      gsap.killTweensOf(g.scale)
      if (id === active) {
        g.visible = true
        if (instant) g.scale.setScalar(1)
        else
          gsap.fromTo(
            g.scale,
            { x: TINY, y: TINY, z: TINY },
            { x: 1, y: 1, z: 1, duration: 0.55, delay: 0.3, ease: 'back.out(2.4)' },
          )
      } else if (!g.visible || instant) {
        g.visible = false
      } else {
        gsap.to(g.scale, { x: TINY, y: TINY, z: TINY, duration: 0.15, ease: 'power2.in', onComplete: () => (g.visible = false) })
      }
    }
    if (!instant) {
      const call = gsap.delayedCall(0.34, () => burst.current(VEHICLES.find((v) => v.id === active)))
      return () => call.kill()
    }
  }, [active])

  return (
    <>
      {VEHICLES.map(({ id, mid }) => {
        const Model = MODELS[id]
        // Scale about the vehicle's middle so the pop reads the same for all four.
        return (
          <group key={id} position-y={mid} ref={(el) => (groups.current[id] = el)}>
            <group position-y={-mid}>
              <Model />
            </group>
          </group>
        )
      })}
      <Burst api={burst} />
    </>
  )
}
