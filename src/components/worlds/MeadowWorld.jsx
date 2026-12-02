import { night } from '../../lib/theme.js'
import { StallExtras } from '../voxel/stopProps.jsx'
import { StallCrew } from '../voxel/stallCrew.jsx'
import SoftClouds from './SoftClouds.jsx'
import { useFrame } from '@react-three/fiber'
import { boulderGeo, fenceGeo, hayGeo, logGeo, reedGeo } from '../voxel/props.js'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { stops } from '../../portfolioData.js'
import * as THREE from 'three'
import { Matrix4 } from 'three'
import { FULL, PANELS, distNear, frameAtDist, makeFrame, panelX, rng } from '../../lib/path.js'
import { hidesRoad, pads } from '../../lib/terrain.js'
import { createLand, deck, inTitle, scatterOn } from '../../lib/land.js'
import { Box, Build, Inst, Lantern, T, blockMaterial, modelMat } from '../voxel/blocks.jsx'
import { AtStop, GroundDetails, Boat, Falls, VoxelLand, VoxelPad, VoxelRoad, VoxelSign, VoxelWater, WaterBlocks, bushGeo, flowerGeo, oakGeo, pineGeo, rockGeo, turf } from '../voxel/world.jsx'

const PALETTE = { grass: ['#86c750', '#95cf58', '#76b84e', '#84c65c', '#8fcb52'], sand: '#ecd9a0', rock: '#9b9a92', bed: '#d9c48c', dirt: '#8f623c', stone: '#8b8a85' }
const HALF = 2.05
const RIVER = [2, 2, 3, 4, 3]
const riverX = (i, z) => panelX(i) + RIVER[i] + Math.round(Math.sin(z * 0.17 + i) * 2 * Math.min(1, Math.abs(z + 5) / 6))
const CLIFF = -34 // where the waterfall cliffs stand on the inland screens
const panelOf = (x) => Math.max(0, Math.min(PANELS - 1, Math.round((x - panelX(0)) / 62)))

const waters = []
const falls = []
const seen = {}
const land = createLand({
  hill: 5,
  back: 5,
  shape(x, z, o, shore) {
    const i = panelOf(x)
    const dx = x - riverX(i, z)
    const inland = i === 1 || i === 2
    if (inland && z < CLIFF && Math.abs(dx) < 8 && o.kind === 0) {
      o.top = deck(x) + 5 - Math.max(0, Math.floor(Math.abs(dx) / 2.5) - 1)
      if (Math.abs(dx) < 1.6) {
        o.top -= 1
        waters.push([x, o.top + 0.6, z])
        if (z > CLIFF - 1 && !seen[i]) {
          seen[i] = 1
          falls.push([riverX(i, z) + 0.0, deck(x) + 4.6, deck(x) - 0.9, CLIFF + 0.15, 3])
        }
      }
      return
    }
    if (Math.abs(dx) < 1.6 && o.kind === 0 && (!inland || z >= CLIFF) && z < 33) {
      o.top = deck(x) - 2
      o.kind = 1
      waters.push([x, deck(x) - 0.75, z])
      // Where the bank ends above the lake, the river falls.
      if (!inland && shore < 5.4 && !seen[i]) {
        seen[i] = 1
        falls.push([riverX(i, z), deck(x) - 0.65, -0.1, z - 0.6, 3])
      }
    }
  },
})

const STONE = ['#c2b598', '#b3a587', '#d0c3a6', '#a5977a']
const DIRT = ['#b98d5c', '#ad8152', '#c49866']
const MOSS = '#a3b06a'
function Path() {
  const paint = (lat, d, rand) => {
    const a = Math.abs(lat)
    if (a > HALF + 0.45) return null
    if (crossings.some((c) => Math.abs(d - c) < BRIDGE - 0.3)) return null // the bridge carries the trail here
    if (a > HALF - 0.05) {
      if (lat < 0 && pads.some((p) => Math.abs(p.d - d) < 6.5)) return null
      return { c: rand() < 0.5 ? '#8d8d85' : '#a3a299', h: rand() < 0.35 ? 0.18 : 0.05 }
    }
    const r = rand()
    return { c: r < 0.55 ? STONE[(rand() * 4) | 0] : r < 0.9 ? DIRT[(rand() * 3) | 0] : MOSS, h: -0.01 - rand() * 0.02 }
  }
  return <VoxelRoad runs={[[0, FULL - 2]]} reach={[HALF + 0.5, HALF + 0.5]} paint={paint} />
}

function Plants() {
  const d = useMemo(() => {
    const o = { oak: [], pine: [], pink: [], bush: [], rock: [], flower: [], fc: [], turf: [], tc: [] }
    const q = (r) => ((r() * 4) | 0) * (Math.PI / 2)
    scatterOn(land, 301, 15000, ({ x, z, y, kind, near, scr, rand, pick }) => {
      if (kind !== 0) return
      const r = rand()
      const trees = [0.06, 0.075, 0.1, 0.065, 0.08][scr]
      if (r < trees) {
        if (near < 5.4 || inTitle(x, z) || !land.flatAt(x, z) || hidesRoad(x, z, 4.6)) return
        const t = rand()
        o[t < [0.35, 0.5, 0.12, 0.35][scr] ? 'pink' : t < [0.85, 0.85, 0.35, 0.8][scr] ? 'oak' : 'pine'].push(T(x, y, z, 0, q(rand), 0, 1, 0.9 + ((rand() * 3) | 0) * 0.1, 1))
      } else if (r < 0.16) o.bush.push(T(x, y, z, 0, q(rand), 0))
      else if (r < 0.19) o.rock.push(T(x, y - 0.05, z, 0, q(rand), 0))
      else if (r < 0.34) {
        const c = pick(['#ffffff', '#ffd84f', '#ff7fa6', '#b79bff', '#ff6a5a'])
        for (let k = 0; k < 3; k++) {
          o.flower.push(T(x + ((rand() * 4) | 0) * 0.25 - 0.375, y, z + ((rand() * 4) | 0) * 0.25 - 0.375))
          o.fc.push(c)
        }
      } else if (r < 0.6) {
        o.turf.push(T(x + rand() * 0.4 - 0.2, y, z + rand() * 0.4 - 0.2, 0, q(rand), 0))
        o.tc.push(pick(['#6fb23f', '#9fd85f', '#7cc04a']))
      }
    })
    return o
  }, [])
  const g = useMemo(() => ({ oak: oakGeo(), pine: pineGeo(), pink: oakGeo(['#f28bb0', '#ffa9c8', '#ffd0e0'], '#6d4a3c', '#ffffff'), bush: bushGeo(), rock: rockGeo(), flower: flowerGeo() }), [])
  return (
    <>
      <Inst geo={g.oak} matrices={d.oak} mat={modelMat(0.5)} />
      <Inst geo={g.pine} matrices={d.pine} mat={modelMat(0.5)} />
      <Inst geo={g.pink} matrices={d.pink} mat={modelMat(0.5)} />
      <Inst geo={g.bush} matrices={d.bush} mat={modelMat(0.25)} />
      <Inst geo={g.rock} matrices={d.rock} mat={modelMat(0.25)} />
      <Inst geo={g.flower} matrices={d.flower} colors={d.fc} mat={modelMat(0.25)} shadow={false} />
      <Inst geo={turf} matrices={d.turf} colors={d.tc} mat={modelMat(0.25)} shadow={false} />
    </>
  )
}

const glass = blockMaterial({ size: 0.25, color: '#5fd0f5', emissive: '#2fa8e0', emissiveIntensity: 0.3, transparent: true, opacity: 0.78, roughness: 0.2 })
const Bottle = ({ p }) => (
  <group position={p}>
    <mesh material={glass} position-y={0.22}><boxGeometry args={[0.25, 0.44, 0.25]} /></mesh>
    <Box p={[0, 0.51, 0]} s={[0.13, 0.14, 0.13]} c="#ffffff" />
  </group>
)

const stall = (() => {
  const b = []
  const w = '#a9743f'
  const k = '#7d5530'
  for (let x = -1; x <= 1.5; x += 0.5) for (let z = -2; z <= 2; z += 0.5) b.push([x, 0.1, z, 0.5, 0.25, 0.5, (x * 2 + z * 2) % 2 ? '#b5834f' : '#a37343'])
  for (const [x, z] of [[-1, -2], [-1, 2], [1.5, -2], [1.5, 2]]) for (let y = 0.5; y < 3.5; y += 0.5) b.push([x, y, z, 0.4, 0.5, 0.4, k])
  for (let z = -2; z <= 2; z += 0.5) {
    b.push([-1, 0.5, z, 0.5, 0.5, 0.5, w], [-1, 1, z, 0.5, 0.5, 0.5, k], [-1.1, 1.36, z, 0.8, 0.22, 0.5, '#d0a064'])
    for (let y = 0.5; y <= 2; y += 0.5) b.push([1.5, y, z, 0.3, 0.5, 0.5, y % 1 ? w : '#996838'])
  }
  // Wool awning: stepped rows sloping toward the trail
  for (let r = 0; r < 4; r++)
    for (let z = -2.5; z <= 2.5; z += 0.5) b.push([1.6 - r * 0.9, 3.85 - r * 0.25, z, 1, 0.3, 0.5, Math.round(z * 2) % 2 ? '#f7f4ee' : '#2f78d0'])
  for (let z = -2.5; z <= 2.5; z += 0.5) b.push([-1.6, 2.85, z, 0.25, 0.4, 0.5, Math.round(z * 2) % 2 ? '#f7f4ee' : '#2f78d0'])
  return b
})()
const crate = [[0, 0.25, 0, 1, 0.5, 1, '#a9743f'], [0, 0.52, 0, 0.8, 0.06, 0.8, '#7d5530']]

function WaterStall({ stop, i }) {
  return (
    <>
      <VoxelPad d={pads[i].d} color={['#d3ab74', '#c79e66', '#ddb883']} />
      <VoxelSign stop={stop} i={i} look={{ bg: '#f3e4c4', fg: '#2c5c96', rim: '#a9743f' }} rim="#a9743f" post="#7d5530" />
      <AtStop i={i} left={9.6} ahead={0.5}>
        <Build boxes={stall} size={0.5} />
        <StallCrew i={i} />
        <Box p={[-1, 1.75, -1.25]} s={[0.5, 0.5, 0.5]} c="#f7f4ee" />
        <mesh material={glass} position={[-1, 2.25, -1.25]}><boxGeometry args={[0.5, 0.5, 0.5]} /></mesh>
        <mesh material={glass} position={[-1, 2.62, -1.25]}><boxGeometry args={[0.3, 0.25, 0.3]} /></mesh>
        {[-0.4, 0, 0.4, 0.8, 1.2].map((z) => <Bottle key={z} p={[-1.15, 1.47, z]} />)}
        {[[-2, -2.7], [-0.6, -3.1], [-1.5, 3.1]].map(([x, z]) => (
          <group key={z} position={[x, 0, z]}>
            <Build boxes={crate} size={0.25} />
            {[[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].map(([a, c]) => <Bottle key={`${a}${c}`} p={[a, 0.5, c]} />)}
          </group>
        ))}
        {[-2.2, 2.2].map((z) => <Lantern key={z} p={[-1.45, 2.4, z]} s={0.4} />)}
        <Box p={[-2.6, 0.75, 4.6]} s={[0.3, 1.6, 0.3]} c="#7d5530" />
        <Lantern p={[-2.6, 1.8, 4.6]} s={0.45} />
      </AtStop>
    </>
  )
}

function Countryside() {
  const d = useMemo(() => {
    const o = { fence: [], hay: [], log: [], reed: [], boulder: [] }
    const q = (r) => ((r() * 4) | 0) * (Math.PI / 2)
    scatterOn(land, 4040, 15000, ({ x, z, y, kind, near, rand }) => {
      if (kind === 3) return
      const i = Math.max(0, Math.min(PANELS - 1, Math.round((x - panelX(0)) / 62)))
      const dr = Math.abs(x - riverX(i, z))
      const r = rand()
      if (dr < 2.6 && dr > 1.5) {
        if (r < 0.5) o.reed.push(T(x + rand() - 0.5, y, z, 0, rand() * 6, 0, 1, 0.8 + rand() * 0.5, 1))
        return
      }
      if (kind !== 0 || dr < 3 || inTitle(x, z)) return
      if (r < 0.008 && near > 6 && land.flatAt(x, z) && !hidesRoad(x, z, 1)) o.fence.push(T(x, y, z, 0, q(rand), 0))
      else if (r < 0.014 && near > 5.5) o.hay.push(T(x, y, z, 0, q(rand), 0))
      else if (r < 0.02 && near > 5.5) o.log.push(T(x, y, z, 0, rand() * 6, 0))
      else if (r < 0.03 && near > 5) o.boulder.push(T(x, y, z, 0, rand() * 6, 0, 0.6, 0.6, 0.6))
    })
    return o
  }, [])
  const g = useMemo(() => ({ fence: fenceGeo(3), hay: hayGeo(), log: logGeo(), reed: reedGeo(), boulder: boulderGeo(5) }), [])
  return (
    <>
      <Inst geo={g.fence} matrices={d.fence} mat={modelMat(0.125)} />
      <Inst geo={g.hay} matrices={d.hay} mat={modelMat(0.25)} />
      <Inst geo={g.log} matrices={d.log} mat={modelMat(0.125)} />
      <Inst geo={g.reed} matrices={d.reed} mat={modelMat(0.05)} shadow={false} />
      <Inst geo={g.boulder} matrices={d.boulder} mat={modelMat(0.125)} />
    </>
  )
}

/** Butterflies flitting over the grass, and foam where each waterfall lands. */
function Life() {
  const flies = useRef()
  const foam = useRef()
  const foamMats = useRef([])
  const spray = useRef()
  const sprayMat = useRef()
  const SPRAY = 9 // puffs per waterfall
  const o = useMemo(() => new THREE.Object3D(), [])
  const spots = useMemo(() => {
    const r = rng(66)
    const out = []
    scatterOn(land, 777, 3000, ({ x, z, y, kind }) => kind === 0 && out.length < 90 && out.push([x, y, z, r() * 6.28, r()]))
    return out
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    spots.forEach(([x, y, z, ph, sp], i) => {
      const a = t * (0.4 + sp * 0.4) + ph
      o.position.set(x + Math.cos(a) * 1.2, y + 0.6 + Math.sin(t * 2.3 + ph) * 0.25, z + Math.sin(a * 1.3) * 1.2)
      o.rotation.set(0, -a, 0)
      o.scale.set(1, Math.abs(Math.sin(t * 14 + ph)) * 0.9 + 0.1, 1) // flapping
      o.updateMatrix()
      flies.current.setMatrixAt(i, o.matrix)
    })
    flies.current.instanceMatrix.needsUpdate = true
    // foam takes the evening glow or the moonlight
    foamMats.current.forEach((m) => m.color.setRGB(1 - night.k * 0.62, 1 - night.dusk * 0.3 - night.k * 0.56, 1 - night.dusk * 0.48 - night.k * 0.4))
    foam.current.children.flatMap((g) => g.children).forEach((m, i) => {
      if (!m.material?.transparent) return // the rock lips
      if (m.userData.ripple) {
        // a ring of foam spreading out from where the water lands, then fading
        const k = (t * 0.5 + m.userData.ripple) % 1
        m.scale.set(1 + k * 0.9, 1, 1 + k * 0.9)
        m.material.opacity = 0.45 * (1 - k)
      } else if (!m.userData.still) {
        m.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.12)
        m.material.opacity = 0.6 + Math.sin(t * 4 + i * 2) * 0.15
      }
    })
    // spray: white puffs rising off the splash and fading, so the fall reads even from straight above
    falls.forEach(([x, , b, z, w], f) => {
      for (let k = 0; k < SPRAY; k++) {
        const ph = (t * (0.55 + (k % 3) * 0.12) + k / SPRAY + f * 0.37) % 1
        const sx = ((k * 7) % SPRAY) / (SPRAY - 1) - 0.5
        const dir = b < 0 ? -1 : 1 // river-to-lake falls splash out into the lake (-z); cliff falls toward +z
        o.position.set(x + sx * (w + 0.6), b + 0.35 + ph * 1.6, z + dir * (0.6 + ph * 0.5) + Math.sin(k * 2.1 + f) * 0.5)
        o.rotation.set(0, k, 0)
        o.scale.setScalar((0.28 + (k % 3) * 0.08) * (1 - ph * 0.6))
        o.updateMatrix()
        spray.current.setMatrixAt(f * SPRAY + k, o.matrix)
      }
    })
    spray.current.instanceMatrix.needsUpdate = true
    sprayMat.current.opacity = 0.7
    sprayMat.current.color.copy(foamMats.current[0]?.color ?? sprayMat.current.color)
  })
  const colors = useMemo(() => spots.map((_, i) => ['#ffd84f', '#ffffff', '#ff8fb5', '#8fc8ff', '#ff9a3f'][i % 5]), [spots])
  useLayoutEffect(() => {
    const c = new THREE.Color()
    colors.forEach((col, i) => flies.current.setColorAt(i, c.set(col)))
    flies.current.instanceColor.needsUpdate = true
  }, [colors])
  return (
    <>
      <instancedMesh ref={flies} args={[butterfly, undefined, spots.length]} frustumCulled={false}>
        <meshBasicMaterial vertexColors={false} />
      </instancedMesh>
      <group ref={foam}>
        {falls.map(([x, a, b, z, w], i) => (
          <group key={i}>
            {/* foam pool where it lands */}
            <mesh position={[x, b + 0.3, z + (b < 0 ? -0.6 : 0.6)]}>
              <boxGeometry args={[w + 1, 0.3, 1.4]} />
              <meshBasicMaterial ref={(m) => m && (foamMats.current[i * 3] = m)} color="#ffffff" transparent opacity={0.6} depthWrite={false} />
            </mesh>
            {/* ripple spreading out on the water */}
            <mesh position={[x, b + 0.2, z + (b < 0 ? -1.2 : 1.2)]} userData={{ ripple: i * 0.31 }}>
              <boxGeometry args={[w + 1.8, 0.06, 2.2]} />
              <meshBasicMaterial ref={(m) => m && (foamMats.current[i * 3 + 1] = m)} color="#ffffff" transparent opacity={0.4} depthWrite={false} />
            </mesh>
            {/* white crest where the water tips over the edge */}
            <mesh position={[x, a + 0.12, z - 0.05]} userData={{ still: true }}>
              <boxGeometry args={[w + 0.1, 0.18, 0.55]} />
              <meshBasicMaterial ref={(m) => m && (foamMats.current[i * 3 + 2] = m)} color="#ffffff" transparent opacity={0.85} depthWrite={false} />
            </mesh>
            {/* dark wet rock lip on either side of the crest */}
            {[-1, 1].map((sd) => (
              <mesh key={sd} position={[x + sd * (w / 2 + 0.35), a + 0.05, z - 0.05]} castShadow>
                <boxGeometry args={[0.7, 0.35, 0.8]} />
                <meshStandardMaterial color="#5d6a70" roughness={0.6} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      <instancedMesh ref={spray} args={[sprayGeo, undefined, falls.length * SPRAY]} frustumCulled={false}>
        <meshBasicMaterial ref={sprayMat} color="#ffffff" transparent opacity={0.7} depthWrite={false} />
      </instancedMesh>
    </>
  )
}
const sprayGeo = new THREE.BoxGeometry(1, 1, 1)
const butterfly = (() => {
  const g = new THREE.BoxGeometry(0.22, 0.02, 0.12)
  return g
})()

export default function MeadowWorld() {
  return (
    <>
      <VoxelLand land={land} palette={PALETTE} />
      <VoxelWater land={land} shallow="#4fd3d6" mid="#2fa9d6" deep="#2277b8" />
      <WaterBlocks cells={waters} color="#39b6dd" />
      <Falls list={falls} />
      <Path />
      <RiverBridges />
      <Plants />
      <Countryside />
      <Life />
      <GroundDetails land={land} seed={21} greens={['#7cc24a', '#9fd85f', '#5fae3f', '#b5e06a']} stones={['#a8a59c', '#bdb9ae', '#8f8c84']} lilies />
      <SoftClouds sky />
      {stops.map((s, i) => <WaterStall key={s.id} stop={s} i={i} />)}
      {stops.map((s, i) => <StallExtras key={s.id} i={i} />)}
      <Boat x={panelX(0) + 5} z={-29} r={0.4} />
      <Boat x={panelX(3) + 8} z={-42} r={2.4} />
    </>
  )
}

const BRIDGE = 5.2 // half length along the trail

/** Small-block timber bridge in the same muted, speckled tones as the trail. */
const B = 0.25
const WOOD = ['#b98d5c', '#ad8152', '#c49866', '#a37748', '#b5875a', '#9e7346']
const bridgeBoxes = (() => {
  const b = []
  const r = rng(77)
  const pick = (a) => a[(r() * a.length) | 0]
  const W = HALF + 0.25 // about as wide as the trail
  const top = 0.12
  const cube = (x, y, z, h, c) => b.push([x, y + h / 2, z, B, h, B, c])
  for (let z = -BRIDGE + B / 2; z < BRIDGE; z += B) {
    const row = Math.round((z + BRIDGE) / B)
    const end = Math.abs(z) > BRIDGE - 0.5
    for (let x = -W + B / 2; x < W; x += B) {
      // Each block its own tone, planks only hinted by a slightly darker row
      const c = row % 4 === 3 ? pick(['#7a5332', '#704b2c', '#805836']) : pick(WOOD) // plank lines
      cube(x, top - 0.25, z, 0.25, c)
      if (end) cube(x, -1.2, z, 0.95 + top, pick(['#9d9b93', '#a8a59c', '#8f8d86']))
    }
    // Railing: brown posts with two rails and a gap between, all small blocks
    for (const s of [-1, 1]) {
      const x = s * (W + B / 2)
      cube(x, top - 0.25, z, 0.25, pick(WOOD))
      if (row % 6 === 0 || end) for (let y = 0; y < 4; y++) cube(x, top + y * B, z, B, pick(['#6b4728', '#5f3f23', '#73502f']))
      else {
        cube(x, top + 0.25, z, B, pick(['#8a6038', '#7f5833', '#93673d']))
        cube(x, top + 0.75, z, B, pick(['#8a6038', '#7f5833', '#93673d']))
      }
    }
  }
  for (const z of [-1.5, 1.5]) for (const x of [-1.25, 1.25]) for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 2; dz++) cube(x + dx * B, -2.4, z + dz * B, 2.27, pick(['#9a978e', '#8b8880', '#a3a097']))
  return b
})()

function RiverBridges() {
  const list = useMemo(
    () =>
      crossings.map((d) => {
        const f = frameAtDist(d, makeFrame())
        const left = f.up.clone().cross(f.fwd)
        const m = new Matrix4().makeBasis(left, f.up, f.fwd)
        m.setPosition(f.pos.x, f.pos.y, f.pos.z)
        return m
      }),
    [],
  )
  return list.map((m, k) => (
    <group key={k} matrixAutoUpdate={false} matrix={m}>
      <Build boxes={bridgeBoxes} size={0.25} />
      {[-1, 1].map((sx) => [-1, 1].map((sz) => <Lantern key={`${sx}${sz}`} p={[sx * (HALF + 0.375), 1.4, sz * (BRIDGE - 0.15)]} s={0.3} />))}
    </group>
  ))
}

const crossings = Array.from({ length: PANELS }, (_, i) => i).map((i) => distNear(riverX(i, -4) , -4))
