import { Component, useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Scene from './components/Scene.jsx'
import WorldFade from './components/WorldFade.jsx'
import OverlayUI from './components/OverlayUI.jsx'
import Fallback from './components/Fallback.jsx'
import { TRACK_VH, ride, scrollToRide } from './lib/ride.js'

gsap.registerPlugin(ScrollTrigger)

/* The backup page takes over when the 3D ride can't run:
 * - the browser has no WebGL (old machine, graphics switched off),
 * - anything in the ride crashes,
 * - or the world still hasn't drawn ~20 s after the code started (see loader.html).
 * Add ?lite to the address to preview it. */
function canRun3D() {
  if (new URLSearchParams(location.search).has('lite')) return false
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}
class Guard extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err) {
    console.error('3D ride failed, showing the quick version:', err)
    this.props.onFail()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export default function App() {
  const [lite, setLite] = useState(() => window.__lite === true || !canRun3D())
  useEffect(() => {
    const go = () => setLite(true)
    window.addEventListener('voxel-lite', go)
    return () => window.removeEventListener('voxel-lite', go)
  }, [])
  useEffect(() => {
    if (lite) window.__loader?.done()
  }, [lite])
  if (lite) return <Fallback />
  return <Guard onFail={() => setLite(true)}><Ride /></Guard>
}

function Ride() {
  const track = useRef(null)

  // Page scroll -> target progress. Scene.jsx damps ride.t toward ride.target.
  useLayoutEffect(() => {
    // Every load or reload starts at the clouds: forget GSAP's and the browser's saved scroll spot.
    ScrollTrigger.clearScrollMemory('manual')
    window.scrollTo(0, 0)
    const st = ScrollTrigger.create({
      trigger: track.current,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => (ride.target = scrollToRide(self.progress)),
      onRefresh: (self) => (ride.target = scrollToRide(self.progress)),
    })
    const manual = () => (ride.jump = false)
    window.addEventListener('wheel', manual, { passive: true })
    window.addEventListener('touchmove', manual, { passive: true })
    return () => {
      st.kill()
      window.removeEventListener('wheel', manual)
      window.removeEventListener('touchmove', manual)
    }
  }, [])

  return (
    <>
      <Scene />
      <div ref={track} style={{ height: `${TRACK_VH}vh` }} aria-hidden="true" />
      <WorldFade />
      <OverlayUI />
    </>
  )
}
