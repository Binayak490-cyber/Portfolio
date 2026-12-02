import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { PANELS, levelAt, panelX, rng } from '../../lib/path.js'
import { nearRoad } from '../../lib/terrain.js'
import { X0, stopSpots } from '../../lib/land.js'
import { VIEW } from '../../lib/camera.js'
import { ENV } from '../../lib/world.js'
import { night } from '../../lib/theme.js'

/* Clouds made of many soft, torn puffs of vapour that always face the camera.
 * Edit these to change the weather. */
const CLOUDS = { count: 150, haze: 175, opacity: 0.74, light: '#ffffff', warm: '#fff0d6', shade: '#7f9cc8', haze: '#b9d8f5' }

/** Tileable cloud noise (value noise, 5 octaves), baked once. */
function noiseTexture(size = 256) {
  const rand = rng(1234)
  const acc = new Float32Array(size * size)
  let amp = 0.5
  for (let cells = 4; cells <= 64; cells *= 2, amp *= 0.55) {
    const g = Float32Array.from({ length: cells * cells }, () => rand())
    const k = cells / size
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const fx = x * k
        const fy = y * k
        const x0 = Math.floor(fx)
        const y0 = Math.floor(fy)
        let u = fx - x0
        let v = fy - y0
        u = u * u * (3 - 2 * u)
        v = v * v * (3 - 2 * v)
        const at = (i, j) => g[((j + cells) % cells) * cells + ((i + cells) % cells)]
        const a = at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u
        const b = at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u
        acc[y * size + x] += (a * (1 - v) + b * v) * amp
      }
  }
  let lo = 9
  let hi = -9
  for (const n of acc) {
    lo = Math.min(lo, n)
    hi = Math.max(hi, n)
  }
  const data = new Uint8Array(size * size * 4)
  acc.forEach((n, i) => data.fill(Math.round(((n - lo) / (hi - lo)) * 255), i * 4, i * 4 + 4))
  const t = new THREE.DataTexture(data, size, size)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

function build(keep, sky) {
  const COUNT = sky ? 70 : CLOUDS.count
  const rand = rng(72)
  const puffs = []
  const x0 = X0 + 10
  const span = panelX(PANELS - 1) + 70 - x0
  for (let c = 0; c < COUNT; c++) {
    const cx = x0 + ((c + rand() * 0.9) / COUNT) * span
    // Prefer the open air over the low roofs near the flight path.
    let cz = 0
    for (let k = 0; k < 14; k++) {
      cz = -58 + rand() * 76
      const near = nearRoad(cx, cz)
      const clear = stopSpots.every((p) => Math.abs(p.x - cx) > 9 || Math.abs(p.z - cz) > 9) && (keep?.(cx, cz) ?? true)
      if (clear && near > 1.5) break
    }
    // Ground worlds: high in the sky, on the far horizon and off to the side of the opening road.
    if (sky) cz = rand() < 0.68 ? -50 - rand() * 34 : 20 + rand() * 24
    const kind = rand() // cumulus, medium, or a thin wisp
    const wisp = kind > 0.72
    const w = (wisp ? 7 + rand() * 6 : 3.2 + rand() * (kind < 0.35 ? 4.6 : 2.4)) * (sky ? 1.5 : 1)
    const tall = wisp ? 0.4 : w * (0.3 + rand() * 0.14)
    const cy = sky ? levelAt(cx) + 9 + rand() * 7 : levelAt(cx) - (wisp ? 2.4 : 2.6 + tall * 0.9) - rand() ** 1.4 * 5.5
    const n = wisp ? 14 : Math.round(16 + w * 3.4)
    // A few lobes give each cumulus its own heaped outline.
    const lobes = Array.from({ length: 3 + ((rand() * 3) | 0) }, () => ({ x: (rand() * 2 - 1) * 0.7, h: 0.45 + rand() * 0.55, r: 0.3 + rand() * 0.3 }))
    for (let i = 0; i < n; i++) {
      const L = lobes[i % lobes.length]
      const a = rand() * Math.PI * 2
      const r = Math.sqrt(rand())
      const ux = wisp ? rand() * 2 - 1 : L.x + Math.cos(a) * r * L.r * 1.2
      const uz = Math.sin(a) * r * (wisp ? 0.25 : 0.5)
      const up = wisp ? rand() : rand() ** 0.8 * L.h * Math.max(0.15, 1 - Math.abs(ux) * 0.55) // flat base, heaped top
      const edge = Math.min(1, Math.hypot(ux, uz))
      puffs.push({
        x: cx + ux * w,
        y: cy + up * tall * 1.6,
        z: cz + uz * w,
        size: wisp ? 2.2 + rand() * 2 : (1.5 + rand() * 1.5) * (1.25 - edge * 0.5) * (0.7 + w * 0.07),
        stretch: wisp ? 2.1 : 1.1 + rand() * 0.35,
        rot: (rand() - 0.5) * (wisp ? 0.35 : 1.6),
        seed: rand(),
        top: wisp ? 0.75 : up, // how lit it is
        alpha: (wisp ? 0.34 : 1) * (1 - edge * 0.35),
        cloud: c,
      })
    }
  }
  // Haze: wide, faint sheets of white air drifting below the flight path everywhere.
  for (let h = 0; h < (sky ? 0 : CLOUDS.haze); h++) {
    let x = 0
    let z = 0
    for (let k = 0; k < 12; k++) {
      x = x0 + rand() * span
      z = -64 + rand() * 92
      if (stopSpots.every((p) => Math.abs(p.x - x) > 8 || Math.abs(p.z - z) > 8) && (keep?.(x, z) ?? true)) break
    }
    puffs.push({ x, y: levelAt(x) - 3.2 - rand() * 5, z, size: 4.5 + rand() * 4, stretch: 1.9 + rand() * 0.6, rot: (rand() - 0.5) * 0.5, seed: rand(), top: 0.55, alpha: 0.32 + rand() * 0.14, cloud: COUNT + (h % 9) })
  }

  // The camera's pitch never changes, so one back-to-front sort is always right.
  const p = THREE.MathUtils.degToRad(VIEW.pitch)
  puffs.sort((a, b) => a.y * Math.sin(p) + a.z * Math.cos(p) - (b.y * Math.sin(p) + b.z * Math.cos(p)))

  const g = new THREE.InstancedBufferGeometry()
  const quad = new THREE.PlaneGeometry(2, 2)
  g.setIndex(quad.index)
  g.setAttribute('position', quad.attributes.position)
  g.instanceCount = puffs.length
  const attr = (name, size, fn) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap(fn)), size))
  attr('aPos', 3, (q) => [q.x, q.y, q.z])
  attr('aShape', 4, (q) => [q.size, q.stretch, q.rot, q.seed])
  attr('aLook', 3, (q) => [q.top, q.alpha, q.cloud])
  return g
}

const vert = /* glsl */ `
  attribute vec3 aPos;
  attribute vec4 aShape;
  attribute vec3 aLook;
  uniform float uTime;
  varying vec2 vUv;
  varying vec2 vView;
  varying vec3 vLook;
  varying float vSeed, vY;
  void main() {
    vUv = position.xy;
    vLook = aLook;
    vSeed = aShape.w;
    vec3 p = aPos;
    // whole clouds drift together; puffs inside billow a little
    p.x += sin(uTime * 0.035 + aLook.z * 1.7) * 3.2;
    p.y += sin(uTime * 0.18 + aShape.w * 40.0) * 0.14;
    vY = p.y;
    float s = aShape.x * (1.0 + sin(uTime * 0.22 + aShape.w * 25.0) * 0.05);
    vec2 q = position.xy * vec2(aShape.y, 1.0) * s;
    float c = cos(aShape.z), n = sin(aShape.z);
    q = mat2(c, n, -n, c) * q;
    vView = q / (s * aShape.y);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    mv.xy += q;
    gl_Position = projectionMatrix * mv;
  }`
const frag = /* glsl */ `
  uniform sampler2D uNoise;
  uniform float uTime, uOpacity, uNight, uDusk;
  uniform vec3 uLight, uWarm, uShade, uHaze;
  uniform vec2 uSun;
  varying vec2 vUv;
  varying vec2 vView;
  varying vec3 vLook;
  varying float vSeed, vY;
  void main() {
    float r = length(vUv);
    if (r > 1.0) discard;
    vec2 o = vec2(vSeed * 7.3, vSeed * 3.1);
    float drift = uTime * 0.006;
    vec2 warp = texture2D(uNoise, vUv * 0.16 + o.yx + drift).rg - 0.5;
    float n1 = texture2D(uNoise, vUv * 0.2 + warp * 0.12 + o + drift).r;
    float n2 = texture2D(uNoise, vUv * 0.62 + warp * 0.1 - o - drift * 1.6).r;
    float n = n1 * 0.65 + n2 * 0.35;
    // soft ball of vapour, eaten away by noise so the rim is torn rather than round
    float body = 1.0 - smoothstep(0.0, 1.0, r);
    float d = body * 1.5 + (n - 0.56) * 1.35 * smoothstep(0.0, 0.55, r + 0.12);
    float a = smoothstep(0.06, 0.85, d) * smoothstep(1.0, 0.72, r);
    // sun from the upper left, shadowed flat base, darker folds
    float lit = 0.3 + dot(vView, uSun) * 0.36 + vLook.x * 0.66 + (n1 - 0.5) * 0.95;
    lit = clamp(lit, 0.0, 1.0);
    vec3 col = mix(uShade, uLight, smoothstep(0.08, 0.82, lit));
    col = mix(col, uWarm, smoothstep(0.75, 1.0, lit) * 0.5);
    col = mix(col, uHaze, smoothstep(-6.0, -20.0, vY) * 0.65);
    // moonlit at night: cool, dim, a silver rim on the lit tops
    col = mix(col, col * vec3(0.2, 0.26, 0.42) + vec3(0.05, 0.07, 0.12) * smoothstep(0.6, 1.0, lit), uNight);
    // evening: lilac-purple bodies with glowing orange rims
    col = mix(col, mix(vec3(0.42, 0.26, 0.52), vec3(1.0, 0.58, 0.32), smoothstep(0.35, 0.95, lit)), uDusk * 0.85);
    gl_FragColor = vec4(col, a * vLook.y * uOpacity);
    #include <colorspace_fragment>
  }`

export default function SoftClouds({ keep, sky = false }) {
  const mat = useRef()
  const geo = useMemo(() => build(keep, sky), [])
  const uniforms = useMemo(() => {
    const p = THREE.MathUtils.degToRad(VIEW.pitch)
    const s = ENV.plane.dir
    // sun direction on screen, for a camera looking north and down
    const sun = new THREE.Vector2(s.x, s.y * Math.cos(p) - s.z * Math.sin(p)).normalize()
    return {
      uNoise: { value: noiseTexture() },
      uTime: { value: 0 },
      uOpacity: { value: CLOUDS.opacity },
      uLight: { value: new THREE.Color(CLOUDS.light) },
      uWarm: { value: new THREE.Color(CLOUDS.warm) },
      uShade: { value: new THREE.Color(CLOUDS.shade) },
      uHaze: { value: new THREE.Color(CLOUDS.haze) },
      uSun: { value: sun },
      uNight: { value: 0 },
      uDusk: { value: 0 },
    }
  }, [])
  useFrame((_, dt) => {
    mat.current.uniforms.uTime.value += Math.min(dt, 0.1)
    mat.current.uniforms.uNight.value = night.k
    mat.current.uniforms.uDusk.value = night.dusk
  })
  return (
    <mesh geometry={geo} frustumCulled={false} renderOrder={3}>
      <shaderMaterial ref={mat} vertexShader={vert} fragmentShader={frag} uniforms={uniforms} transparent depthWrite={false} />
    </mesh>
  )
}
