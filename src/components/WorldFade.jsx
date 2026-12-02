import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { getVehicle, useVehicle } from '../lib/vehicles.js'
import { ENV, getWorld, setWorld } from '../lib/world.js'
import { DUSK_WORLDS, getNight } from '../lib/theme.js'

/** Covers the scene in the next world's haze, swaps everything, then clears. */
export default function WorldFade() {
  const el = useRef(null)
  const vehicle = useVehicle()

  useEffect(() => {
    if (vehicle === getWorld() && gsap.getProperty(el.current, 'opacity') === 0) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setWorld(vehicle)
      return
    }
    el.current.style.background = getNight() ? (DUSK_WORLDS.has(vehicle) ? 'radial-gradient(circle at 50% 45%, #ff9a52, #8a3c5a)' : 'radial-gradient(circle at 50% 45%, #141d42, #050814)') : `radial-gradient(circle at 50% 45%, ${ENV[vehicle].fade}, ${ENV[vehicle].fog[0]})`
    let raf = 0
    const tl = gsap.to(el.current, {
      opacity: 1,
      duration: 0.4,
      ease: 'sine.in',
      overwrite: true,
      onComplete: () => {
        setWorld(getVehicle())
        // Keep the cover up until the new world runs smoothly (3 quick frames in a row),
        // so a first-time world builds and compiles out of sight. Gives up after ~1.5 s.
        let n = 0
        let calm = 0
        let last = performance.now()
        const wait = (t) => {
          calm = t - last < 25 ? calm + 1 : 0
          last = t
          if (++n < 90 && (n < 5 || calm < 3)) raf = requestAnimationFrame(wait)
          else gsap.to(el.current, { opacity: 0, duration: 0.75, ease: 'sine.out' })
        }
        raf = requestAnimationFrame(wait)
      },
    })
    return () => {
      tl.kill()
      cancelAnimationFrame(raf)
    }
  }, [vehicle])

  return <div ref={el} className="pointer-events-none fixed inset-0 z-[5]" style={{ opacity: 0 }} aria-hidden="true" />
}
