import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { lampAmt, lampShow } from '../../lib/theme.js'

/** Soft round glow texture for lamp halos and light pools. */
export const softTex = (() => {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
})()

/** A soft glow around a lamp that fades in after dark. flash(t) -> 0..1 for blinking lamps. */
export function GlowSprite({ p = [0, 0, 0], size = 2, c = '#ffb84a', max = 0.6, flash }) {
  const m = useRef()
  useFrame(({ clock }) => {
    const a = lampAmt()
    m.current.opacity = max * a * (flash ? flash(clock.elapsedTime) : 1)
    m.current.visible = lampShow(a)
  })
  return (
    <sprite position={p} scale={[size, size, 1]}>
      <spriteMaterial ref={m} map={softTex} color={c} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
    </sprite>
  )
}

/* ---------- block surface ----------
 * Every surface is drawn as a grid of blocks: each block gets its own slight tint, a
 * fine grain, and a soft seam, so one big box reads as many small ones. */
const GLSL = /* glsl */ `
  float bh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  vec3 blockTint(vec3 c, vec3 q, vec3 n, float size, float grain) {
    vec3 id = floor((q - n * size * 0.02) / size + 0.001);
    vec2 uv = abs(n.y) > 0.5 ? q.xz : abs(n.x) > 0.5 ? q.zy : q.xy;
    vec2 f = fract(uv / size + 0.001);
    float seed = dot(id, vec3(1.0, 7.0, 13.0));
    float tint = bh(id + 3.7) - 0.5;
    // Pixel texture: 4x4 clusters with an 8x8 dither inside, like a hand-painted block face.
    float coarse = bh(vec3(floor(f * 4.0), seed)) - 0.5;
    float fine = bh(vec3(floor(f * 8.0), seed + 3.0)) - 0.5;
    float pix = coarse * 0.6 + fine * 0.5;
    vec2 w = fwidth(uv / size) + 0.0001;
    float fade = 1.0 - smoothstep(0.18, 0.6, max(w.x, w.y));
    // Bevel: one-pixel rim, lit on the upper/left edges, shaded on the lower/right.
    float px = 1.0 / 8.0;
    float lit = step(1.0 - px, f.y) + step(f.x, px) * 0.6;
    float dark = step(f.y, px) + step(1.0 - px, f.x) * 0.6;
    if (n.y > 0.5) { lit = step(f.x, px) * 0.7 + step(f.y, px) * 0.7; dark = step(1.0 - px, f.x) * 0.7 + step(1.0 - px, f.y) * 0.7; }
    float bevel = (min(lit, 1.0) * 0.09 - min(dark, 1.0) * 0.12) * fade;
    vec2 e = min(f, 1.0 - f);
    float seam = 1.0 - smoothstep(0.0, 0.04, min(e.x - w.x * 0.2, e.y - w.y * 0.2));
    return c * (1.0 + tint * 0.13 + pix * grain * 1.6 * fade + bevel - seam * 0.1 * fade);
  }`

export function blockMaterial({ size = 0.5, world = false, grain = 0.07, ...opts } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, ...opts })
  m.onBeforeCompile = (s) => {
    s.uniforms.uSize = { value: size }
    s.uniforms.uGrain = { value: grain }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vQ;\nvarying vec3 vBn;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vBn = normal;
         vec4 bq = vec4(position, 1.0);
         #ifdef USE_INSTANCING
         ${world ? 'bq = instanceMatrix * bq;' : ''}
         #endif
         vQ = ${world ? '(modelMatrix * bq).xyz' : 'bq.xyz'};`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vQ;\nvarying vec3 vBn;\nuniform float uSize, uGrain;\n${GLSL}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = blockTint(diffuseColor.rgb, vQ, normalize(vBn), uSize, uGrain);')
  }
  m.customProgramCacheKey = () => `block${world}`
  return m
}
export { GLSL as BLOCK_GLSL }

const cache = {}
/** Shared block materials, by colour and size. */
export function blockMat(color, size = 0.5, extra) {
  const key = color + size + (extra ? JSON.stringify(extra) : '')
  return (cache[key] ??= blockMaterial({ size, color, ...extra }))
}
export const modelMat = (size = 0.5) => (cache['model' + size] ??= blockMaterial({ size, vertexColors: true }))
const basics = {}
export const glowMat = (color) => (basics[color] ??= new THREE.MeshBasicMaterial({ color }))

/* ---------- geometry ---------- */

const unit = new THREE.BoxGeometry(1, 1, 1).toNonIndexed()
export const boxGeo = new THREE.BoxGeometry(1, 1, 1)

/** Merge boxes [x, y, z, w, h, d, colour] (centre, size) into one geometry. */
/* The unit box as 6 faces of 6 vertices, each face tagged with its outward axis. */
const FACES = (() => {
  const N = unit.attributes.normal.array
  return Array.from({ length: 6 }, (_, f) => {
    const nx = Math.round(N[f * 18])
    const ny = Math.round(N[f * 18 + 1])
    const nz = Math.round(N[f * 18 + 2])
    return { start: f * 6, n: [nx, ny, nz] }
  })
})()
const key = (x, y, z, w, h, d) => `${Math.round(x * 200)},${Math.round(y * 200)},${Math.round(z * 200)},${Math.round(w * 200)},${Math.round(h * 200)},${Math.round(d * 200)}`

/** One geometry from many boxes. A face pressed against an identical neighbouring box can
 *  never be seen, so it is left out: same look, far fewer triangles (a leafy blob hides most
 *  of its faces this way). */
export function voxGeo(boxes) {
  const solid = new Set(boxes.map(([x, y, z, w, h, d]) => key(x, y, z, w, h, d)))
  const P = unit.attributes.position.array
  const N = unit.attributes.normal.array
  const keep = []
  boxes.forEach((bx, b) => {
    const [x, y, z, w, h, d] = bx
    for (const f of FACES) {
      const [nx, ny, nz] = f.n
      if (solid.has(key(x + nx * w, y + ny * h, z + nz * d, w, h, d))) continue // hidden face
      keep.push(b, f.start)
    }
  })
  const faces = keep.length / 2
  const pos = new Float32Array(faces * 18)
  const nor = new Float32Array(faces * 18)
  const col = new Float32Array(faces * 18)
  const c = new THREE.Color()
  let last = null
  for (let k = 0; k < faces; k++) {
    const [x, y, z, w, h, d, color] = boxes[keep[k * 2]]
    if (color !== last) {
      c.set(color)
      last = color
    }
    const s = keep[k * 2 + 1]
    for (let v = 0; v < 6; v++) {
      const i = (s + v) * 3
      const o = (k * 6 + v) * 3
      pos[o] = x + P[i] * w
      pos[o + 1] = y + P[i + 1] * h
      pos[o + 2] = z + P[i + 2] * d
      nor[o] = N[i]
      nor[o + 1] = N[i + 1]
      nor[o + 2] = N[i + 2]
      col[o] = c.r
      col[o + 1] = c.g
      col[o + 2] = c.b
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}

/** Cubes along a line, snapped to the grid. */
export function voxLine(a, b, r, color, s = 0.07) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  const steps = Math.max(1, Math.ceil((len / s) * 1.5))
  const k = Math.max(1, Math.round((r * 2) / s))
  const seen = new Map()
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const q = [0, 1, 2].map((j) => Math.round((a[j] + (b[j] - a[j]) * t) / s) * s)
    seen.set(q.map((v) => v.toFixed(3)).join(), q)
  }
  return [...seen.values()].map((q) => [...q, k * s, k * s, k * s, color])
}

/** Side profile ([z, y] points) filled with blocks across a width. */
export function voxProfile(points, width, color, s = 0.1) {
  const zs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const inside = (z, y) => {
    let hit = false
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [zi, yi] = points[i]
      const [zj, yj] = points[j]
      if (yi > y !== yj > y && z < ((zj - zi) * (y - yi)) / (yj - yi) + zi) hit = !hit
    }
    return hit
  }
  const out = []
  for (let y = Math.floor(Math.min(...ys) / s) * s + s / 2; y < Math.max(...ys); y += s) {
    let from = null
    for (let z = Math.floor(Math.min(...zs) / s) * s + s / 2; z < Math.max(...zs) + s; z += s) {
      const on = inside(z, y)
      if (on && from === null) from = z
      if (!on && from !== null) {
        out.push([0, y, (from + z - s) / 2, width, s, z - from, color])
        from = null
      }
    }
  }
  return out
}

/** Blocky wheel in the YZ plane. */
export function wheelBoxes(r, w, { tyre, rim, hub, spokes = 4 }) {
  const n = 6
  const s = r / (n + 0.5)
  const out = []
  const tread = '#3a3640'
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const q = Math.hypot(i, j)
      if (q > n + 0.4) continue
      const a = Math.atan2(i, j)
      if (q > n - 1.2) out.push([0, i * s, j * s, w * (q > n - 0.4 ? 1 : 1.04), s, s, (i + j) % 2 && q > n - 0.4 ? tread : tyre]) // tyre with tread
      else if (q > n - 2.2) out.push([0, i * s, j * s, w * 0.62, s, s, rim])
      else if (q < 1.3) out.push([0, i * s, j * s, w * 1.15, s, s, q < 0.5 ? '#d8d4cc' : hub])
      else if (Math.abs(Math.sin(a * spokes)) < 0.32) out.push([0, i * s, j * s, w * 0.4, s, s, rim])
    }
  return out
}

export const T = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))

/* ---------- components ---------- */

/* Instances are split into chunks along the route (x), each with its own bounds, so the
 * GPU skips chunks that are off screen or outside the shadow area. Same picture, far
 * less drawn: before this, every tree in the whole world was drawn twice a frame. */
const CHUNK = 24 // world units of route per chunk
function InstChunk({ matrices, colors, geo, mat, shadow, receive }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const c = new THREE.Color()
    matrices.forEach((m, i) => {
      ref.current.setMatrixAt(i, m)
      if (colors) ref.current.setColorAt(i, c.set(colors[i]))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
    if (!geo.boundingBox) geo.computeBoundingBox()
    ref.current.computeBoundingSphere()
    ref.current.boundingSphere.radius += 1.5 // headroom for sway and bobbing in the shaders
  }, [matrices, colors])
  return <instancedMesh ref={ref} args={[geo, mat, matrices.length]} castShadow={shadow} receiveShadow={receive} />
}
export function Inst({ matrices, colors, geo = boxGeo, mat, shadow = true, receive = true }) {
  const chunks = useMemo(() => {
    const by = new Map()
    matrices.forEach((m, i) => {
      const k = Math.floor(m.elements[12] / CHUNK)
      if (!by.has(k)) by.set(k, { m: [], c: colors ? [] : null })
      const g = by.get(k)
      g.m.push(m)
      if (colors) g.c.push(colors[i])
    })
    return [...by.entries()]
  }, [matrices, colors])
  return chunks.map(([k, g]) => <InstChunk key={k} matrices={g.m} colors={g.c} geo={geo} mat={mat} shadow={shadow} receive={receive} />)
}

export const Box = ({ p, s, c, r, basic, size = 0.25 }) => {
  const geo = useMemo(() => new THREE.BoxGeometry(...s), [s.join()])
  return <mesh position={p} rotation={r} geometry={geo} material={basic ? glowMat(c) : blockMat(c, size)} castShadow={!basic} receiveShadow={!basic} />
}

/** Static build made of boxes. */
export function Build({ boxes, size = 0.5, ...props }) {
  const geo = useMemo(() => voxGeo(boxes), [boxes])
  return <mesh geometry={geo} material={modelMat(size)} castShadow receiveShadow {...props} />
}

/** Warm lantern block. */
export const Lantern = ({ p, s = 0.34 }) => (
  <group position={p}>
    <Box p={[0, 0, 0]} s={[s, s, s]} c="#ffd27a" basic />
    <GlowSprite size={s * 8} c="#ffb04a" max={0.7} />
    <Box p={[0, s * 0.62, 0]} s={[s * 1.15, s * 0.25, s * 1.15]} c="#4a3b34" />
    <Box p={[0, -s * 0.62, 0]} s={[s * 1.15, s * 0.25, s * 1.15]} c="#4a3b34" />
  </group>
)
