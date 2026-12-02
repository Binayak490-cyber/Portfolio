import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ride } from '../lib/ride.js'
import { getWorld } from '../lib/world.js'

const { smoothstep } = THREE.MathUtils
const N = 34
const hash = (i, k) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Little celebration around a parked vehicle: droplets, sparks, lift-off wind. */
export default function StopEffects() {
  const drops = useRef()
  const sparks = useRef()
  const wash = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])
  const dropGeo = useMemo(() => {
    const g = new THREE.BoxGeometry(1.5, 1.5, 1.5)
    return g
  }, [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const w = getWorld()
    const on = smoothstep(ride.park.k, 0.8, 1)
    drops.current.visible = false // the cyclist drinks from a bottle instead
    sparks.current.visible = w === 'car' && on > 0
    const wind = w === 'plane' ? ride.park.wind : 0
    wash.current.visible = wind > 0.01

    if (drops.current.visible) {
      for (let i = 0; i < N; i++) {
        const life = (t * (0.22 + hash(i, 1) * 0.16) + hash(i, 2)) % 1
        const a = hash(i, 3) * 6.28 + t * 0.4
        const r = 0.7 + hash(i, 4) * 0.8
        o.position.set(Math.cos(a) * r, 0.2 + life * 2.9, Math.sin(a) * r)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar((0.1 + hash(i, 5) * 0.09) * Math.sin(life * Math.PI) * on + 0.0001)
        o.updateMatrix()
        drops.current.setMatrixAt(i, o.matrix)
      }
      drops.current.instanceMatrix.needsUpdate = true
    }
    if (sparks.current.visible) {
      for (let i = 0; i < N; i++) {
        const life = (t * (1.1 + hash(i, 1) * 0.9) + hash(i, 2)) % 1
        const seed = i + Math.floor(t * (1.1 + hash(i, 1) * 0.9) + hash(i, 2)) * 17
        const sx = i % 2 ? 1 : -1
        const sz = i % 4 < 2 ? 1.05 : -1.05
        const a = hash(seed, 6) * 6.28
        const v = 0.5 + hash(seed, 7) * 0.9
        o.position.set(sx * 0.85 + Math.cos(a) * v * life, 0.15 + (1.5 + hash(seed, 8) * 0.9) * life - 2.4 * life * life, sz + Math.sin(a) * v * life)
        o.rotation.set(a, a * 2, 0)
        o.scale.set(0.04, 0.04, 0.15).multiplyScalar((1 - life) * on + 0.0001)
        o.updateMatrix()
        sparks.current.setMatrixAt(i, o.matrix)
      }
      sparks.current.instanceMatrix.needsUpdate = true
    }
    if (wash.current.visible) {
      // Wisps curling out and back from under the wings during lift-off.
      for (let i = 0; i < N; i++) {
        const life = (t * (0.45 + hash(i, 1) * 0.3) + hash(i, 2)) % 1
        const side = i % 2 ? 1 : -1
        o.position.set(side * (0.35 + hash(i, 3) * 0.9 + life * 0.9), 0.75 + hash(i, 4) * 0.35 - life * 0.25, 0.5 - life * (2.2 + hash(i, 5) * 1.2))
        o.rotation.set(0, side * -0.3, 0)
        o.scale.set(0.028, 0.028, 0.26 + hash(i, 6) * 0.28).multiplyScalar(Math.sin(life * Math.PI) * wind + 0.0001)
        o.updateMatrix()
        wash.current.setMatrixAt(i, o.matrix)
      }
      wash.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <>
      <instancedMesh ref={drops} args={[dropGeo, undefined, N]} frustumCulled={false} visible={false}>
        <meshBasicMaterial color="#59d2ff" transparent opacity={0.85} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={sparks} args={[undefined, undefined, N]} frustumCulled={false} visible={false}>
        <boxGeometry />
        <meshBasicMaterial color="#ffc93c" />
      </instancedMesh>
      <instancedMesh ref={wash} args={[undefined, undefined, N]} frustumCulled={false} visible={false}>
        <boxGeometry />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.8} depthWrite={false} />
      </instancedMesh>
    </>
  )
}
