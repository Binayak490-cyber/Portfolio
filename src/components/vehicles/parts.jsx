import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { lampAmt, lampShow } from '../../lib/theme.js'
export { lampAmt }
import * as THREE from 'three'
import { modelMat, softTex, voxGeo } from '../voxel/blocks.jsx'

/** One mesh made of blocks. */
export function Vox({ boxes, size = 0.05, innerRef, ...props }) {
  const geo = useMemo(() => voxGeo(boxes), [boxes])
  return <mesh ref={innerRef} geometry={geo} material={modelMat(size)} castShadow {...props} />
}
export const Glow = ({ p, s, c }) => (
  <mesh position={p}>
    <boxGeometry args={s} />
    <meshBasicMaterial color={c} />
  </mesh>
)
/** Square headlight beam along +z. */
/* darkOnly: hidden by day, `opacity` at full night. */
export function Beam({ position, length = 2.4, radius = 0.5, color = '#fff1b8', opacity = 0.2, boost = 2.2, darkOnly = false }) {
  const m = useRef()
  useFrame(() => {
    const a = lampAmt()
    m.current.opacity = darkOnly ? opacity * a : opacity * (1 + boost * a)
    m.current.visible = m.current.opacity > 0.001 || lampShow(0)
  })
  const geo = useMemo(() => {
    const g = new THREE.ConeGeometry(radius, length, 4, 1, true)
    g.rotateY(Math.PI / 4)
    const p = g.attributes.position
    const col = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) col.fill(p.getY(i) > 0 ? 1 : 0, i * 3, i * 3 + 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [])
  return (
    <mesh geometry={geo} position={[position[0], position[1], position[2] + length / 2]} rotation-x={-Math.PI / 2}>
      <meshBasicMaterial ref={m} color={color} vertexColors fog={false} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
    </mesh>
  )
}

/* ---------- lights that wake up in the evening and at night ---------- */


/** A soft pool of light on the ground (local y = p[1]), fading in after dark. */
export function LightPool({ p, s, c = '#ffd98a', max = 0.5 }) {
  const m = useRef()
  useFrame(() => {
    const a = lampAmt()
    m.current.opacity = max * a
    m.current.visible = lampShow(a)
  })
  return (
    <mesh position={p} rotation-x={-Math.PI / 2} scale={[s[0], s[1], 1]} renderOrder={2}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial ref={m} map={softTex} color={c} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} polygonOffset polygonOffsetFactor={-4} />
    </mesh>
  )
}
/** A glowing halo box around a lamp, for after dark. blink: seconds per flash (0 = steady). */
export function Halo({ p, s, c, max = 0.5, blink = 0, phase = 0 }) {
  const m = useRef()
  useFrame(({ clock }) => {
    const on = blink ? (((clock.elapsedTime + phase) % blink) < blink * 0.18 ? 1 : 0.12) : 1
    const a = lampAmt()
    m.current.opacity = max * a * on
    m.current.visible = lampShow(a)
  })
  return (
    <mesh position={p}>
      <boxGeometry args={s} />
      <meshBasicMaterial ref={m} color={c} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
    </mesh>
  )
}
