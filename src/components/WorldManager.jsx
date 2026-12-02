import { useEffect, useLayoutEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { useWorld } from '../lib/world.js'
import { splitVariants } from '../lib/materialVariants.js'
import { warm } from '../lib/theme.js'
import MeadowWorld from './worlds/MeadowWorld.jsx'
import CanyonWorld from './worlds/CanyonWorld.jsx'
import CoastWorld from './worlds/CoastWorld.jsx'
import CastleWorld from './worlds/CastleWorld.jsx'

/* One world per vehicle. Only the world on screen is kept: hidden worlds would keep
 * animating every frame (and holding memory) for nobody. A world you come back to is
 * rebuilt behind the fade cover (WorldFade waits until it runs smoothly). */
const WORLDS = { cycle: MeadowWorld, bike: CanyonWorld, car: CoastWorld, plane: CastleWorld }

/* Shapes and textures a world uploaded to the graphics card. */
function collect(root, into) {
  root.traverse((o) => {
    if (o.geometry) into.geo.add(o.geometry)
    for (const m of [].concat(o.material ?? [])) {
      for (const v of Object.values(m)) if (v?.isTexture) into.tex.add(v)
      for (const u of Object.values(m.uniforms ?? {})) if (u?.value?.isTexture) into.tex.add(u.value)
    }
  })
}
/** Holds one world, and on leaving it gives its shapes and textures back to the graphics card.
 *  (Anything shared and used again is simply re-uploaded the next time it is drawn.) */
function Keeper({ children }) {
  const ref = useRef()
  const held = useRef({ geo: new Set(), tex: new Set() })
  useLayoutEffect(
    () => () => {
      const h = held.current
      if (ref.current) collect(ref.current, h)
      h.geo.forEach((g) => g.dispose())
      h.tex.forEach((t) => t.dispose())
    },
    [],
  )
  return <group ref={ref}>{children}</group>
}

export default function WorldManager() {
  const world = useWorld()
  const World = WORLDS[world]
  const scene = useThree((s) => s.scene)
  // While the fade cover is still up, split shared materials so draws stay cheap.
  useEffect(() => {
    warm.n = 10 // draw this world's lamps invisibly for a few frames, so night mode is ready
    const ids = [120, 600].map((ms) => setTimeout(() => splitVariants(scene), ms))
    return () => ids.forEach(clearTimeout)
  }, [world, scene])
  return (
    <Keeper key={world}>
      <World />
    </Keeper>
  )
}
