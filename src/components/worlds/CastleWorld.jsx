import { PadExtras } from '../voxel/stopProps.jsx'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { stops } from '../../portfolioData.js'
import { FULL, INTRO_START, INTRO_X, PANELS, frameAtDist, levelAt, makeFrame, panelMix, panelX, rng } from '../../lib/path.js'
import { PAD_TOP, ROOF, TAKEOFF, planeHeight } from '../../lib/parking.js'
import { VIEW } from '../../lib/camera.js'
import { HOVER } from '../../lib/vehicles.js'
import { hidesRoad, nearRoad, pads } from '../../lib/terrain.js'
import { X0, inTitle, stopSpots } from '../../lib/land.js'
import { GlowSprite, Inst, T, blockMaterial, glowMat, modelMat, voxGeo } from '../voxel/blocks.jsx'
import SoftClouds from './SoftClouds.jsx'
import { VoxelSign, oakGeo } from '../voxel/world.jsx'

const FLOOR = -38
const HAZE = '#c3def2'
const WALLS = [
  ['#e9e2d2', '#d8cdb8', '#c9b08c', '#bfc3c9'],
  ['#d9d4cc', '#c4c0ba', '#b8876a', '#e3d6bc'],
  ['#d8c49a', '#c9ad7a', '#e6dcc4', '#b5886a'],
  ['#dcd8d2', '#c9b79c', '#b5a89c', '#e2c9a0'],
  ['#e4dccb', '#cdbfa6', '#bf9a78', '#c8ccd2'],
]
const ROOFS = [['#3f6fa8', '#4a7db8'], ['#a8503c', '#b85f48'], ['#4b8f7a', '#58a08a'], ['#5f5f86', '#6d6d96']]
const blocks = (x, z, w, tall) => hidesRoad(x, z, tall) || hidesRoad(x - w / 2, z - w / 2, tall) || hidesRoad(x + w / 2, z - w / 2, tall)

/** Brick courses, arched-looking windows and haze in the depths. */
function wallMaterial() {
  const m = blockMaterial({ size: 0.5, world: true })
  const base = m.onBeforeCompile
  m.onBeforeCompile = (s) => {
    base(s)
    s.uniforms.uHaze = { value: new THREE.Color(HAZE) }
    s.fragmentShader = s.fragmentShader
      .replace('uniform float uSize, uGrain;', 'uniform float uSize, uGrain;\nuniform vec3 uHaze;')
      .replace(
        'diffuseColor.rgb = blockTint(',
        `vec3 bn = normalize(vBn);
         float lit = 0.0;
         if (abs(bn.y) < 0.5) {
           vec2 w = vec2(abs(bn.x) > 0.5 ? vQ.z : vQ.x, vQ.y);
           vec2 c = floor(w / vec2(1.5, 2.0));
           vec2 f = w - c * vec2(1.5, 2.0);
           float win = step(0.5, f.x) * step(f.x, 1.0) * step(0.5, f.y) * step(f.y, 1.5) * step(0.35, bh(vec3(c, floor(vQ.x * 0.2 + vQ.z * 0.2))));
           // Stone frame and sill around each window, and wooden shutters on some
           float frame = step(0.38, f.x) * step(f.x, 1.12) * step(0.38, f.y) * step(f.y, 1.62) * (1.0 - win) * step(0.35, bh(vec3(c, floor(vQ.x * 0.2 + vQ.z * 0.2))));
           float sill = step(0.3, f.x) * step(f.x, 1.2) * step(0.3, f.y) * step(f.y, 0.42) * step(0.35, bh(vec3(c, floor(vQ.x * 0.2 + vQ.z * 0.2))));
           float shut = (step(0.25, f.x) * step(f.x, 0.42) + step(1.08, f.x) * step(f.x, 1.25)) * step(0.5, f.y) * step(f.y, 1.5) * step(0.35, bh(vec3(c, floor(vQ.x * 0.2 + vQ.z * 0.2)))) * step(0.6, bh(vec3(c, 8.0)));
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.84, 0.78), max(frame * 0.7, sill));
           diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.33, 0.47, 0.62), vec3(0.45, 0.3, 0.2), step(0.5, bh(vec3(c, 3.0)))), shut);
           // Lighter stone blocks at the building corners, every other course
           float edge = abs(bn.x) > 0.5 ? abs(fract(vQ.z + 0.5) - 0.5) : abs(fract(vQ.x + 0.5) - 0.5);
           diffuseColor.rgb *= 1.0 + step(0.5, mod(floor(vQ.y * 2.0), 2.0)) * 0.06 * step(edge, 0.0);
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.21, 0.3), win * 0.8);
           lit = win * step(0.72, bh(vec3(c, 4.0)));
           float band = step(mod(vQ.y, 4.0), 0.5);
           // Brick courses with staggered joints
           float row = floor(vQ.y * 4.0);
           float bx = fract((w.x + mod(row, 2.0) * 0.25) * 2.0);
           float mortar = max(step(fract(vQ.y * 4.0), 0.12), step(bx, 0.06));
           diffuseColor.rgb *= 1.0 - mortar * 0.14 * (1.0 - win);
           diffuseColor.rgb *= 1.0 - band * 0.1;
         }
         diffuseColor.rgb = blockTint(`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.72, 0.34) * lit * 0.8;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(0.0, -19.0, vQ.y));')
  }
  m.customProgramCacheKey = () => 'castlewall'
  return m
}

const treeGeo = oakGeo()

/** Roof blocks with rows of shingles. */
const roofMat = (() => {
  const m = blockMaterial({ size: 0.25, world: true })
  const base = m.onBeforeCompile
  m.onBeforeCompile = (sh) => {
    base(sh)
    sh.fragmentShader = sh.fragmentShader.replace('diffuseColor.rgb = blockTint(', `
      float rowS = floor(vQ.y * 8.0);
      vec2 tuv = abs(vBn.x) > 0.5 ? vQ.zy : vQ.xy;
      float tile = fract((abs(vBn.y) > 0.5 ? vQ.x : tuv.x) * 4.0 + mod(rowS, 2.0) * 0.5);
      diffuseColor.rgb *= 1.0 - step(fract(vQ.y * 8.0), 0.18) * 0.22 - step(tile, 0.08) * 0.12;
      diffuseColor.rgb = blockTint(`)
  }
  m.customProgramCacheKey = () => 'roofshingle'
  return m
})()
const bannerMat = (() => {
  const m = blockMaterial({ size: 0.25, world: true })
  const base = m.onBeforeCompile
  m.onBeforeCompile = (sh) => {
    base(sh)
    sh.fragmentShader = sh.fragmentShader.replace('diffuseColor.rgb = blockTint(', `
      // gold trim and a simple crest in the middle
      float bx = fract(vQ.x * 1.6667 + 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.78, 0.3), step(bx, 0.12) + step(0.88, bx));
      diffuseColor.rgb = blockTint(`)
  }
  m.customProgramCacheKey = () => 'banner'
  return m
})()

/** Chimney smoke: grey puffs rising and fading. */
function Smoke({ list }) {
  const ref = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])
  const N = 4
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    list.forEach(([x, y, z, ph], i) => {
      for (let k = 0; k < N; k++) {
        const life = (t * 0.35 + ph + k / N) % 1
        o.position.set(x + Math.sin(life * 3 + ph) * 0.3 + life * 0.6, y + life * 2.2, z)
        o.scale.setScalar((0.25 + life * 0.45) * Math.sin(life * Math.PI) + 0.001)
        o.updateMatrix()
        ref.current.setMatrixAt(i * N + k, o.matrix)
      }
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, list.length * N)]} frustumCulled={false}>
      <boxGeometry />
      <meshBasicMaterial color="#e6e6ea" transparent opacity={0.6} depthWrite={false} />
    </instancedMesh>
  )
}

/** Flock of birds circling over the city, flapping. */
function Birds() {
  const ref = useRef()
  const o = useMemo(() => new THREE.Object3D(), [])
  const birds = useMemo(() => {
    const r = rng(404)
    return Array.from({ length: 60 }, (_, i) => {
      const flock = i % 6
      return { cx: X0 + 30 + flock * 55 + r() * 10, cz: -30 + r() * 30, rad: 6 + r() * 6, h: 4 + r() * 3, ph: r() * 6.28, sp: 0.15 + r() * 0.1, off: [r() * 2 - 1, r() * 2 - 1] }
    })
  }, [])
  const geo = useMemo(() => {
    const g = voxGeo([[0, 0, 0, 0.12, 0.08, 0.24, '#3a3540'], [0.17, 0.03, 0, 0.24, 0.04, 0.14, '#4a4552'], [-0.17, 0.03, 0, 0.24, 0.04, 0.14, '#4a4552']])
    return g
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    birds.forEach((b, i) => {
      const a = t * b.sp + b.ph
      o.position.set(b.cx + Math.cos(a) * b.rad + b.off[0], levelAt(b.cx) + b.h + Math.sin(t * 1.3 + b.ph) * 0.3, b.cz + Math.sin(a) * b.rad + b.off[1])
      o.rotation.set(0, -a, Math.sin(t * 9 + b.ph) * 0.5)
      o.scale.set(1, 1 + Math.sin(t * 9 + b.ph) * 0.6, 1)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, modelMat(0.05), birds.length]} frustumCulled={false} />
}

function Skyline() {
  const d = useMemo(() => {
    const rand = rng(515)
    const o = { b: [], bc: [], bits: [], bitc: [], trees: [], roof: [], roofc: [], smoke: [], banner: [], bannerc: [] }
    const half = (v) => Math.round(v * 2) / 2
    const add = (x, y, z, w, h, dep, c) => {
      o.bits.push(T(x, y, z, 0, 0, 0, w, h, dep))
      o.bitc.push(c)
    }
    const battlements = (x, top, z, w, dep, c) => {
      for (let i = -w / 2 + 0.25; i <= w / 2; i += 1) for (const s of [-1, 1]) add(x + i, top + 0.25, z + s * (dep / 2 - 0.25), 0.5, 0.5, 0.5, c)
      for (let j = -dep / 2 + 1.25; j <= dep / 2 - 0.75; j += 1) for (const s of [-1, 1]) add(x + s * (w / 2 - 0.25), top + 0.25, z + j, 0.5, 0.5, 0.5, c)
    }
    const spire = (x, top, z, w, steps, cols, flag) => {
      for (let k = 0; k < steps; k++) {
        const q = Math.max(0.5, half(w + 0.5 - k * ((w + 0.5) / steps)))
        o.roof.push(T(x, top + 0.25 + k * 0.5, z, 0, 0, 0, q, 0.5, q))
        o.roofc.push(cols[k % 2])
        if (k < steps - 1 && q > 1) for (const s2 of [-1, 1]) add(x + s2 * (q / 2 + 0.04), top + 0.06 + k * 0.5, z, 0.08, 0.12, q, '#6e6a62') // eaves
      }
      if (flag) {
        add(x, top + steps * 0.5 + 0.5, z, 0.16, 1, 0.16, '#6b5a44')
        add(x + 0.4, top + steps * 0.5 + 0.8, z, 0.65, 0.4, 0.12, '#e0a52e')
      }
    }
    const STEP = 5
    for (let gx = X0 + 6; gx < panelX(PANELS - 1) + 78; gx += STEP)
      for (let gz = -78; gz < 34; gz += STEP) {
        const x = half(gx + (rand() - 0.5))
        const z = half(gz + (rand() - 0.5))
        const w = 3 + ((rand() * 3) | 0) * 0.5
        const dep = 3 + ((rand() * 3) | 0) * 0.5
        let skip = rand() < 0.2
        if (x > RW.x0 - 4 && x < RW.x1 + 4 && Math.abs(z - RW.z) < RW.half + 4.5) skip = true // airfield
        for (const p of stopSpots) if ((Math.abs(x - p.x) < 7 && Math.abs(z - p.z) < 7) || (Math.abs(x - p.x + 7.8) < 6.6 && Math.abs(z - p.z + 11) < 4.2)) skip = true
        if (skip) continue
        const near = nearRoad(x, z)
        const level = levelAt(x)
        const r = rand()
        // Everything stays well below the helipad towers, so those are the tallest in the city.
        let top = near < 4.2 ? level - 7.5 - r * 10 : near < 8 ? level - 5 - r * 11 : level - 3.4 - r * 12
        if (near > 6 && rand() < 0.22 && !inTitle(x, z)) {
          const t = -2.6 - rand() * 0.8
          if (!blocks(x, z, w, t + 1.4)) top = level + t
        }
        top = half(top)
        const scr = Math.round(panelMix(x))
        const col = WALLS[scr][(rand() * 4) | 0]
        const roofs = ROOFS[(scr + ((rand() * 2) | 0)) % 4]
        o.b.push(T(x, (FLOOR + top) / 2, z, 0, 0, 0, w, top - FLOOR, dep))
        o.bc.push(col)
        // Long banners hanging down the side that faces the camera
        if (rand() < 0.28) {
          const bcol = ['#c0392b', '#2f6fd0', '#e0a52e', '#3e8e5a'][(rand() * 4) | 0]
          for (const off of [-w / 4, w / 4]) {
            o.banner.push(T(x + off, top - 1.6, z + dep / 2 + 0.03, 0, 0, 0, 0.6, 2.6, 0.04))
            o.bannerc.push(bcol)
            o.banner.push(T(x + off, top - 2.95, z + dep / 2 + 0.03, 0, 0, 0, 0.3, 0.2, 0.04))
            o.bannerc.push(bcol)
          }
          add(x, top - 0.25, z + dep / 2 + 0.06, w * 0.8, 0.1, 0.08, '#6b5a44')
        }
        const q = rand()
        const room = level - 1.3 - top // spires stay below the helipads
        if (q < 0.4) {
          battlements(x, top, z, w, dep, col)
          // Chimney with smoke on some keeps
          if (rand() < 0.35) {
            const cx2 = x + (rand() - 0.5) * (w - 1.5)
            const cz2 = z + (rand() - 0.5) * (dep - 1.5)
            add(cx2, top + 0.5, cz2, 0.5, 1, 0.5, '#8a6a5a')
            add(cx2, top + 1.05, cz2, 0.6, 0.1, 0.6, '#5a4a40')
            o.smoke.push([cx2, top + 1.1, cz2, rand() * 10])
          }
          // Crates and barrels on the walk
          if (rand() < 0.5) {
            add(x - w / 4, top + 0.2, z + dep / 4, 0.4, 0.4, 0.4, '#a9743f')
            add(x - w / 4 + 0.45, top + 0.17, z + dep / 4, 0.34, 0.34, 0.34, '#8a5a34')
            add(x - w / 4 + 0.45, top + 0.38, z + dep / 4, 0.36, 0.06, 0.36, '#5a3d28')
          }
        }
        else if (q < 0.72 && room > 2.6 && near > 5) {
          add(x, top + 0.12, z, w + 0.5, 0.25, dep + 0.5, '#8d8a84')
          spire(x, top + 0.25, z, Math.min(w, dep), Math.min(6, Math.floor((room - 1) * 2)), roofs, rand() < 0.5 && room > 4.5)
        } else if (q < 0.84) {
          add(x, top + 0.06, z, w - 0.5, 0.15, dep - 0.5, '#7fb556')
          o.trees.push(T(x, top + 0.12, z, 0, ((rand() * 4) | 0) * 1.57, 0, 0.6, 0.6, 0.6))
        } else add(x, top + 0.3, z, w * 0.5, 0.6, dep * 0.5, roofs[0])
        // Corner turret on some of the bigger keeps
        if (w > 3.6 && q < 0.55 && room > 4) {
          const tx = x + (w / 2) * (rand() < 0.5 ? -1 : 1)
          const tz = z + dep / 2
          o.b.push(T(tx, (FLOOR + top + 1) / 2, tz, 0, 0, 0, 1.5, top + 1 - FLOOR, 1.5))
          o.bc.push(col)
          spire(tx, top + 1, tz, 1.5, 4, roofs, rand() < 0.4)
        }
      }
    return o
  }, [])
  const mat = useMemo(wallMaterial, [])
  const bit = useMemo(() => blockMaterial({ size: 0.5, world: true }), [])
  return (
    <>
      <Inst matrices={d.b} colors={d.bc} mat={mat} />
      <Inst matrices={d.bits} colors={d.bitc} mat={bit} />
      <Inst matrices={d.roof} colors={d.roofc} mat={roofMat} />
      <Inst matrices={d.banner} colors={d.bannerc} mat={bannerMat} shadow={false} />
      <Smoke list={d.smoke} />
      <Inst geo={treeGeo} matrices={d.trees} mat={modelMat(0.25)} />
      <mesh rotation-x={-Math.PI / 2} position={[68, FLOOR + 20, -20]}>
        <planeGeometry args={[1400, 900]} />
        <meshBasicMaterial color={HAZE} />
      </mesh>
    </>
  )
}

function GlideLine() {
  const m = useMemo(() => {
    const f = makeFrame()
    const out = []
    for (let d = 2; d < FULL - 6; d += 1.1) {
      if (pads.some((p) => Math.abs(p.d - d) < 5.6) || d - INTRO_START < TAKEOFF.climbed - 18) continue
      frameAtDist(d, f)
      out.push(T(Math.round(f.pos.x * 4) / 4, f.pos.y + HOVER * VIEW.vehicle + planeHeight(d) - 0.4, Math.round(f.pos.z * 4) / 4, 0, 0, 0, 0.36, 0.14, 0.36))
    }
    return out
  }, [])
  return <Inst matrices={m} mat={glowMat('#ff7a2e')} shadow={false} receive={false} />
}

/* 17 x 17 quartz and blue wool mosaic. */
const MOSAIC = (() => {
  const out = []
  for (let i = -8; i <= 8; i++)
    for (let j = -8; j <= 8; j++) {
      const r = Math.hypot(i, j)
      const H = (Math.abs(i) >= 2 && Math.abs(i) <= 3 && Math.abs(j) <= 4) || (Math.abs(i) < 2 && Math.abs(j) <= 0)
      const c = H ? '#fbf8f0' : r > 8.3 ? '#d5d9de' : r > 7.3 ? '#fbf8f0' : r > 6.6 ? '#2f6fd0' : r > 5.7 ? '#fbf8f0' : (i + j) % 2 ? '#2a66c4' : '#3474d6'
      out.push([i * 0.5, j * 0.5, c])
    }
  return out
})()

function Helipad({ stop, i }) {
  const lamps = useRef()
  const p = stopSpots[i]
  const wall = useMemo(wallMaterial, [])
  const bit = useMemo(() => blockMaterial({ size: 0.5 }), [])
  const d = useMemo(() => {
    const top = p.y + ROOF - 0.1
    const b = [T(p.x, (FLOOR + top) / 2, p.z, 0, 0, 0, 9.5, top - FLOOR, 9.5)]
    const sx = Math.round((p.x - 7.8) * 2) / 2
    const sz = Math.round((p.z - 11) * 2) / 2
    b.push(T(sx, (FLOOR + p.y - 0.05) / 2, sz, 0, 0, 0, 8.5, p.y - 0.05 - FLOOR, 3.5))
    const m = []
    const c = []
    for (const [x, z, col] of MOSAIC) {
      m.push(T(p.x + x, p.y + ROOF + PAD_TOP - 0.1, p.z + z, 0, 0, 0, 0.5, 0.2, 0.5))
      c.push(col)
    }
    for (let k = -4.5; k <= 4.5; k += 0.5)
      for (const s of [-4.5, 4.5]) {
        const raised = Math.round((k + 4.5) * 2) % 2 === 0
        if (Math.abs(k) < 4.5 || s > 0) {
          m.push(T(p.x + k, p.y + ROOF + (raised ? 0.1 : -0.02), p.z + s, 0, 0, 0, 0.5, 0.35, 0.5))
          c.push('#c9c4ba')
          m.push(T(p.x + s, p.y + ROOF + (raised ? 0.1 : -0.02), p.z + k, 0, 0, 0, 0.5, 0.35, 0.5))
          c.push('#c9c4ba')
        }
      }
    // Corner turrets on the far side
    for (const s of [-1, 1])
      for (let k = 0; k < 5; k++) {
        const q = 1.5 - k * 0.25
        m.push(T(p.x + s * 5, p.y + ROOF + 1 + k * 0.5, p.z - 5, 0, 0, 0, q, 0.5, q))
        c.push(k % 2 ? '#4a7db8' : '#3f6fa8')
      }
    for (const s of [-1, 1]) b.push(T(p.x + s * 5, (FLOOR + p.y + ROOF + 0.8) / 2, p.z - 5, 0, 0, 0, 1.5, p.y + ROOF + 0.8 - FLOOR, 1.5))
    return { b, m, c }
  }, [])
  useFrame(({ clock }) => lamps.current.children.forEach((m, k) => m.scale.setScalar(0.8 + 0.5 * Math.max(0, Math.sin(clock.elapsedTime * 3 + k * 0.8)))))
  return (
    <>
      <Inst matrices={d.b} colors={['#eee8da', '#d8c4a2', '#eee8da', '#eee8da']} mat={wall} />
      <Inst matrices={d.m} colors={d.c} mat={bit} />
      <group ref={lamps} position={[p.x, p.y + ROOF + 0.36, p.z]}>
        {[[-4.5, -2], [-4.5, 2], [4.5, -2], [4.5, 2], [-2, 4.5], [2, 4.5], [-2, -4.5], [2, -4.5]].map(([x, z], k) => (
          <group key={k} position={[x, 0, z]}>
            <mesh material={glowMat(k % 2 ? '#ffd27a' : '#6fc0ff')}><boxGeometry args={[0.3, 0.3, 0.3]} /></mesh>
            <GlowSprite size={2.2} c={k % 2 ? '#ffc46a' : '#5fb4ff'} max={0.85} />
          </group>
        ))}
      </group>
      <VoxelSign stop={stop} i={i} look={{ bg: '#26426e', fg: '#fff6e2', rim: '#e0a52e' }} rim="#8a6a3a" post="#6b5a44" />
    </>
  )
}

/* Airfield on a plateau along the run-in. */
const RW = (() => {
  const p = frameAtDist(INTRO_START, makeFrame()).pos
  return { x0: INTRO_X - 16, x1: p.x + TAKEOFF.climbed - 26, z: p.z, half: 4, top: p.y + ROOF + PAD_TOP }
})()

function Airfield() {
  const lights = useRef()
  const wall = useMemo(wallMaterial, [])
  const bit = useMemo(() => blockMaterial({ size: 0.5, world: true }), [])
  const d = useMemo(() => {
    const { x0, x1, z, half, top } = RW
    const len = x1 - x0
    const cx = (x0 + x1) / 2
    const body = [T(cx, (FLOOR + top - 0.2) / 2, z, 0, 0, 0, len + 6, top - 0.2 - FLOOR, half * 2 + 6)]
    const m = []
    const c = []
    const add = (x, y, zz, w, h, dep, col) => {
      m.push(T(x, y, zz, 0, 0, 0, w, h, dep))
      c.push(col)
    }
    // Apron, runway, markings
    add(cx, top - 0.2, z, len + 6, 0.3, half * 2 + 6, '#b9b3a6')
    add(cx, top - 0.05, z, len, 0.1, half * 2, '#4e5058')
    for (let x = x0 + 9; x < x1 - 4; x += 4) add(x, top + 0.012, z, 2.2, 0.02, 0.3, '#f4f1e6')
    for (const s of [-1, 1]) add(cx, top + 0.012, z + s * (half - 0.35), len, 0.02, 0.2, '#f4f1e6')
    for (let k = -3; k <= 3; k++) if (k) add(x0 + 2.5, top + 0.012, z + k * 0.9, 2.6, 0.02, 0.4, '#f4f1e6')
    add(x0 + 6.5, top + 0.012, z, 0.9, 0.02, 3.4, '#f4f1e6')
    // Control tower and hangar beside the runway
    const tx = x0 + 22
    const tz = z + half + 4.2
    add(tx, top + 3, tz, 2, 6, 2, '#e3ddd0')
    add(tx, top + 6.6, tz, 3.2, 1.2, 3.2, '#5d8fc8')
    add(tx, top + 7.35, tz, 3.6, 0.3, 3.6, '#ece6d8')
    add(tx, top + 8.1, tz, 0.15, 1.2, 0.15, '#8d8a84')
    add(tx + 9, top + 1.6, tz + 0.3, 7, 3.2, 4, '#c7c1b3')
    add(tx + 9, top + 3.35, tz + 0.3, 7.4, 0.3, 4.4, '#a8503c')
    add(tx + 9, top + 1.3, tz - 1.71, 5, 2.4, 0.05, '#3a3d47')
    // Windsock
    add(x0 + 34, top + 1.2, z - half - 2, 0.12, 2.4, 0.12, '#8d8a84')
    add(x0 + 34.6, top + 2.25, z - half - 2, 1, 0.3, 0.3, '#ff7a2e')
    const L = []
    for (let x = x0 + 1; x <= x1; x += 3) for (const s of [-1, 1]) L.push([x, top + 0.12, z + s * (half + 0.35)])
    return { body, m, c, L }
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    lights.current.children.forEach((o, i) => o.scale.setScalar(0.7 + 0.5 * Math.max(0, Math.sin(t * 6 - Math.floor(i / 2) * 0.45))))
  })
  return (
    <>
      <Inst matrices={d.body} colors={['#d9d2c2']} mat={wall} />
      <Inst matrices={d.m} colors={d.c} mat={bit} />
      <group ref={lights}>
        {d.L.map(([x, y, z], i) => (
          <group key={i} position={[x, y, z]}>
            <mesh material={glowMat(i % 4 < 2 ? '#ffd27a' : '#6fc0ff')}><boxGeometry args={[0.22, 0.22, 0.22]} /></mesh>
            <GlowSprite size={1.6} c={i % 4 < 2 ? '#ffc46a' : '#5fb4ff'} max={0.7} />
          </group>
        ))}
      </group>
    </>
  )
}

export default function CastleWorld() {
  return (
    <>
      <Skyline />
      <Airfield />
      <Birds />
      <SoftClouds keep={(x, z) => x > RW.x1 + 6 || Math.abs(z - RW.z) > 9} />
      <GlideLine />
      {stops.map((s, i) => <Helipad key={s.id} stop={s} i={i} />)}
      {stops.map((s, i) => <PadExtras key={s.id} i={i} />)}
    </>
  )
}
