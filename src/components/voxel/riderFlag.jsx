import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Build } from './blocks.jsx'
import { riderNumber } from '../../lib/visits.js'

/* Paper-plane world: a tall voxel flagpole on the last helipad, flying a pixel pennant
 * with the visitor's rider number. Only shown once there is a number (the deployed site). */
const POLE_H = 4.6
const FW = 2.8 // pennant length
const FH = 1.25 // pennant height
const POLE = (() => {
  const b = [[0, 0.1, 0, 0.5, 0.2, 0.5, '#8d8a84'], [0, 0.25, 0, 0.36, 0.1, 0.36, '#a7a39c']] // base plate
  for (let y = 0.3; y < POLE_H; y += 0.25) b.push([0, y + 0.125, 0, 0.12, 0.25, 0.12, y % 0.5 < 0.25 ? '#d8d4cc' : '#c4c0b8'])
  b.push([0, POLE_H + 0.12, 0, 0.24, 0.24, 0.24, '#e8b23a']) // gold finial
  return b
})()

/* The pennant as pixel art: cream cloth, red castle border, a swallowtail cut, dark letters. */
function pennantTexture(n) {
  const W = 140
  const H = 62
  const S = 4
  const big = document.createElement('canvas')
  big.width = W * S
  big.height = H * S
  const x = big.getContext('2d')
  x.fillStyle = '#fbf3dc'
  x.fillRect(0, 0, big.width, big.height)
  x.fillStyle = '#2a1b45'
  x.textBaseline = 'middle'
  x.textAlign = 'left'
  const num = `#${n.toLocaleString('en-IN')}`
  x.font = `900 ${26 * S}px "Bricolage Grotesque Variable", system-ui, sans-serif`
  const wNum = x.measureText(num).width
  x.font = `900 ${13 * S}px "Bricolage Grotesque Variable", system-ui, sans-serif`
  const wLab = x.measureText('RIDER').width
  const gap = 5 * S
  const start = (W - 18) * S * 0.5 - (wLab + gap + wNum) / 2 + 6 * S
  x.fillText('RIDER', start, 32 * S)
  x.font = `900 ${26 * S}px "Bricolage Grotesque Variable", system-ui, sans-serif`
  x.fillText(num, start + wLab + gap, 31 * S)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const s = c.getContext('2d')
  s.drawImage(big, 0, 0, W, H)
  const img = s.getImageData(0, 0, W, H)
  const d = img.data
  const CLOTH = [[251, 243, 220], [244, 234, 208]]
  for (let y = 0; y < H; y++)
    for (let xx = 0; xx < W; xx++) {
      const k = (y * W + xx) * 4
      // swallowtail: a notch cut into the flying end
      const fx = xx // the flag flies to the right of the pole, so the tail is on the right
      const notch = fx > W - 18 && Math.abs(y - H / 2) < (fx - (W - 18)) * 1.2
      let col
      if (notch) {
        d[k + 3] = 0
        continue
      }
      const edge = y < 4 || y >= H - 4 || fx < 6
      if (edge) col = (Math.floor(xx / 4) + Math.floor(y / 4)) % 2 ? [216, 57, 47] : [190, 44, 38] // red border
      else if (d[k] < 150) col = [42, 27, 69] // letters
      else col = CLOTH[(Math.floor(xx / 5) + Math.floor(y / 5)) % 2]
      d[k] = col[0]
      d[k + 1] = col[1]
      d[k + 2] = col[2]
      d[k + 3] = 255
    }
  s.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  return t
}

function Pennant({ n }) {
  const tex = useMemo(() => pennantTexture(n), [n])
  useEffect(() => () => tex.dispose(), [tex])
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(FW, FH, 14, 1)
    g.translate(FW / 2, 0, 0) // hinge on the pole, flying out to the right
    return g
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  const base = useMemo(() => Float32Array.from(geo.attributes.position.array), [geo])
  const cloth = useRef()
  useFrame(({ clock }) => {
    const pos = geo.attributes.position
    const t = clock.elapsedTime
    cloth.current.rotation.y = Math.sin(t * 1.1) * 0.12 // the breeze swings it a little about the pole
    for (let i = 0; i < pos.count; i++) {
      const px = base[i * 3]
      const k = px / FW // 0 at the pole, 1 at the tip
      // ripples run down the cloth from the pole to the tip, growing toward the free end
      pos.array[i * 3 + 2] = (Math.sin(t * 3.2 - px * 2.2) * 0.26 + Math.sin(t * 5.6 - px * 3.8) * 0.05) * (0.15 + k)
      // floats like a ribbon: the whole cloth rolls up and down in one smooth wave, the tip swinging most
      pos.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 2.2 - px * 1.5) * 0.38 * k * k - k * 0.15
    }
    pos.needsUpdate = true
  })
  return (
    <mesh ref={cloth} geometry={geo} position={[0.07, POLE_H - FH / 2 - 0.05, 0]} rotation-x={-0.7}> {/* leans back so the high camera reads it */}
      {/* unlit, so the cloth keeps its colours in any light */}
      <meshBasicMaterial map={tex} transparent alphaTest={0.5} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  )
}

/** Flagpole with the rider pennant. Placed in a helipad's AtStop frame (y = 0 is the roof). */
export function RiderFlag({ position = [0, 0, 0], facing = 0 }) {
  const [rider, setRider] = useState(null)
  useEffect(() => void riderNumber().then(setRider), [])
  if (!rider) return null
  return (
    <group position={position} rotation-y={facing} scale={1.25}>
      <Build boxes={POLE} size={0.12} />
      <Pennant n={rider} />
    </group>
  )
}
