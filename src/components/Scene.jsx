import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import VehicleManager from './VehicleManager.jsx'
import { prewarm } from '../lib/sound.js'

/** Hides the loading screen once the world has actually been drawn a few times. */
function Ready() {
  const n = useRef(0)
  useFrame(() => {
    if (n.current === 2) prewarm() // audio engine set up while the loading screen still covers it
    if (n.current++ === 4) window.__loader?.done()
  })
  return null
}
import WorldManager from './WorldManager.jsx'
import FinishLine from './FinishLine.jsx'
import StopEffects from './StopEffects.jsx'
import { bendFor, frameFor } from '../lib/detour.js'
import { TAKEOFF, parkAt } from '../lib/parking.js'
import { ENV, getWorld } from '../lib/world.js'
import { DUSK_WORLDS, getNight, night, themeU, warm } from '../lib/theme.js'
import { T0, getActive, ride, spring, updateActive } from '../lib/ride.js'
import { INTRO_START, curvatureAt, distAt, frameAtDist, makeFrame } from '../lib/path.js'
import { VIEW, slideAt, viewAt } from '../lib/camera.js'

const { damp, clamp, lerp, smoothstep } = THREE.MathUtils
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* Feel of the ride. Higher ease and camera = softer; lower top = slower. */
const SLOWMO = { ease: 0.75, top: 0.056, camera: 0.5 } // top: faster catch-up between stops

/* Chase camera for the run-in, in road units. climb and glide: shares of the run-in left
 * when the camera starts to climb, and when it starts gliding into the wide shot. */
const CHASE = { back: 11.5, up: 4.3, ahead: 11, lookUp: 1.9, fov: 52, plane: 2.6, highBack: 22, highUp: 24, highAhead: 6, climb: 0.62, glide: 0.24 }

const SUN_DIR = new THREE.Vector3(-0.5, 0.075, -0.86).normalize()
const MOON_DIR = new THREE.Vector3(0.92, 0.17, 0.34).normalize() // upper right of the opening shot

/* Night: deep navy sky and haze, a cool dim moonlight, readable but dark. */
const NIGHT = {
  dir: null,
  fog: new THREE.Color('#050814'),
  top: new THREE.Color('#050814'), mid: new THREE.Color('#0a1230'), hor: new THREE.Color('#141d42'), bot: new THREE.Color('#050814'),
  sun: new THREE.Color('#7dd3fc'), sunI: 0.95, sky: new THREE.Color('#3d5490'), ground: new THREE.Color('#1b1a36'), hemiI: 0.9,
}
/* Evening for the cycle and car worlds: the sun sinking at the right of the opening shot. */
const DUSK_DIR = new THREE.Vector3(0.88, 0.065, 0.5).normalize()
const col = (h) => new THREE.Color(h)
const EVENING = {
  cycle: {
    dir: new THREE.Vector3(0.8, 0.3, 0.45).normalize(),
    fog: col('#b65a4c'),
    top: col('#33286a'), mid: col('#c2506c'), hor: col('#ff8434'), bot: col('#5a2a3c'),
    sun: col('#ff8a48'), sunI: 2.3, sky: col('#c77a92'), ground: col('#3b2444'), hemiI: 0.85,
  },
  car: {
    dir: new THREE.Vector3(0.8, 0.32, 0.45).normalize(),
    fog: col('#b8745c'),
    top: col('#26346a'), mid: col('#8a6a9c'), hor: col('#ff9a48'), bot: col('#46304a'),
    sun: col('#ffa058'), sunI: 2.3, sky: col('#9a8cbc'), ground: col('#4a3044'), hemiI: 0.9,
  },
}
const FADE = 1.5 // seconds for day <-> night

/* Quality steps for weaker devices: sharper resolution first, then shadow detail and the
 * frosted-glass blur behind the UI. Add ?lowfx to the address to preview the light version. */
const quality = { low: new URLSearchParams(location.search).has('lowfx') }
if (quality.low) document.documentElement.classList.add('lowfx')
function lowerQuality() {
  if (quality.low) return
  quality.low = true
  document.documentElement.classList.add('lowfx')
  quality.onLow?.()
}

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const skyFrag = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uSunDir, uMoonDir, uTop, uMid, uHor, uBot;
  uniform vec3 uDuskDir;
  uniform float uSun, uNight, uDusk, uTime;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    vec3 c = mix(uHor, uMid, smoothstep(0.0, 0.2, h));
    c = mix(c, uTop, smoothstep(0.14, 0.62, h));
    c = mix(c, uBot, smoothstep(0.35, 0.85, -d.y));
    float s = max(dot(d, uSunDir), 0.0);
    c += vec3(1.0, 0.55, 0.25) * pow(s, 10.0) * 0.32 * uSun;
    c = mix(c, vec3(1.0, 0.9, 0.62), smoothstep(0.9915, 0.9922, s) * uSun);
    if (uDusk > 0.001) {
      // sunset: a big sun sinking at the horizon, the sky around it glowing
      float k = max(dot(d, uDuskDir), 0.0);
      c += vec3(1.0, 0.45, 0.12) * (pow(k, 6.0) * 0.35 + pow(k, 60.0) * 0.45) * uDusk;
      c = mix(c, vec3(1.0, 0.93, 0.7), smoothstep(0.99855, 0.9987, k) * uDusk);
      // the evening star, and one more
      for (int i = 0; i < 2; i++) {
        vec3 sd = normalize(vec3(0.7 - float(i) * 0.25, 0.42 + float(i) * 0.1, -0.35 - float(i) * 0.4));
        float e = dot(d, sd);
        c += vec3(1.0, 0.97, 0.9) * smoothstep(0.99996, 0.99999, e) * uDusk * (0.8 + 0.2 * sin(uTime * 2.0 + float(i) * 3.0));
      }
    }
    if (uNight > 0.001) {
      // pixel stars: square dots on a grid, each twinkling at its own pace
      vec3 p = d * 140.0;
      vec3 cell = floor(p);
      float h1 = hash(cell);
      if (h1 > 0.955) {
        vec3 off = vec3(hash(cell + 1.3), hash(cell + 2.7), hash(cell + 4.1)) - 0.5;
        vec3 q = abs(fract(p) - 0.5 - off * 0.4);
        float size = h1 > 0.993 ? 0.34 : 0.22;
        float tw = 0.55 + 0.45 * sin(uTime * (1.2 + h1 * 25.0) + hash(cell + 9.0) * 6.283);
        float star = step(max(q.x, max(q.y, q.z)), size) * tw * smoothstep(0.02, 0.16, d.y);
        vec3 tint = mix(vec3(0.85, 0.92, 1.0), vec3(1.0, 0.93, 0.75), hash(cell + 5.5));
        c += tint * star * uNight;
      }
      // square voxel moon: a pixel disc with a few darker craters and a soft halo
      vec3 r = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0)));
      vec3 u = cross(r, uMoonDir);
      float facing = dot(d, uMoonDir);
      vec2 m = vec2(dot(d, r), dot(d, u)) / 0.0055;
      vec2 g = floor(m) + 0.5;
      float disc = step(length(g), 6.6) * step(0.0, facing);
      float crater = step(0.8, hash(vec3(floor(m * 0.5), 3.0))) * 0.16 + step(length(g - vec2(2.0, 1.0)), 1.6) * 0.12 + step(length(g - vec2(-2.5, -2.0)), 1.2) * 0.1;
      float shade = 1.0 - crater - step(4.6, length(g + vec2(-1.5, 1.5))) * 0.08;
      vec3 moon = vec3(0.98, 0.95, 0.84) * shade;
      float halo = pow(max(facing, 0.0), 220.0) * 0.35 + pow(max(facing, 0.0), 2200.0) * 0.4;
      c += vec3(0.55, 0.7, 1.0) * halo * uNight * (1.0 - disc);
      c = mix(c, moon, disc * uNight);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`

function World() {
  const rider = useRef()
  const light = useRef()
  const hemi = useRef()
  const sky = useRef()
  const fog = useRef()
  const lamp = useRef()
  // Smaller shadow map once the device asks for lighter quality.
  quality.onLow = () => {
    const s = light.current?.shadow
    if (!s) return
    s.mapSize.set(1024, 1024)
    s.map?.dispose()
    s.map = null
  }
  const f = useMemo(makeFrame, [])
  const v = useMemo(
    () => ({ basis: new THREE.Matrix4(), x: new THREE.Vector3(), look: new THREE.Vector3(), turn: new THREE.Quaternion(), yaw: 0, off: new THREE.Vector3(), main: makeFrame(), euler: new THREE.Euler(0, 0, 0, 'YXZ'), shiftY: 0, move: { x: T0, v: 0 }, ce: new THREE.Vector3(), ct: new THREE.Vector3(), cf: makeFrame(), slide: { x: 0, v: 0 } }),
    [],
  )
  const uniforms = useMemo(
    () => ({
      uSunDir: { value: SUN_DIR },
      uTop: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uHor: { value: new THREE.Color() },
      uBot: { value: new THREE.Color() },
      uSun: { value: 1 },
      uMoonDir: { value: MOON_DIR },
      uNight: { value: 0 },
      uDusk: { value: 0 },
      uDuskDir: { value: DUSK_DIR },
      uTime: { value: 0 },
    }),
    [],
  )
  const target = useMemo(() => new THREE.Object3D(), [])

  useFrame(({ camera, size }, rawDt) => {
    const dt = Math.min(rawDt, 0.1)

    /* progress */
    const prev = ride.dist
    if (reduced) v.move.x = ride.target
    else {
      // Slow motion: a top speed for normal scrolling, lifted for nav jumps.
      const gap = Math.abs(ride.target - v.move.x)
      spring(v.move, ride.target, SLOWMO.ease, ride.jump ? Math.max(0.12, gap * 1.1) : SLOWMO.top + Math.max(0, gap - 0.18) * 0.7, dt)
    }
    ride.t = clamp(v.move.x, T0, 1)
    ride.dist = distAt(ride.t)
    ride.speed = dt ? (ride.dist - prev) / dt : 0
    updateActive()
    const t = ride.t
    const d = ride.dist

    const mode = getWorld()
    /* cornering: signed curvature, eased off when parked */
    const grip = 0.35 + 0.65 * Math.min(Math.abs(ride.speed) / 12, 1)
    ride.turn = damp(ride.turn, (mode === 'bike' ? bendFor(d + 0.9, 'bike', 1.6) * Math.min(1, Math.abs(ride.speed) / 2.2) : curvatureAt(d + 1.5, 3)) * grip, 6, dt)

    /* rider: local Y = road normal, local Z = tangent */
    frameFor(d, mode, f)
    v.x.crossVectors(f.up, f.fwd)
    rider.current.position.copy(f.pos)
    rider.current.quaternion.setFromRotationMatrix(v.basis.makeBasis(v.x, f.up, f.fwd))

    /* steer into the stop, or for the plane dip to the helipad */
    const world = mode
    const park = parkAt(d, world, ride.park)
    rider.current.position.addScaledVector(v.x, park.left).addScaledVector(f.up, park.y)
    // Ease the turn into and out of a stop.
    v.yaw = reduced ? park.yaw : damp(v.yaw, park.yaw, 5, dt)
    rider.current.quaternion.multiply(v.turn.setFromEuler(v.euler.set(park.pitch, world === 'plane' ? park.yaw : v.yaw, 0)))
    rider.current.scale.setScalar(VIEW.vehicle)
    if (world === 'car') ride.afterCarPose?.()

    /* one fixed wide shot per screen, sliding across between them */
    const aspect = size.width / size.height
    const phone = size.width < 768
    const slide = reduced ? slideAt(t) : spring(v.slide, slideAt(t), SLOWMO.camera, 10, dt)
    viewAt(t, slide, aspect, phone, v.look, camera.position)
    if (phone) {
      v.off.copy(f.pos).addScaledVector(v.x, park.left).sub(frameAtDist(d, v.main).pos)
      v.look.add(v.off)
      camera.position.add(v.off)
    }
    // Run-in: low chase camera behind the rider. It climbs up behind them first, then
    // glides into the wide shot, so it never swings past the rider.
    // The plane's camera waits on the runway to watch it lift off before climbing.
    const rise = THREE.MathUtils.smootherstep(t, T0 * (mode === 'plane' ? 0.3 : CHASE.climb), T0 * CHASE.glide * (mode === 'plane' ? 0.6 : 1))
    const wide = THREE.MathUtils.smootherstep(t, T0 * CHASE.glide * 1.25, 0)
    const chase = 1 - wide
    if (chase > 0) {
      // Plane take-off: the camera stays low on the runway and falls behind after lift-off,
      // so the plane climbs up the screen and pulls away from the lane.
      const far = (mode === 'car' ? 1.18 : 1) * (phone ? 1.7 : 1)
      let dc = d
      let lift = 0
      let aim = 0
      if (mode === 'plane') {
        const liftD = INTRO_START + TAKEOFF.chase
        // Fall behind gradually: the camera's speed eases from 100% down to 70% over 24 units.
        const x = Math.max(0, d - liftD)
        dc = d - 0.3 * (x < 24 ? (x * x) / 48 : x - 12)
        lift = 2 // stays on the runway so the plane visibly climbs away
        aim = Math.max(0, ride.park.y + 2.2) * 0.4 // tilts up a little to keep it in frame
      }
      frameAtDist(dc, v.cf)
      v.ce.copy(v.cf.pos).addScaledVector(v.cf.fwd, -lerp(CHASE.back * far, CHASE.highBack, rise))
      v.ce.y += lerp(CHASE.up * far + lift, CHASE.highUp, rise)
      v.ct.copy(v.cf.pos).addScaledVector(v.cf.fwd, lerp(CHASE.ahead + (d - dc) * 0.6, CHASE.highAhead, rise))
      v.ct.y += lerp(mode === 'plane' ? aim - 0.2 : CHASE.lookUp, 0.6, rise)
      camera.position.lerp(v.ce, chase)
      v.look.lerp(v.ct, chase)
    }
    camera.up.set(0, 1, 0)
    camera.lookAt(v.look)
    camera.fov = lerp(VIEW.fov, CHASE.fov, chase * (1 - rise))
    rider.current.scale.setScalar(VIEW.vehicle)

    // Phones: the card is a bottom sheet, so lift the picture above it.
    v.shiftY = damp(v.shiftY, phone && getActive() >= 0 ? 0.24 : 0, 3, dt)
    camera.setViewOffset(size.width, size.height, 0, v.shiftY * size.height, size.width, size.height)

    /* sky, haze and light of the world on screen */
    const env = ENV[world]
    const A = env.day
    const B = env.late ?? env.day
    const late = smoothstep(slide, 1, 3) // golden hour sinks to dusk by the last screen
    light.current.color.lerpColors(A.sun, B.sun, late)
    light.current.intensity = lerp(A.sunI, B.sunI, late)
    hemi.current.color.lerpColors(A.sky, B.sky, late)
    hemi.current.groundColor.lerpColors(A.ground, B.ground, late)
    hemi.current.intensity = lerp(A.hemiI, B.hemiI, late)
    // day <-> night, eased over FADE seconds
    const goal = getNight() ? 1 : 0
    v.nk = reduced ? goal : THREE.MathUtils.clamp((v.nk ?? goal) + Math.sign(goal - (v.nk ?? goal)) * dt / FADE, 0, 1)
    if (Math.abs(goal - v.nk) < 1e-3) v.nk = goal
    const n = smoothstep(v.nk, 0, 1)
    const dusky = DUSK_WORLDS.has(world)
    const L = dusky ? EVENING[world] : NIGHT
    night.k = dusky ? 0 : n
    night.dusk = dusky ? n : 0
    themeU.uNightK.value = night.k
    themeU.uDusk.value = night.dusk
    light.current.color.lerp(L.sun, n)
    light.current.intensity = lerp(light.current.intensity, L.sunI, n)
    hemi.current.color.lerp(L.sky, n)
    hemi.current.groundColor.lerp(L.ground, n)
    hemi.current.intensity = lerp(hemi.current.intensity, L.hemiI, n)
    // low evening sun: long warm shadows
    v.ldir = (v.ldir ?? new THREE.Vector3()).copy(env.dir)
    if (L.dir) v.ldir.lerp(L.dir, n).normalize()
    if (v.world !== world || v.n !== n) {
      v.world = world
      v.n = n
      fog.current.color.set(env.fog[0]).lerp(L.fog, n)
      const u = sky.current.material.uniforms
      u.uTop.value.copy(env.top).lerp(L.top, n)
      u.uMid.value.copy(env.mid).lerp(L.mid, n)
      u.uHor.value.copy(env.hor).lerp(L.hor, n)
      u.uBot.value.copy(env.bot).lerp(L.bot, n)
      u.uSun.value = 1 - n
      u.uNight.value = night.k
      u.uDusk.value = night.dusk
    }
    sky.current.material.uniforms.uTime.value += dt
    if (warm.n > 0) warm.n--
    // Opening: thick haze while the cloud gate is shut, clearing as it opens
    const gate = 1 - smoothstep((t - T0) / -T0, 0.05, 0.6)
    fog.current.near = env.fog[1] * (1 - 0.9 * gate)
    fog.current.far = env.fog[2] * (1 - 0.75 * gate)
    lamp.current.intensity = Math.max(night.k, night.dusk * 0.75) * 7

    sky.current.position.copy(camera.position)
    target.position.copy(v.look)
    light.current.position.copy(target.position).addScaledVector(v.ldir, 80)
  })

  return (
    <>
      <fog ref={fog} attach="fog" args={['#ff9f80', 70, 420]} />
      <hemisphereLight ref={hemi} args={['#ffd3c2', '#7a5a86', 1.45]} />
      <directionalLight
        ref={light}
        castShadow
        target={target}
        color="#ffc48a"
        intensity={2.7}
        shadow-mapSize={quality.low ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.05}
        shadow-camera-left={-46}
        shadow-camera-right={46}
        shadow-camera-top={46}
        shadow-camera-bottom={-46}
        shadow-camera-near={1}
        shadow-camera-far={170}
      />
      <primitive object={target} />
      <mesh ref={sky} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[900, 32, 24]} />
        <shaderMaterial vertexShader={skyVert} fragmentShader={skyFrag} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} fog={false} />
      </mesh>
      <WorldManager />
      <FinishLine />
      <group ref={rider}>
        {/* the vehicle's own warm light, on after dark */}
        <pointLight ref={lamp} position={[0, 1.4, 2.4]} color="#ffd9a0" distance={9} decay={1.2} intensity={0} />
        <VehicleManager />
        <StopEffects />
      </group>
    </>
  )
}

export default function Scene() {
  // Phones start a little lighter; any device that struggles steps down (see lowerQuality).
  const [dpr, setDpr] = useState(() => (new URLSearchParams(location.search).has('lowfx') ? 1 : Math.min(window.devicePixelRatio, window.innerWidth < 768 ? 1.25 : 1.5)))
  return (
    <div className="fixed inset-0 h-lvh" aria-hidden="true">
      <Canvas onCreated={(s) => (window.__loader?.set(0.9), (import.meta.env.DEV || location.search.includes('perf')) && (window.__three = s))} flat shadows="percentage" dpr={dpr} camera={{ fov: 48, near: 0.3, far: 1600 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <PerformanceMonitor onDecline={() => (setDpr(1), lowerQuality())} />
        <World />
        <Ready />
      </Canvas>
    </div>
  )
}
