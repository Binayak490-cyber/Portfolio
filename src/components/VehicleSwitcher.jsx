import { useEffect, useRef, useState } from 'react'
import { play } from '../lib/sound.js'
import { VEHICLES, setVehicle, useVehicle } from '../lib/vehicles.js'

/* Pixel-art vehicle icons on a 12 x 9 grid. A = main colour, B = accent, C = dark. */
const PIX = {
  cycle: [
    '..BB....AA..',
    '...A...A....',
    '...AAAAA....',
    '..A.A..A....',
    '.CCA.A..ACC.',
    'C..AC.AC...C',
    'C..C....C..C',
    'C..C....C..C',
    '.CC......CC.',
  ],
  bike: [
    '............',
    '.......BB...',
    '....AAAAA...',
    '...AAAAAAAB.',
    '.CCAA...CC..',
    'C..C.CCC..C.',
    'C.BC.....BC.',
    '.CC......CC.',
    '............',
  ],
  car: [
    '............',
    '...AAAAA....',
    '..ACCBCCA...',
    '.AAAAAAAAAB.',
    'BAAAAAAAAAAA',
    'AAAAAAAAAAAA',
    '.CC.....CC..',
    '.CC.....CC..',
    '............',
  ],
  plane: [
    '............',
    '..........A.',
    '........AAA.',
    '......AAAB..',
    '....AAAAB...',
    '..AAAAAB....',
    'AAAAAABB....',
    '...BBB......',
    '....B.......',
  ],
}
export function PixelVehicle({ id, size = 22 }) {
  return (
    <svg viewBox="0 0 12 9" width={size} height={(size * 9) / 12} aria-hidden="true" shapeRendering="crispEdges">
      {PIX[id].flatMap((row, y) =>
        [...row].map((c, x) =>
          c === '.' ? null : (
            <rect key={`${x}${y}`} x={x} y={y} width="1" height="1" fill={c === 'A' ? 'currentColor' : c === 'B' ? 'var(--pix-accent, #ff6b5a)' : 'var(--pix-dark, #2a1b45)'} opacity={c === 'C' ? 0.85 : 1} />
          ),
        ),
      )}
    </svg>
  )
}

/* Mystery switcher: one button steps through the rides in order, so each new world is a surprise. */
export const MODES = { cycle: 'Meadow Trail', bike: 'Mountain Detour', car: 'Golden Coast Pit Stop', plane: 'Sky Castle Flight' }

/* A 3D die seen from above a corner. The top face shows the ride you're on
 * (1 cycle, 2 bike, 3 car, 4 plane). Each face is a unit square mapped onto the cube. */
const TOP = [
  [[0.5, 0.5]],
  [[0.27, 0.27], [0.73, 0.73]],
  [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
]
const FACES = [
  { m: '12 6 -12 6 16 3', fill: '#ffffff', pips: null }, // top: set by the ride
  { m: '12 6 0 14 4 9', fill: '#f4e7d0', pips: [[0.27, 0.27], [0.73, 0.73]] }, // left
  { m: '12 -6 0 14 16 15', fill: '#d8c19b', pips: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]] }, // right
]
function PixelDie({ spin, n }) {
  return (
    <svg key={spin} className={spin ? 'die-roll' : undefined} viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
      {FACES.map((f, k) => (
        <g key={k} transform={`matrix(${f.m})`}>
          <rect width="1" height="1" fill={f.fill} />
          {(f.pips ?? TOP[n - 1]).map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="0.12" fill="#2a1b45" />)}
        </g>
      ))}
      <path d="M16 3L28 9V23L16 29L4 23V9Z M4 9L16 15L28 9 M16 15V29" fill="none" stroke="#2a1b45" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M6.5 10.2L16 5" stroke="#ffffff" strokeWidth="1" strokeLinecap="round" opacity="0.9" />
      <path d="M28.5 1.5l0.7 1.6 1.6 0.7-1.6 0.7-0.7 1.6-0.7-1.6-1.6-0.7 1.6-0.7z" fill="#ffffff" />
    </svg>
  )
}

export default function VehicleSwitcher() {
  const active = useVehicle()
  const idx = Math.max(0, VEHICLES.findIndex((v) => v.id === active))
  const [toast, setToast] = useState(null)
  const [spin, setSpin] = useState(0)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])

  // Next ride in order; the scroll position (and so the place on the route) is left alone.
  const next = () => {
    const n = (idx + 1) % VEHICLES.length
    setVehicle(VEHICLES[n].id)
    setSpin((k) => k + 1)
    play('dice')
    setTimeout(() => play('unlock'), 480)
    setToast({ key: Date.now(), name: MODES[VEHICLES[n].id] })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(null), 2000)
  }

  return (
    <div className="ride-switch">
      {toast && (
        <div key={toast.key} className="ride-toast" role="status">
          New Ride Unlocked: <b>{toast.name}</b>
        </div>
      )}
      <div className="dock">
        <span className="dock-bolt" aria-hidden="true" />
        <button type="button" className="mystery-btn" onClick={next} aria-label="Change ride">
          <PixelDie spin={spin} n={idx + 1} />
          <span>✨ Change Ride</span>
        </button>
        <span className="dock-bolt dock-bolt-r" aria-hidden="true" />
      </div>
    </div>
  )
}
