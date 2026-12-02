import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { END, ROAD_HALF, makeFrame } from '../lib/path.js'
import { frameFor } from '../lib/detour.js'
import { parkAt } from '../lib/parking.js'
import { useWorld } from '../lib/world.js'
import { VIEW } from '../lib/camera.js'
import { ride } from '../lib/ride.js'
import { Build } from './voxel/blocks.jsx'
import { riderNumber } from '../lib/visits.js'

/* The end of the route: a blue Indian street signboard on two steel posts at the roadside,
 * arrow-shaped, with a white border and the word FINISH. */
const SW = 3.6 // sign width
const SH = 1.6 // sign height
const POST = 2.4 // height of the sign's bottom edge
const W = ROAD_HALF + 0.9 // distance of the sign from the road's centre
const posts = (() => {
  const b = []
  for (const x of [-SW * 0.3, SW * 0.22]) {
    b.push([x, 0.1, 0, 0.36, 0.2, 0.36, '#8d8a86'])
    for (let y = 0.2; y < POST + SH - 0.1; y += 0.3) b.push([x, y + 0.15, 0.12, 0.14, 0.3, 0.14, '#c9ccd2'])
  }
  return b
})()

function signTexture() {
  const c = document.createElement('canvas')
  c.width = 576
  c.height = 256
  const x = c.getContext('2d')
  // arrow-shaped board pointing right: white rim, steel edge, blue face
  const shape = (inset) => {
    x.beginPath()
    x.moveTo(8 + inset, 8 + inset)
    x.lineTo(470 - inset * 0.6, 8 + inset)
    x.lineTo(568 - inset * 1.6, 128)
    x.lineTo(470 - inset * 0.6, 248 - inset)
    x.lineTo(8 + inset, 248 - inset)
    x.closePath()
  }
  shape(0)
  x.fillStyle = '#d9dde3'
  x.fill()
  shape(7)
  x.fillStyle = '#ffffff'
  x.fill()
  shape(15)
  const g = x.createLinearGradient(0, 0, 0, 256)
  g.addColorStop(0, '#3248b8')
  g.addColorStop(1, '#25339a')
  x.fillStyle = g
  x.fill()
  // just the word, centred on the board (the arrow tip takes the right end)
  x.fillStyle = '#ffffff'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = '900 104px "Bricolage Grotesque Variable", system-ui, sans-serif'
  x.fillText('FINISH', 262, 134)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/* A voxel tree beside the sign with a little plank nailed to its trunk: "RIDER #12".
 * Only shown once the site has a rider number (on the deployed site). */
const TREE = (() => {
  const V = 0.25 // small voxels for detail
  const b = []
  const hash = (x, y, z) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
    return s - Math.floor(s)
  }
  const pick = (arr, h) => arr[Math.floor(h * arr.length) % arr.length]
  const vox = (x, y, z, c) => b.push([x, y, z, V, V, V, c])
  // trunk: a 2 x 2 column of bark, slightly varied, with roots at the base
  const BARK = ['#6b4629', '#7a5234', '#5e3d23', '#84593a', '#70492b']
  // trunk runs up into the leaves, so no flat top shows; darker grain streaks run down it
  for (let y = V / 2; y < 3.4; y += V)
    for (const x of [-V / 2, V / 2]) for (const z of [-V / 2, V / 2]) vox(x, y, z, hash(x * 3, 0, z * 3) > 0.6 && hash(x, y, z) > 0.3 ? '#4a2f1b' : pick(BARK, hash(x, y, z)))
  // small root flares, low and tight to the trunk
  for (const [x, z] of [[-0.375, -0.125], [0.375, 0.125], [0.125, -0.375], [-0.125, 0.375]]) b.push([x, V / 4, z, V, V / 2, V, '#5e3d23'])
  // two branches reaching up into the crown
  for (let k = 1; k <= 3; k++) {
    vox(-V / 2 - k * V, 2.0 + k * V, -0.35, pick(BARK, hash(k, 1, 0)))
    vox(V / 2 + k * V, 2.2 + k * V, -0.55, pick(BARK, hash(k, 2, 0)))
  }
  // crown: overlapping leafy clusters, set back so the plank stays clear
  const BLOBS = [[0, 3.55, -0.75, 1.25], [-0.8, 3.15, -0.6, 0.85], [0.85, 3.25, -0.85, 0.9], [0.1, 4.35, -0.85, 0.85], [-0.3, 3.3, -1.5, 0.9]]
  const inside = (x, y, z) =>
    BLOBS.some(([bx, by, bz, r]) => Math.hypot(x - bx, y - by, z - bz) < r + (hash(x, y, z) - 0.5) * 0.3)
  const LEAF_DARK = ['#2f6524', '#376f2a']
  const LEAF_MID = ['#468a33', '#4f9a3a', '#4a9236']
  const LEAF_LIGHT = ['#5fae45', '#64b24a', '#6dbb4f']
  const LEAF_TOP = ['#7cc55a', '#86cc62']
  for (let x = -2; x <= 2; x += V)
    for (let y = 2.1; y <= 5.4; y += V)
      for (let z = -2.6; z <= 0.6; z += V) {
        if (!inside(x, y, z)) continue
        // only the outer shell is drawn
        if (inside(x + V, y, z) && inside(x - V, y, z) && inside(x, y + V, z) && inside(x, y - V, z) && inside(x, y, z + V) && inside(x, y, z - V)) continue
        const h = hash(z, x, y)
        if (h < 0.05) continue // a few gaps in the leaves
        const lit = (y - 2.2) / 3 + (inside(x, y + V, z) ? -0.25 : 0.25) + (h - 0.5) * 0.25
        const pal = lit < 0.2 ? LEAF_DARK : lit < 0.55 ? LEAF_MID : lit < 0.95 ? LEAF_LIGHT : LEAF_TOP
        vox(x, y, z, pick(pal, hash(y, z, x)))
      }
  return b
})()
/* Cycle and car worlds: a weathered wooden sign nailed to the tree, drawn as pixel art. */
const SGW = 1.8 // sign width
const SGH = 1.12 // sign height
function plankTexture(n) {
  const W = 120
  const H = 75
  const P = 4
  const big = document.createElement('canvas')
  big.width = W * P
  big.height = H * P
  const x = big.getContext('2d')
  x.fillStyle = '#fff'
  x.fillRect(0, 0, big.width, big.height)
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillStyle = '#000'
  x.font = `900 ${19 * P}px "Bricolage Grotesque Variable", system-ui, sans-serif`
  x.letterSpacing = `${2 * P}px` // open the letters up so they stay readable as pixels
  x.fillText('RIDER', big.width / 2 + P, 24 * P)
  x.letterSpacing = '0px'
  x.fillStyle = '#f00'
  x.font = `900 ${27 * P}px "Bricolage Grotesque Variable", system-ui, sans-serif`
  x.fillText(`#${n.toLocaleString('en-IN')}`, big.width / 2, 50 * P)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const s = c.getContext('2d')
  s.drawImage(big, 0, 0, W, H)
  const img = s.getImageData(0, 0, W, H)
  const d = img.data
  const hash = (a, b) => {
    const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
    return v - Math.floor(v)
  }
  // what each texel is: 1 = RIDER, 2 = number, 0 = wood
  const kind = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) {
    const r = d[i * 4], g = d[i * 4 + 1]
    kind[i] = r < 120 && g < 120 ? 1 : r > 150 && g < 110 ? 2 : 0
  }
  // thicken RIDER: every stroke is widened by one texel to the right, so the word reads bold and deep
  const ink = kind.slice()
  for (let i = 0; i < W * H; i++) if (ink[i] === 1 && (i + 1) % W !== 0 && kind[i + 1] === 0) kind[i + 1] = 1
  const WOOD = [[228, 196, 148], [218, 184, 136], [236, 206, 160]]
  const GRAIN = [196, 158, 108]
  const SEAM = [110, 72, 42]
  const RIM = [[78, 50, 30], [92, 60, 36]]
  const KNOT = [[160, 112, 66], [128, 86, 50]]
  const INK = [34, 20, 12]
  const NUM = [[184, 78, 30], [168, 68, 26]]
  const SHADOW = [176, 140, 96]
  const NAIL = [[58, 52, 50], [150, 146, 140]]
  const knots = [[14, 60], [104, 14], [96, 62]]
  const nails = [[6, 6], [W - 7, 6], [6, H - 7], [W - 7, H - 7]]
  const board = (y) => Math.min(2, Math.floor((y - 3) / ((H - 6) / 3)))
  for (let y = 0; y < H; y++)
    for (let xx = 0; xx < W; xx++) {
      const i = y * W + xx
      const k = i * 4
      const h = hash(xx, y)
      let col
      const rim = xx < 3 || xx >= W - 3 || y < 3 || y >= H - 3
      const nail = nails.find(([nx, ny]) => Math.abs(xx - nx) <= 1 && Math.abs(y - ny) <= 1)
      const knot = knots.find(([kx, ky]) => ((xx - kx) / 3.2) ** 2 + ((y - ky) / 1.8) ** 2 <= 1)
      const seamY = [1, 2].map((j) => Math.round(3 + (j * (H - 6)) / 3))
      if (rim) col = RIM[h < 0.5 ? 0 : 1]
      else if (nail) col = nail[0] === xx - 1 && nail[1] === y - 1 ? NAIL[1] : NAIL[0]
      else if (kind[i] === 1) col = INK
      else if (kind[i] === 2) col = NUM[h < 0.7 ? 0 : 1]
      else if (seamY.includes(y)) col = SEAM
      else if (knot) col = KNOT[((xx - knot[0]) / 3.2) ** 2 + ((y - knot[1]) / 1.8) ** 2 < 0.35 ? 1 : 0]
      else if (xx > 0 && y > 0 && kind[i - W - 1] === 2) col = SHADOW // the number is cut slightly into the wood
      else {
        const b2 = board(y)
        const wave = Math.round(1.4 * Math.sin(xx * 0.09 + b2 * 2.1))
        const grain = (y + wave + b2) % 4 === 0 && hash(Math.floor(xx / 6), y) > 0.35
        const worn = (xx < 6 || xx > W - 7 || y < 6 || y > H - 7) && h > 0.8
        col = grain || worn ? GRAIN : WOOD[Math.floor(hash(Math.floor(xx / 4), y + b2 * 7) * WOOD.length)]
      }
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
/* The sign's voxel body: a thick wooden back and two big nails holding it to the trunk. */
const SIGN_BODY = [
  [0, 0, -0.06, SGW + 0.02, SGH + 0.02, 0.1, '#4e321e'],
  [0, -SGH / 2 - 0.02, -0.03, SGW - 0.1, 0.05, 0.08, '#3c2616'],
]

/* Bike world: a yellow plate (dark rim, black letters) bolted to the FINISH sign's two posts, just below it. */
const PW = 3.0 // plate width
const PH = 1.2 // plate height
const PX = 4 // canvas pixels per texel: the face is drawn small, then shown blocky
/* The plate's face as pixel art: drawn at low resolution, every texel snapped to a small palette. */
function plateTexture(n) {
  const W = 150
  const H = 60
  const big = document.createElement('canvas')
  big.width = W * PX
  big.height = H * PX
  const x = big.getContext('2d')
  x.fillStyle = '#e9b52e'
  x.fillRect(0, 0, big.width, big.height)
  x.fillStyle = '#1d1713'
  x.textBaseline = 'middle'
  x.textAlign = 'left'
  const num = `#${n.toLocaleString('en-IN')}`
  x.font = `900 ${27 * PX}px "Bricolage Grotesque Variable", system-ui, sans-serif`
  const wNum = x.measureText(num).width
  x.font = `900 ${14 * PX}px "Bricolage Grotesque Variable", system-ui, sans-serif`
  const wLab = x.measureText('RIDER').width
  const gap = 6 * PX
  const start = big.width / 2 - (wLab + gap + wNum) / 2
  x.fillText('RIDER', start, 32 * PX)
  x.font = `900 ${27 * PX}px "Bricolage Grotesque Variable", system-ui, sans-serif`
  x.fillText(num, start + wLab + gap, 31 * PX)
  // shrink to the pixel grid and snap each texel to the palette
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const s = c.getContext('2d')
  s.drawImage(big, 0, 0, W, H)
  const img = s.getImageData(0, 0, W, H)
  const d = img.data
  const YEL = [[233, 181, 46], [242, 194, 58], [222, 170, 40]] // a few yellows, like block shading
  const INK = [29, 23, 19]
  const hash = (a, b) => {
    const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
    return v - Math.floor(v)
  }
  for (let y = 0; y < H; y++)
    for (let xx = 0; xx < W; xx++) {
      const k = (y * W + xx) * 4
      const border = xx < 2 || yy(y) || xx >= W - 2
      function yy(v) { return v < 2 || v >= H - 2 }
      let col
      if (border) col = INK
      else if (d[k] < 140) col = INK // letters
      else if (y % 15 === 0) col = [206, 156, 34] // plank seams
      else col = YEL[Math.floor(hash(Math.floor(xx / 3), Math.floor(y / 3)) * YEL.length)]
      d[k] = col[0]
      d[k + 1] = col[1]
      d[k + 2] = col[2]
      d[k + 3] = 255
    }
  s.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.NearestFilter // keep the pixels sharp and square
  t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  return t
}
/* The plate's voxel body: a thick back slab, corner bolts and brackets clamping it to the posts. */
const PLATE_BODY = (() => {
  const b = []
  const z = -0.06
  b.push([0, 0, z, PW + 0.02, PH + 0.02, 0.16, '#1d1713']) // thick back slab
  b.push([0, PH / 2 + 0.06, z + 0.02, PW - 0.2, 0.06, 0.2, '#3a3029']) // top edge block
  for (const [bx, by] of [[-PW / 2 + 0.13, PH / 2 - 0.13], [PW / 2 - 0.13, PH / 2 - 0.13], [-PW / 2 + 0.13, -PH / 2 + 0.13], [PW / 2 - 0.13, -PH / 2 + 0.13]])
    b.push([bx, by, 0.03, 0.1, 0.1, 0.06, '#8d8a86']) // bolts
  for (const px of [-SW * 0.3 + SW * 0.04, SW * 0.22 + SW * 0.04])
    for (const py of [PH / 2 - 0.25, -PH / 2 + 0.25]) b.push([px, py, z - 0.1, 0.3, 0.14, 0.14, '#5d5f66']) // brackets
  return b
})()
function RiderPlate({ n }) {
  const tex = useMemo(() => plateTexture(n), [n])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <group position={[-SW * 0.04, POST - PH / 2 - 0.14, 0.25]}>
      <Build boxes={PLATE_BODY} size={0.1} />
      <mesh position-z={0.025} castShadow>
        <planeGeometry args={[PW, PH]} />
        {/* drawn without lighting, so it is always exactly this yellow and black, never dulled or washed out */}
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}
function RiderTree({ n }) {
  const tex = useMemo(() => plankTexture(n), [n])
  useEffect(() => () => tex.dispose(), [tex])
  return (
    <group>
      <Build boxes={TREE} size={0.25} />
      <group position={[0, 1.6, 0.42]} rotation={[-0.45, 0, -0.04]}>
        <Build boxes={SIGN_BODY} size={0.1} />
        <mesh position-z={0.001} castShadow>
          <planeGeometry args={[SGW, SGH]} />
          <meshStandardMaterial map={tex} roughness={0.9} />
        </mesh>
      </group>
    </group>
  )
}

export default function FinishLine() {
  const [rider, setRider] = useState(null)
  useEffect(() => void riderNumber().then(setRider), [])
  const world = useWorld()
  const tex = useMemo(signTexture, [])
  const place = useMemo(() => {
    // Where the vehicle crosses the line near 100%, on the path it actually rides.
    const d = END - (world === 'bike' ? 4.2 : 2.2) // just before where the vehicle stops
    const f = frameFor(d, world, makeFrame())
    const p = parkAt(d, world, {})
    const x = new THREE.Vector3().crossVectors(f.up, f.fwd)
    const pos = f.pos.clone().addScaledVector(x, p.left)
    if (world === 'plane') pos.addScaledVector(f.up, p.y - 1.2) // a sky gate the plane glides through
    const m = new THREE.Matrix4().makeBasis(x, f.up, f.fwd).setPosition(pos)
    return m
  }, [world])
  const sign = useRef()
  useFrame(({ clock }) => {
    // a little sway in the breeze, and a pop as you arrive
    const k = THREE.MathUtils.smoothstep(ride.t, 0.975, 0.998)
    sign.current.rotation.z = Math.sin(clock.elapsedTime * 1.3) * 0.008
    sign.current.scale.setScalar(1 + k * 0.08)
  })
  return (
    <group matrixAutoUpdate={false} matrix={place}>
      {/* roadside, on the right as the vehicle arrives (facing back down the road toward the camera) */}
      <group position-x={(world === 'bike' ? 1 : -1) * W * VIEW.vehicle} rotation-y={Math.PI} scale={VIEW.vehicle * 1.05}>
        <Build boxes={posts} size={0.3} />
        <group ref={sign} position={[0, POST + SH / 2, 0.24]}>
          <mesh castShadow>
            <planeGeometry args={[SW, SH]} />
            <meshStandardMaterial map={tex} transparent alphaTest={0.5} roughness={0.45} metalness={0.1} side={THREE.DoubleSide} />
          </mesh>
        </group>
        {rider && world === 'bike' && <RiderPlate n={rider} />}
        {rider && world !== 'plane' && world !== 'bike' && (
          <group position={world === 'cycle' ? [-0.5, 0, 6.4] : [0.4, 0, 6.4]} scale={1.15}>
            <RiderTree n={rider} />
          </group>
        )}
      </group>
    </group>
  )
}
