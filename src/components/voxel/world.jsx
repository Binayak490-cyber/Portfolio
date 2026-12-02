import { night, themeU } from '../../lib/theme.js'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PANELS, ROAD_HALF, frameAtDist, levelAt, makeFrame, panelMix, rng } from '../../lib/path.js'
import { PAD_LEN, PAD_OUT } from '../../lib/terrain.js'
import { NX, NZ, X0, Z0, scatterOn, stopSpots } from '../../lib/land.js'
import { BLOCK_GLSL, Box, Inst, T, blockMaterial, boxGeo, voxGeo } from './blocks.jsx'

const { smoothstep } = THREE.MathUtils
export const NEON = ['#ffb13d', '#2fd9cb', '#ff6f9a', '#ffd84d']

/* ---------- land ---------- */

// Column: top face at y = 0, no underside.
const column = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1)
  g.translate(0, -0.5, 0)
  const idx = []
  const src = g.index.array
  for (let f = 0; f < 6; f++) if (f !== 3) for (let k = 0; k < 6; k++) idx.push(src[f * 6 + k])
  g.setIndex(idx)
  return g
})()

function landMaterial({ dirt, stone }) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 })
  m.onBeforeCompile = (s) => {
    s.uniforms.uDirt = { value: new THREE.Color(dirt) }
    s.uniforms.uStone = { value: new THREE.Color(stone) }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aAo;\nattribute float aKind;\nvarying vec3 vQ, vBn;\nvarying vec4 vAo;\nvarying vec2 vTk;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBn = normal;\nvQ = (instanceMatrix * vec4(position, 1.0)).xyz;\nvAo = aAo;\nvTk = vec2(instanceMatrix[3].y, aKind);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vQ, vBn;\nvarying vec4 vAo;\nvarying vec2 vTk;\nuniform vec3 uDirt, uStone;\n${BLOCK_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 n = normalize(vBn);
         float down = vTk.x - vQ.y;
         vec3 q = vec3(vQ.x, -down, vQ.z);
         if (n.y < 0.5) {
           // Jagged pixel grass hanging over the side, then dirt with pebbles, then stone.
           float col = floor((vQ.x + vQ.z) * 8.0);
           float fringe = 0.125 * (1.0 + floor(bh(vec3(col, 5.0, floor(vQ.y))) * 3.0));
           if (vTk.y < 0.5 && down > fringe) {
             vec3 dirt = uDirt * (0.92 + floor(bh(vec3(floor(vQ.xz * 8.0 + vQ.y * 8.0), 9.0)) * 3.0) * 0.06);
             float pebble = step(0.93, bh(vec3(floor((vQ.x + vQ.z) * 8.0), floor(vQ.y * 8.0), 4.0)));
             diffuseColor.rgb = mix(mix(dirt, uStone * 1.1, pebble), uStone, step(2.0 + floor(bh(vec3(floor(vQ.xz), 2.0)) * 2.0), down));
           }
           else if (vTk.y > 3.5 && down > 1.0) diffuseColor.rgb = uStone;
           // Rock strata: thin darker and lighter bands across stone faces, with moss dripping from the top
           if (vTk.y > 1.5 && vTk.y < 2.5 || (vTk.y < 0.5 && down > 2.0)) {
             float band = floor(vQ.y * 4.0 + sin(vQ.x * 0.7 + vQ.z * 0.5) * 0.8);
             diffuseColor.rgb *= 0.9 + mod(band, 3.0) * 0.06;
           }
           if (vTk.y > 1.5 && vTk.y < 2.5) {
             float drip = 0.125 * (1.0 + floor(bh(vec3(floor((vQ.x + vQ.z) * 8.0), 11.0, 1.0)) * 5.0));
             if (down < drip) diffuseColor.rgb = vec3(0.47, 0.6, 0.3);
           }
           diffuseColor.rgb *= 0.97;
         }
         diffuseColor.rgb = blockTint(diffuseColor.rgb, q, n, 1.0, n.y > 0.5 ? 0.12 : 0.08);
         // Grass tops: a few brighter blades and the odd flower pixel.
         if (n.y > 0.5 && vTk.y < 0.5) {
           vec3 g = vec3(floor(vQ.xz * 8.0), 7.0);
           float r = bh(g);
           diffuseColor.rgb *= 1.0 + step(0.86, r) * 0.16 - step(r, 0.07) * 0.12;
         }
         if (n.y > 0.5) {
           vec2 f = fract(vQ.xz + 0.0001);
           float ao = vAo.x * (1.0 - smoothstep(0.0, 0.5, f.x)) + vAo.y * smoothstep(0.5, 1.0, f.x) + vAo.z * (1.0 - smoothstep(0.0, 0.5, f.y)) + vAo.w * smoothstep(0.5, 1.0, f.y);
           diffuseColor.rgb *= 1.0 - min(ao, 1.0) * 0.36;
         }`,
      )
  }
  return m
}

const CHUNK = 44
function Chunk({ data, mat }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const m = ref.current
    const o = new THREE.Matrix4()
    const c = new THREE.Color()
    data.cells.forEach((q, i) => {
      o.makeScale(1, q.depth, 1).setPosition(q.x, q.y, q.z)
      m.setMatrixAt(i, o)
      m.setColorAt(i, c.setRGB(q.c[0], q.c[1], q.c[2], THREE.LinearSRGBColorSpace))
    })
    m.geometry.setAttribute('aAo', new THREE.InstancedBufferAttribute(new Float32Array(data.cells.flatMap((q) => q.ao)), 4))
    m.geometry.setAttribute('aKind', new THREE.InstancedBufferAttribute(new Float32Array(data.cells.map((q) => q.kind)), 1))
    m.computeBoundingSphere()
  }, [data])
  const geo = useMemo(() => column.clone(), [])
  return <instancedMesh ref={ref} args={[geo, mat, data.cells.length]} castShadow receiveShadow />
}

/** palette: grass (per screen), sand, stone, bed, dirt side, stone side. tops(x, z, info) may override. */
export function VoxelLand({ land, palette, tops }) {
  const mat = useMemo(() => landMaterial({ dirt: palette.dirt, stone: palette.stone }), [])
  const chunks = useMemo(() => {
    const rand = rng(40)
    const c = new THREE.Color()
    const c2 = new THREE.Color()
    const out = []
    const { top, kind, id } = land
    for (let i0 = 0; i0 < NX; i0 += CHUNK) {
      const cells = []
      for (let i = i0; i < Math.min(NX, i0 + CHUNK); i++)
        for (let j = 0; j < NZ; j++) {
          const k = id(i, j)
          const y = top[k]
          const x = X0 + i + 0.5
          const z = Z0 + j + 0.5
          const l = top[id(Math.max(0, i - 1), j)]
          const r = top[id(Math.min(NX - 1, i + 1), j)]
          const b = top[id(i, Math.max(0, j - 1))]
          const f = top[id(i, Math.min(NZ - 1, j + 1))]
          const lowest = Math.min(l, r, b, f)
          const p = panelMix(x)
          const s = Math.min(Math.floor(p), PANELS - 2)
          const over = tops?.(x, z, kind[k], rand)
          if (over) c.set(over)
          else if (kind[k] === 0) c.set(palette.grass[s]).lerp(c2.set(palette.grass[s + 1]), p - s)
          else c.set([0, palette.sand, palette.rock, palette.bed, palette.dirt][kind[k]])
          c.offsetHSL((rand() - 0.5) * 0.012, 0, (rand() - 0.5) * 0.03)
          cells.push({ x, y, z, depth: Math.max(1, y - lowest + 0.3), c: [c.r, c.g, c.b], kind: kind[k], ao: [l, r, b, f].map((h) => (h > y + 0.4 ? 1 : 0)) })
        }
      out.push({ cells })
    }
    return out
  }, [])
  return chunks.map((d, i) => <Chunk key={i} data={d} mat={mat} />)
}

/* ---------- water ---------- */

function waterMaterial(opacity) {
  const m = new THREE.MeshStandardMaterial({ transparent: true, opacity, roughness: 0.25, depthWrite: false })
  m.userData.uTime = { value: 0 }
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = m.userData.uTime
    s.uniforms.uDusk = themeU.uDusk
    s.uniforms.uNightK = themeU.uNightK
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vQ, vBn;\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBn = normal;\nvec4 wq = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvQ = (modelMatrix * wq).xyz;\ntransformed.y += sin(uTime * 1.1 + floor(vQ.x) * 0.5 + floor(vQ.z) * 0.7) * 0.03;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vQ, vBn;\nuniform float uTime, uDusk, uNightK;\n${BLOCK_GLSL}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec3 id = vec3(floor(vQ.xz), 1.0);
         float wv = sin(uTime * 0.9 + id.x * 0.55 + sin(id.y * 0.6) * 1.7) * 0.5 + 0.5;
         diffuseColor.rgb *= 0.9 + wv * 0.2 + (bh(id) - 0.5) * 0.12;
         // square glints drifting on the surface
         vec2 g = floor(vQ.xz * vec2(1.0, 3.0));
         float sp = step(0.93, bh(vec3(g, floor(uTime * 1.2 + bh(vec3(g, 2.0)) * 5.0))));
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.97, 0.86), sp * 0.55);
         diffuseColor.a = min(1.0, diffuseColor.a + sp * 0.3);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         // evening: the water turns to a strip of gold with the sun on it; night: moonlit glints
         vec3 gold = mix(vec3(0.85, 0.32, 0.12), vec3(1.0, 0.68, 0.3), wv);
         diffuseColor.rgb = mix(diffuseColor.rgb, gold * 0.7, uDusk * 0.9);
         diffuseColor.a = mix(diffuseColor.a, 0.95, uDusk);
         totalEmissiveRadiance += gold * uDusk * (0.42 + sp * 1.1);
         totalEmissiveRadiance += vec3(0.55, 0.65, 0.9) * sp * uNightK * 0.5;`,
      )
  }
  return m
}
const thin = new THREE.BoxGeometry(1, 0.2, 1)

/** Water blocks wherever the land dips below the surface, plus open sea around it. */
export function VoxelWater({ land, shallow, mid, deep }) {
  const d = useMemo(() => {
    const m = []
    const c = []
    for (let j = 0; j < NZ; j++)
      for (let i = 0; i < NX; i++) {
        const y = land.top[land.id(i, j)]
        if (y > -0.5) continue
        m.push(T(X0 + i + 0.5, -0.1, Z0 + j + 0.5))
        c.push(y > -2 ? shallow : y > -3 ? mid : deep)
      }
    return { m, c }
  }, [])
  const mat = useMemo(() => waterMaterial(0.74), [])
  useFrame((_, dt) => (mat.userData.uTime.value += dt))
  return (
    <>
      <Inst geo={thin} matrices={d.m} colors={d.c} mat={mat} shadow={false} />
      <mesh rotation-x={-Math.PI / 2} position={[68, -0.6, -20]}>
        <planeGeometry args={[1800, 1400]} />
        <meshStandardMaterial color={deep} roughness={0.4} />
      </mesh>
    </>
  )
}
export function WaterBlocks({ cells, color }) {
  const m = useMemo(() => cells.map(([x, y, z]) => T(x, y, z)), [cells])
  const mat = useMemo(() => {
    const w = waterMaterial(0.8)
    w.color.set(color)
    return w
  }, [])
  useFrame((_, dt) => (mat.userData.uTime.value += dt))
  return <Inst geo={thin} matrices={m} mat={mat} shadow={false} />
}

/** Falling sheets: [x, yTop, yBottom, z, width]. */
export function Falls({ list }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTime: { value: 0 }, uDusk: themeU.uDusk, uNightK: themeU.uNightK },
        vertexShader: 'varying vec3 vW;\nvoid main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `varying vec3 vW;\nuniform float uTime, uDusk, uNightK;\nfloat h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
          void main() {
            float col = floor(vW.x * 4.0);
            float row = floor((vW.y + uTime * (2.2 + h(vec2(col, 1.0)) * 1.4)) * 4.0);
            float n = h(vec2(col, row));
            vec3 c = mix(vec3(0.16, 0.55, 0.85), vec3(0.45, 0.8, 0.97), n);
            c = mix(c, vec3(1.0), step(0.8, n) * 0.75);
            // evening: sunlit gold and rose like the river; night: dim moonlit blue with silver glints
            vec3 dusk = mix(vec3(0.55, 0.28, 0.32), vec3(1.0, 0.66, 0.38), n);
            c = mix(c, dusk, uDusk * 0.85);
            c = mix(c, c * vec3(0.22, 0.28, 0.42) + vec3(0.25, 0.3, 0.42) * step(0.8, n), uNightK);
            gl_FragColor = vec4(c, 0.86);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  const ref = useRef()
  useFrame((_, dt) => ref.current.children.forEach((m, i) => i === 0 && (m.material.uniforms.uTime.value += dt)))
  return (
    <group ref={ref}>
      {list.map(([x, a, b, z, w], i) => (
        <mesh key={i} position={[x, (a + b) / 2, z]} material={mat}>
          <boxGeometry args={[w, a - b, 0.4]} />
        </mesh>
      ))}
    </group>
  )
}

/* ---------- road ---------- */

const CELL = 0.5
const roadMat = blockMaterial({ size: CELL, world: true })
const slab = new THREE.BoxGeometry(CELL, 1, CELL)

/**
 * Lays blocks along a path. runs: [from, to] distances. frame(d, f): path frame.
 * paint(lat, d, rand) returns { c, h } for each block (h = height above the road), or null.
 */
export function VoxelRoad({ runs, frame = frameAtDist, reach, paint, lift = 0, seed = 5, sink = 0.45 }) {
  const d = useMemo(() => {
    const f = makeFrame()
    const cells = new Map()
    for (const [from, to] of runs)
      for (let s = from; s <= to; s += 0.16) {
        frame(s, f)
        for (let lat = -reach[0]; lat <= reach[1]; lat += 0.2) {
          const x = f.pos.x + f.right.x * lat
          const z = f.pos.z + f.right.z * lat
          const i = Math.floor(x / CELL)
          const j = Math.floor(z / CELL)
          const off = Math.hypot(x - (i + 0.5) * CELL, z - (j + 0.5) * CELL) + Math.abs(lat) * 0.04
          const key = i * 100003 + j
          const old = cells.get(key)
          if (!old || off < old.off) cells.set(key, { i, j, off, lat, s })
        }
      }
    const rand = rng(seed)
    const m = []
    const c = []
    for (const q of cells.values()) {
      const p = paint(q.lat, q.s, rand)
      if (!p) continue
      const x = (q.i + 0.5) * CELL
      const top = levelAt(x) + lift + (p.h ?? 0)
      const low = levelAt(x) - sink
      m.push(T(x, (top + low) / 2, (q.j + 0.5) * CELL, 0, 0, 0, 1, top - low, 1))
      c.push(p.c)
    }
    return { m, c }
  }, [])
  return <Inst geo={slab} matrices={d.m} colors={d.c} mat={roadMat} />
}

/** Pull-off blocks to the left of the road at stop i. */
export function VoxelPad({ d, color, edge }) {
  const paint = (lat, s, rand) => {
    if (lat > -ROAD_HALF + 0.1) return null
    const out = ROAD_HALF + PAD_OUT * smoothstep(1 - Math.abs(s - d) / PAD_LEN, 0, 0.35)
    if (-lat > out) return null
    return { c: -lat > out - 0.5 && edge ? edge : color[(rand() * color.length) | 0] }
  }
  return <VoxelRoad runs={[[d - PAD_LEN, d + PAD_LEN]]} reach={[ROAD_HALF + PAD_OUT + 0.2, 0]} paint={paint} lift={-0.02} sink={1.2} seed={9} />
}

/* ---------- stops ---------- */

const snap = (v) => Math.round(v * 2) / 2
/** Grid-aligned spot at a stop. Local +x is left of travel, +z straight ahead. */
export function AtStop({ i, left = 0, ahead = 0, y = 0, children }) {
  const p = stopSpots[i]
  return (
    <group position={[snap(p.x - left), levelAt(p.x) + y, snap(p.z - ahead)]} rotation-y={Math.PI}>
      {children}
    </group>
  )
}

/** Pixel-art sign face: drawn small, scaled up without smoothing. */
export function signTexture(n, text, { bg = '#4a3526', fg = '#fff3d6', rim = '#8a6544', sub } = {}) {
  const P = 4 // screen pixels per art pixel
  const W = 160
  const H = sub ? 70 : 40
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  const shade = (hex, k) => {
    const v = parseInt(hex.slice(1), 16)
    const ch = (s) => Math.max(0, Math.min(255, Math.round(((v >> s) & 255) * k)))
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`
  }
  // Planks: horizontal boards with a darker seam and speckles
  x.fillStyle = bg
  x.fillRect(0, 0, W, H)
  for (let y = 0; y < H; y++) {
    if (y % 10 === 9) {
      x.fillStyle = shade(bg, 0.82)
      x.fillRect(0, y, W, 1)
    }
    for (let k = 0; k < W; k++) {
      const r = Math.sin(k * 12.9898 + y * 78.233) * 43758.5453
      const f = r - Math.floor(r)
      if (f > 0.93) {
        x.fillStyle = shade(bg, f > 0.97 ? 0.9 : 1.08)
        x.fillRect(k, y, 1, 1)
      }
    }
  }
  // Frame with corner bolts
  x.fillStyle = rim
  x.fillRect(0, 0, W, 3)
  x.fillRect(0, H - 3, W, 3)
  x.fillRect(0, 0, 3, H)
  x.fillRect(W - 3, 0, 3, H)
  x.fillStyle = shade(rim, 0.7)
  x.fillRect(3, 3, W - 6, 1)
  x.fillStyle = '#c9ced6'
  for (const [bx, by] of [[5, 5], [W - 7, 5], [5, H - 7], [W - 7, H - 7]]) x.fillRect(bx, by, 2, 2)
  // Text in a chunky pixel font: render tiny, then snap to whole pixels
  x.imageSmoothingEnabled = false
  const write = (str, size, cy, cx = W / 2) => {
    x.font = `800 ${size}px "Bricolage Grotesque Variable", sans-serif`
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillStyle = shade(bg, 0.6)
    x.fillText(str, cx + 1, cy + 1)
    x.fillStyle = fg
    x.fillText(str, cx, cy)
  }
  write(`${n}  ${text}`, 19, sub ? 22 : 21)
  if (sub) {
    x.fillStyle = fg
    x.fillRect(14, 38, W - 28, 2)
    write(sub, 10, 52, W / 2 - 6)
    for (let k = 0; k < 9; k++) x.fillRect(136 + k, 51, 1, 2)
    for (let k = 0; k < 5; k++) {
      x.fillRect(141 + k, 47 + k, 1, 2)
      x.fillRect(141 + k, 56 - k, 1, 2)
    }
  }
  // Threshold the anti-aliased text edges so every pixel is solid
  const img = x.getImageData(0, 0, W, H)
  const big = document.createElement('canvas')
  big.width = W * P
  big.height = H * P
  const bx = big.getContext('2d')
  bx.imageSmoothingEnabled = false
  x.putImageData(img, 0, 0)
  bx.drawImage(c, 0, 0, W * P, H * P)
  const t = new THREE.CanvasTexture(big)
  t.colorSpace = THREE.SRGBColorSpace
  t.magFilter = THREE.NearestFilter
  t.anisotropy = 8
  return t
}

function Marquee({ w, h, color }) {
  const ref = useRef()
  const bulbs = useMemo(() => {
    const out = []
    for (let x = -w / 2; x <= w / 2 + 1e-6; x += 0.5) out.push([x, h / 2], [x, -h / 2])
    for (let y = -h / 2 + 0.5; y < h / 2 - 1e-6; y += 0.5) out.push([-w / 2, y], [w / 2, y])
    return out
  }, [w, h])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 6
    ref.current.children.forEach((m, k) => m.material.color.copy((k + Math.floor(t)) % 3 === 0 ? BULB_ON : (m.userData.c ??= new THREE.Color(color))))
  })
  return (
    <group ref={ref}>
      {bulbs.map(([x, y], k) => (
        <mesh key={k} position={[x, y, -0.06]}>
          <boxGeometry args={[0.16, 0.16, 0.1]} />
          <meshBasicMaterial />
        </mesh>
      ))}
    </group>
  )
}

/** Block-framed board naming the stop. */
export function VoxelSign({ stop, i, look, post = '#6f4f35', rim = '#8a6544', y = 0, left = 7.8, ahead = 11 }) {
  const tex = useMemo(() => signTexture(look?.sub ? `0${i + 1}` : i + 1, stop.sign, look), [])
  const h = look?.sub ? 3 : 1.75
  const glow = look?.sub ? '#ffb02e' : '#ffd27a'
  return (
    <AtStop i={i} left={left} ahead={ahead} y={y}>
      {[-2.5, 2.5].map((x) => (
        <group key={x}>
          <Box p={[x, 1.2, 0]} s={[0.5, 3.4, 0.5]} c={post} />
          {/* stone footing and a diagonal brace */}
          <Box p={[x, 0.2, 0]} s={[0.8, 0.4, 0.8]} c="#9a978e" />
          <Box p={[x, 0.45, 0]} s={[0.66, 0.1, 0.66]} c="#8b8880" />
          <Box p={[x - Math.sign(x) * 0.55, 1.1, -0.35]} s={[0.16, 1.6, 0.16]} c={post} r={[0.45, 0, Math.sign(x) * 0.35]} />
          <Box p={[x, 2.6, 0.02]} s={[0.56, 0.12, 0.56]} c="#6e6a62" />
        </group>
      ))}
      <Box p={[0, 1.9, 0]} s={[5, 0.18, 0.18]} c={post} />
      <group position={[0, 2.6 + h / 2, -0.2]} rotation-x={0.5}>
        <Box p={[0, 0, 0.2]} s={[7.5, h + 0.5, 0.4]} c={rim} />
        <Box p={[0, h / 2 + 0.32, 0.15]} s={[7.8, 0.14, 0.6]} c="#5a4a40" />
        {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => (
          <group key={`${sx}${sy}`} position={[sx * 3.55, sy * (h / 2 + 0.05), -0.02]}>
            <Box p={[-sx * 0.15, 0, 0]} s={[0.45, 0.1, 0.06]} c="#8d949d" />
            <Box p={[0, -sy * 0.15, 0]} s={[0.1, 0.45, 0.06]} c="#8d949d" />
          </group>
        ))}
        <mesh position-z={-0.02} rotation-y={Math.PI}>
          <planeGeometry args={[7, h]} />
          <meshStandardMaterial map={tex} roughness={0.9} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.18} />
        </mesh>
        <Marquee w={7.3} h={h + 0.3} color={glow} />
      </group>
    </AtStop>
  )
}

/* ---------- plants ---------- */

const jig = (seed) => {
  const r = rng(seed)
  return (list) => list[(r() * list.length) | 0]
}
/** Round leafy blob of 0.25 blocks: shaded underneath, lighter on top, with a ragged edge. */
function blob(cx, cy, cz, rx, ry, rz, colors, seed, extras = []) {
  const r = rng(seed)
  const S = 0.25
  const out = []
  const [dark, mid, light] = colors
  for (let x = -rx; x <= rx + 1e-6; x += S)
    for (let y = -ry; y <= ry + 1e-6; y += S)
      for (let z = -rz; z <= rz + 1e-6; z += S) {
        const q = (x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2
        if (q > 1 + (r() - 0.5) * 0.35) continue
        if (q < 0.45) continue // hollow inside, nobody sees it
        const h = y / ry
        let c = h > 0.45 ? (r() < 0.6 ? light : mid) : h < -0.35 ? dark : r() < 0.3 ? dark : mid
        for (const [col, chance] of extras) if (r() < chance) c = col
        out.push([cx + x, cy + y, cz + z, S, S, S, c])
      }
  return out
}
/** Trunk of 0.25 blocks with bark streaks and a flared foot. */
function trunk(h, w, bark, seed) {
  const r = rng(seed)
  const out = []
  for (let y = 0.125; y < h; y += 0.25)
    for (let x = -w; x <= w + 1e-6; x += 0.25)
      for (let z = -w; z <= w + 1e-6; z += 0.25) {
        if (Math.abs(x) < w - 0.01 && Math.abs(z) < w - 0.01) continue
        out.push([x, y, z, 0.25, 0.25, 0.25, r() < 0.3 ? bark[1] : bark[0]])
      }
  for (const [x, z] of [[w + 0.25, 0], [-w - 0.25, 0], [0, w + 0.25], [0, -w - 0.25]]) out.push([x, 0.125, z, 0.25, 0.25, 0.25, bark[1]])
  return out
}
export const oakGeo = (leaves = ['#4a8a33', '#5fa33f', '#78ba4e'], bark = '#6b4a30', fruit = '#d8362f') =>
  voxGeo([
    ...trunk(2.0, 0.25, [bark, '#56391f'], 3),
    // branches
    [0.5, 1.75, 0, 0.5, 0.2, 0.2, bark], [-0.375, 1.95, 0.25, 0.2, 0.2, 0.45, bark],
    ...blob(0, 2.6, 0, 1.35, 0.95, 1.35, leaves, 3, [[fruit, 0.03]]),
    ...blob(0.7, 2.35, 0.4, 0.75, 0.6, 0.75, leaves, 4, [[fruit, 0.03]]),
    ...blob(-0.6, 3.15, -0.35, 0.7, 0.55, 0.7, leaves, 5),
  ])
export const pineGeo = (leaves = ['#24604a', '#2f7a4f', '#3e9160']) => {
  const b = [...trunk(1.0, 0.125, ['#5a3d28', '#46301f'], 8)]
  const r = rng(8)
  // Stacked tiers, each wider at the bottom, with snow-free tips and droopy edges.
  ;[[0.9, 1.25], [1.6, 1.0], [2.3, 0.78], [2.95, 0.55], [3.5, 0.32]].forEach(([y0, w], t) => {
    for (let y = 0; y < 0.75; y += 0.25)
      for (let x = -w; x <= w + 1e-6; x += 0.25)
        for (let z = -w; z <= w + 1e-6; z += 0.25) {
          const lim = w * (1 - y / 0.9)
          if (Math.abs(x) > lim + 0.01 || Math.abs(z) > lim + 0.01) continue
          if (Math.abs(x) > lim - 0.2 && Math.abs(z) > lim - 0.2 && r() < 0.7) continue
          b.push([x, y0 + y, z, 0.25, 0.25, 0.25, y === 0 ? leaves[0] : r() < 0.25 ? leaves[2] : leaves[1]])
        }
  })
  b.push([0, 4.0, 0, 0.25, 0.25, 0.25, leaves[2]], [0, 4.25, 0, 0.25, 0.25, 0.25, leaves[2]])
  for (let y = 1; y < 3.6; y += 0.25) b.push([0, y, 0, 0.25, 0.25, 0.25, leaves[0]])
  return voxGeo(b)
}
export const palmGeo = () => {
  const b = []
  // Curved, ringed trunk
  for (let k = 0; k < 16; k++) {
    const x = Math.round(Math.pow(k / 15, 1.6) * 0.75 * 4) / 4
    b.push([x, 0.125 + k * 0.25, 0, 0.25 + (k < 2 ? 0.25 : 0), 0.25, 0.25 + (k < 2 ? 0.25 : 0), k % 3 === 0 ? '#7f5838' : k % 2 ? '#a9794a' : '#946740'])
  }
  const x = 0.75
  const top = 4.1
  // Fronds: arching leaves with a light midrib
  for (let f = 0; f < 8; f++) {
    const a = (f / 8) * Math.PI * 2
    for (let k = 1; k <= 8; k++) {
      const d = k * 0.25
      const y = top + 0.15 - Math.pow(k / 8, 2) * 0.9
      const px = x + Math.cos(a) * d
      const pz = Math.sin(a) * d
      b.push([px, y, pz, 0.25, 0.12, 0.25, k === 1 ? '#3f8a45' : f % 2 ? '#4fa052' : '#5fb45a'])
      if (k > 1 && k < 7) b.push([px - Math.sin(a) * 0.2, y - 0.06, pz + Math.cos(a) * 0.2, 0.22, 0.1, 0.22, '#3f8a45'], [px + Math.sin(a) * 0.2, y - 0.06, pz - Math.cos(a) * 0.2, 0.22, 0.1, 0.22, '#468f49'])
    }
  }
  b.push([x, top + 0.2, 0, 0.5, 0.25, 0.5, '#5fb45a'])
  for (const [dx, dz] of [[0.25, 0.15], [-0.1, 0.25], [0.1, -0.25]]) b.push([x + dx, top - 0.2, dz, 0.22, 0.22, 0.22, '#7a4a2a']) // coconuts
  return voxGeo(b)
}
export const bushGeo = (c = ['#5fa33f', '#70b54a', '#4f9138']) => {
  const p = jig(5)
  return voxGeo([[0, 0.25, 0, 0.5, 0.5, 0.5, p(c)], [0.4, 0.2, 0.1, 0.4, 0.4, 0.4, p(c)], [-0.35, 0.2, -0.15, 0.4, 0.4, 0.4, p(c)], [0, 0.55, 0.05, 0.35, 0.3, 0.35, p(c)], [0.05, 0.18, 0.42, 0.36, 0.36, 0.36, p(c)]])
}
export const rockGeo = (c = ['#8d8d88', '#9d9c96', '#7b7b77']) => {
  const p = jig(6)
  return voxGeo([[0, 0.25, 0, 0.75, 0.5, 0.75, p(c)], [0.45, 0.2, 0.2, 0.4, 0.4, 0.5, p(c)], [-0.1, 0.6, -0.1, 0.5, 0.4, 0.5, p(c)]])
}
export const flowerGeo = () => voxGeo([[0, 0.14, 0, 0.08, 0.28, 0.08, '#4f9138'], [0, 0.34, 0, 0.22, 0.18, 0.22, '#ffffff']])
export const turf = voxGeo([[0, 0.12, 0, 0.1, 0.24, 0.1, '#ffffff'], [0.2, 0.09, 0.12, 0.1, 0.18, 0.1, '#ffffff'], [-0.16, 0.1, 0.16, 0.1, 0.2, 0.1, '#ffffff']])

const BULB_ON = new THREE.Color('#fff6cf')
/** Little square-sailed boat. */
const boat = voxGeo([
  [0, 0.25, 0, 1.5, 0.5, 3, '#8a5a34'], [0, 0.3, 1.75, 1, 0.5, 0.5, '#8a5a34'], [0, 0.3, -1.75, 1, 0.5, 0.5, '#8a5a34'], [0, 0.55, 0, 1, 0.1, 2.5, '#b98355'],
  [0, 2, 0, 0.25, 3.2, 0.25, '#6b4a30'], [0, 1.6, 0.35, 2.2, 0.8, 0.15, '#fff6e2'], [0, 2.35, 0.35, 1.8, 0.7, 0.15, '#f6ead0'], [0, 3, 0.35, 1.2, 0.6, 0.15, '#fff6e2'],
])
const boatMat = blockMaterial({ size: 0.25, vertexColors: true })
export function Boat({ x, z, r = 0 }) {
  const ref = useRef()
  useFrame(({ clock }) => (ref.current.position.y = Math.sin(clock.elapsedTime * 0.9 + x) * 0.08))
  return (
    <group position={[x, 0, z]} rotation-y={r}>
      <mesh ref={ref} geometry={boat} material={boatMat} castShadow />
    </group>
  )
}
export { boxGeo }

/* ---------- small ground details ---------- */

const pebble = voxGeo([[0, 0.05, 0, 0.18, 0.1, 0.14, '#ffffff'], [0.12, 0.04, 0.06, 0.12, 0.08, 0.1, '#e6e6e6']])
const blades = voxGeo([[0, 0.14, 0, 0.05, 0.28, 0.05, '#ffffff'], [0.08, 0.1, 0.05, 0.05, 0.2, 0.05, '#ffffff'], [-0.07, 0.17, -0.04, 0.05, 0.34, 0.05, '#ffffff'], [0.03, 0.09, -0.09, 0.05, 0.18, 0.05, '#ffffff']])
const mushroom = voxGeo([[0, 0.07, 0, 0.06, 0.14, 0.06, '#f3ead8'], [0, 0.17, 0, 0.18, 0.07, 0.18, '#d8362f'], [0.04, 0.215, 0.03, 0.04, 0.02, 0.04, '#ffffff'], [-0.04, 0.215, -0.03, 0.03, 0.02, 0.03, '#ffffff']])
const lily = voxGeo([[0, 0.01, 0, 0.36, 0.02, 0.3, '#4f9a3f'], [0.06, 0.03, 0.04, 0.08, 0.04, 0.08, '#ffb3cf']])
const detailMat = blockMaterial({ size: 0.05, vertexColors: true })

/** Pebbles, tall grass, mushrooms and (on water) lily pads. greens/stones: palettes. */
export function GroundDetails({ land, seed = 11, greens, stones, mushrooms = true, lilies = false }) {
  const d = useMemo(() => {
    const o = { pebble: [], pc: [], blades: [], bc: [], mush: [], lily: [] }
    scatterOn(land, seed, 26000, ({ x, z, y, kind, rand, pick }) => {
      if (kind === 3) return
      const r = rand()
      const q = rand() * 6.28
      const jx = x + rand() - 0.5
      const jz = z + rand() - 0.5
      if (r < 0.32 && kind === 0) {
        o.blades.push(T(jx, y, jz, 0, q, 0, 1, 0.8 + rand() * 0.6, 1))
        o.bc.push(pick(greens))
      } else if (r < 0.45) {
        o.pebble.push(T(jx, y, jz, 0, q, 0, 0.8 + rand() * 0.8, 1, 0.8 + rand() * 0.8))
        o.pc.push(pick(stones))
      } else if (r < 0.47 && mushrooms && kind === 0) o.mush.push(T(jx, y, jz, 0, q, 0))
    })
    if (lilies)
      for (let j = 0; j < NZ; j += 2)
        for (let i = 0; i < NX; i += 2) {
          const h = land.top[land.id(i, j)]
          if (h > -0.5 || h < -2.2) continue
          if (Math.sin(i * 12.9898 + j * 78.233) * 43758.5 % 1 > -0.86) continue
          o.lily.push(T(X0 + i + 0.5, 0.02, Z0 + j + 0.5, 0, i + j, 0))
        }
    return o
  }, [])
  return (
    <>
      <Inst geo={blades} matrices={d.blades} colors={d.bc} mat={detailMat} shadow={false} />
      <Inst geo={pebble} matrices={d.pebble} colors={d.pc} mat={detailMat} shadow={false} />
      {d.mush.length > 0 && <Inst geo={mushroom} matrices={d.mush} mat={detailMat} shadow={false} />}
      {d.lily.length > 0 && <Inst geo={lily} matrices={d.lily} mat={detailMat} shadow={false} />}
    </>
  )
}
