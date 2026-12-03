import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { createPortal } from 'react-dom'
import { ScrollToPlugin } from 'gsap/ScrollToPlugin'
import { profile, stops } from '../portfolioData.js'
import VehicleSwitcher, { MODES, PixelVehicle } from './VehicleSwitcher.jsx'
import { VEHICLES, setVehicle, useVehicle } from '../lib/vehicles.js'
import { countResumeDownload, publicResumeCount, riderNumber, rideTotal } from '../lib/visits.js'
import { DUSK_WORLDS, setNight, useNight } from '../lib/theme.js'
import CloudGate from './CloudGate.jsx'
import { play, prewarm, setSound, stopOpened, useSound, worldChanged } from '../lib/sound.js'
import { useWorld } from '../lib/world.js'
import { T0, ride, scrollForStop, useActiveStop } from '../lib/ride.js'

gsap.registerPlugin(ScrollToPlugin)

const settle = () => (ride.jump = false)

function jumpTo(stop) {
  const at = scrollForStop(stop)
  const max = document.documentElement.scrollHeight - window.innerHeight
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const dist = Math.abs(window.scrollY / max - at)
  gsap.killTweensOf(settle)
  ride.jump = true
  gsap.to(window, {
    scrollTo: { y: at * max, autoKill: true },
    duration: reduced ? 0 : 1 + dist * 2.6,
    ease: 'sine.inOut',
    onComplete: () => gsap.delayedCall(2.5, settle),
    overwrite: true,
  })
}

// True only in the artifact build, where plain downloads and mailto: are blocked.
const ARTIFACT = import.meta.env.MODE === 'artifact'

function ResumeCount() {
  const [n, setN] = useState(null)
  useEffect(() => void publicResumeCount(profile.resumeCount ?? {}).then(setN), [])
  return n ? <span className="resume-count">📄 Downloaded {n.toLocaleString('en-IN')}+ times</span> : null
}
function ResumeButton() {
  const [note, setNote] = useState('')
  if (!ARTIFACT)
    return (
      <>
        <a className="btn" href={profile.resume} download onClick={countResumeDownload}>Download Resume</a>
        <ResumeCount />
      </>
    )
  const save = async () => {
    try {
      const downloads = await window.claude?.use('downloads')
      if (!downloads) throw new Error('unavailable')
      const data = await (await fetch('.' + profile.resume)).blob()
      await downloads.save({ filename: profile.resume.slice(1), data })
    } catch {
      setNote('Download did not start')
      setTimeout(() => setNote(''), 3000)
    }
  }
  return <button type="button" className="btn" onClick={save}>{note || 'Download Resume'}</button>
}

/* A link in the Experience panel. A bundled file (like the proposal PDF) opens in a new tab on the
   web; inside the artifact, where plain file links are blocked, it is saved like the resume. */
function RoleLink({ l }) {
  const [note, setNote] = useState('')
  if (!l.file || !ARTIFACT) return <a className="btn" href={l.url} target="_blank" rel="noreferrer">{l.label} ↗</a>
  const save = async () => {
    try {
      const downloads = await window.claude?.use('downloads')
      if (!downloads) throw new Error('unavailable')
      const data = await (await fetch('.' + l.url)).blob()
      await downloads.save({ filename: l.url.slice(1), data })
    } catch {
      setNote('Download did not start')
      setTimeout(() => setNote(''), 3000)
    }
  }
  return <button type="button" className="btn" onClick={save}>{note || `${l.label} ↗`}</button>
}

/* ---------- card bodies ---------- */

/* ---------- 1 · About: a pixel player card ---------- */
/* The pixel player in a cap and hoodie, 24 x 28 (slim, fit build; room on the right for the raised ✌). AVATAR_IDLE stands normally; AVATAR is the ✌ "cheese" pose shown on hover. */
const AVATAR_IDLE = [
  '........cccccc..........',
  '.......ccccccwwc........',
  '.......cccccccwwc.......',
  '....ccccccccccccc.......',
  '.......hhhhhhhhhh.......',
  '.......hbbsssbbshh......',
  '.......sssssssssSh......',
  '.......sksssssksSh......',
  '.......sssssssssSh......',
  '.......ssssmmmssS.......',
  '........sssssssS........',
  '..........SSSS..........',
  '.........alllla.........',
  '.......aaaallaaaa.......',
  '......aaaaaaAaaaaa......',
  '......A.aaaAaaaa.A......',
  '......A.aaaAaaaa.A......',
  '......A.aaaaaaaa.A......',
  '......s.AAAAAAAA.s......',
  '........pppPpppp........',
  '........pppPPppp........',
  '.........ppPPpp.........',
  '.........pP..pP.........',
  '.........pP..pP.........',
  '.........pP..pP.........',
  '.........PP..PP.........',
  '........ddd..ddd........',
  '........eee..eee........',
]
const AVATAR = [
  '........cccccc..ss...ss.',
  '.......ccccccwwcss...sS.',
  '.......cccccccwwcss..sS.',
  '....cccccccccccccss.sS..',
  '.......hhhhhhhhhh.sssS..',
  '.......hbbsssbbshhSsss..',
  '.......sssssssssShsSSS..',
  '.......sksssssksSh.aA...',
  '.......sssssssssShaA....',
  '.......ssmmmmmmsSaA.....',
  '........smmmmmsS.aA.....',
  '..........SSSS..aA......',
  '.........allllaaA.......',
  '.......aaaallaaaaa......',
  '......aaaaaaAaaaaa......',
  '......A.aaaAaaaa........',
  '......A.aaaAaaaa........',
  '......A.aaaaaaaa........',
  '......s.AAAAAAAA........',
  '........pppPpppp........',
  '........pppPPppp........',
  '.........ppPPpp.........',
  '.........pP..pP.........',
  '.........pP..pP.........',
  '.........pP..pP.........',
  '.........PP..PP.........',
  '........ddd..ddd........',
  '........eee..eee........',
]
const AV_PAL = { c: '#1b1430', w: '#fff3e0', h: '#2a1b45', s: '#eab88f', S: '#c9906a', b: '#2a1b45', k: '#17112b', m: '#fff3e0', a: '#ffc06a', A: '#d99a45', l: '#fff3e0', p: '#3b5a9a', P: '#2b4378', d: '#17112b', e: '#fff3e0' }
function Avatar() {
  return (
    <span className="avatar" aria-hidden="true">
      <svg viewBox="0 0 24 28" shapeRendering="crispEdges">
        <g className="av-idle">{AVATAR_IDLE.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : <rect key={`${x},${y}`} x={x} y={y} width="1.04" height="1.04" fill={AV_PAL[c]} />)))}</g>
        <g className="av-cheese">{AVATAR.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : <rect key={`${x},${y}`} x={x} y={y} width="1.04" height="1.04" fill={AV_PAL[c]} />)))}</g>
      </svg>
    </span>
  )
}
function About({ s }) {
  return (
    <div className="stop-fill">
      <p className="mt-1 text-[15px] font-medium text-amber">{profile.role}</p>
      <div className="player">
        <div className="player-pic">
          <Avatar />
          <span className="player-lvl">PLAYER B</span>
        </div>
        <dl className="player-stats">
          {s.facts.map((f, k) => (
            <div key={f.label} className="pstat" style={{ '--fill': f.fill ?? 1, '--d': `${0.15 + k * 0.15}s` }}>
              <dt className="pstat-label">{f.label}</dt>
              <dd className="pstat-value">{f.value}</dd>
              <span className="pstat-bar" aria-hidden="true"><i /></span>
            </div>
          ))}
        </dl>
      </div>
      <div className="mt-3 space-y-2 text-[13.5px] leading-relaxed text-cream/85">
        {s.bio.map((p) => <p key={p}>{p}</p>)}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <ResumeButton />
        <span className="text-sm text-cream/75">{profile.location}</span>
      </div>
    </div>
  )
}

/* ---------- 2 · Experience: a quest log; each quest opens a big details panel ---------- */
function Experience({ s, open: cardOpen, lite }) {
  const [on, setOn] = useState(0)
  const [sel, setSel] = useState(-1)
  const [closing, setClosing] = useState(false)
  const n = s.roles.length
  useEffect(() => {
    if (!cardOpen) {
      setOn(0)
      setSel(-1)
    }
  }, [cardOpen])
  const openRole = (i) => {
    play(sel < 0 ? 'arrive' : 'click')
    setClosing(false)
    setSel(((i % n) + n) % n)
    setOn(((i % n) + n) % n)
  }
  const close = () => sel >= 0 && !closing && (play('click'), setClosing(true))
  useEffect(() => {
    if (sel < 0) return
    const key = (e) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight') openRole(sel + 1)
      else if (e.key === 'ArrowLeft') openRole(sel - 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <div className="stop-fill">
      {s.blurb && <p className="mt-2 text-[15px] leading-relaxed text-cream/85">{s.blurb}</p>}
      <ol className="quests">
        {s.roles.map((r, i) => (
          <li key={r.role} className={`quest ${on === i ? 'quest-on' : ''} ${sel === i ? 'quest-sel' : ''}`} onMouseEnter={() => setOn(i)}>
            <span className="quest-node" aria-hidden="true" />
            <button type="button" className="quest-btn" onClick={() => (sel === i ? close() : openRole(i))} onFocus={() => setOn(i)} aria-label={`${r.role}: open details`}>
              <span className="quest-head">
                <span className="quest-title">{r.role}</span>
                <span className={`quest-badge quest-${r.status ?? 'done'}`}>{r.status === 'ongoing' ? '◉ Ongoing' : '✓ Completed'}</span>
              </span>
              <span className="quest-meta">{r.org}</span>
              <span className="quest-foot">
                <span className="quest-when">{r.when}</span>
                <span className="quest-open">{sel === i ? 'Open ▸' : 'View details ↗'}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      {cardOpen && sel >= 0 && createPortal(
        <RolePanel lite={lite} r={s.roles[sel]} i={sel} n={n} closing={closing} onPrev={() => openRole(sel - 1)} onNext={() => openRole(sel + 1)} onClose={close} onClosed={() => (setSel(-1), setClosing(false))} />,
        document.body,
      )}
    </div>
  )
}
/** The big details panel for one role. */
function RolePanel({ r, i, n, closing, onPrev, onNext, onClose, onClosed, kicker = 'Quest', badge, art, lite }) {
  const ref = useRef(null)
  const dir = useRef(0)
  const last = useRef(i)
  if (last.current !== i) {
    dir.current = i > last.current ? 1 : -1
    last.current = i
  }
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    if (!closing) return
    if (reducedUI) return void onClosed()
    const t = setTimeout(onClosed, 300)
    return () => clearTimeout(t)
  }, [closing])
  return (
    <div className={`role-layer ${lite ? 'role-lite' : ''} ${closing ? 'role-closing' : ''}`}>
      <div className="role-dim" onClick={onClose} aria-hidden="true" />
      <section ref={ref} tabIndex={-1} className="role-panel" role="dialog" aria-modal="false" aria-label={`${r.role} details`}>
        <span className="card-bolt card-bolt-tl" aria-hidden="true" />
        <span className="card-bolt card-bolt-tr" aria-hidden="true" />
        <span className="card-bolt card-bolt-bl" aria-hidden="true" />
        <span className="card-bolt card-bolt-br" aria-hidden="true" />
        <div className="role-top">
          <span className="role-kicker">{kicker} {i + 1} of {n}</span>
          <span className="role-nav">
            <button type="button" className="proj-arrow" onClick={onPrev} aria-label="Previous role">‹</button>
            <button type="button" className="proj-arrow" onClick={onNext} aria-label="Next role">›</button>
            <button type="button" className="proj-arrow" onClick={onClose} aria-label="Close">✕</button>
          </span>
        </div>
        <div key={i} className="role-body" style={{ '--from': `${dir.current * 30}px` }}>
          <div className="role-head">
            <div>
              <h3 className="role-title">{r.role}</h3>
              <p className="role-org">{r.org}</p>
            </div>
            {badge ? <span className="quest-badge role-badge proj-badge">{badge}</span> : <span className={`quest-badge quest-${r.status ?? 'done'} role-badge`}>{r.status === 'ongoing' ? '◉ Ongoing' : '✓ Completed'}</span>}
          </div>
          {r.when && <p className="role-when">{r.when}</p>}
          {art && <div className="role-art">{art}</div>}
          {r.lead && <p className="role-lead">{r.lead}</p>}
          {r.stats?.length > 0 && (
            <div className="role-stats">
              {r.stats.map((x) => (
                <div key={x.label} className="role-stat"><b>{x.value}</b><span>{x.label}</span></div>
              ))}
            </div>
          )}
          <h4 className="role-h">What I did</h4>
          <ul className="role-points">{(r.points ?? [r.text]).map((x) => <li key={x}>{x}</li>)}</ul>
          {r.tags?.length > 0 && (
            <>
              <h4 className="role-h">Tech</h4>
              <div className="role-tags">{r.tags.map((t, k) => <span key={t} className="inv-tile role-tag" style={{ '--c': SKILL_COLOR[t] ?? TAG_FALLBACK[k % TAG_FALLBACK.length] }}><span className="inv-label">{t}</span></span>)}</div>
            </>
          )}
          {r.links?.length > 0 && (
            <div className="role-links">{r.links.map((l) => <RoleLink key={l.url} l={l} />)}</div>
          )}
        </div>
      </section>
    </div>
  )
}

/* ---------- 3 · Skills: an inventory grid ---------- */
/* Each skill block wears its tool's own colour. */
/* Skills bricks: a soft 10-colour set, cycled so neighbouring bricks never match. */
const BRICK = ['#d9913a', '#4a8fd1', '#4fa35e', '#d5684a', '#8a66cf', '#36a39a', '#c95b84', '#c9a23a', '#5b70d0', '#7fa63e']
/* Experience tech tags keep their bright brand colours. */
const SKILL_COLOR = {
  Java: '#e76f2e', Python: '#3b7bd6', JavaScript: '#d9b52c', TypeScript: '#3178c6', SQL: '#2fa39a',
  Quarkus: '#4695eb', Docker: '#1d91e6', PostgreSQL: '#336791', Git: '#f05033', GitHub: '#6e5494', Postman: '#ff6c37',
  NumPy: '#4dabcf', Pandas: '#7b57d6', Matplotlib: '#1f7ab4',
  Debezium: '#7fbf3a', OpenMRS: '#f26522', 'Scala 3': '#dc322f', Kestra: '#8405ff', Filament: '#e8930c', Checkstyle: '#4f9e3e',
  CDC: '#12a58f', 'Kafka Connect': '#d9466b', 'AI agents': '#e0871b', Benchmarks: '#2f7fd6', JBang: '#8a5cf0', Express: '#5b6b80',
}
/* Tags without a colour of their own still get different colours, never all the same. */
const TAG_FALLBACK = ['#12a58f', '#d9466b', '#e0871b', '#2f7fd6', '#8a5cf0', '#4fa35e']
const SLOT_TINT = ['#eab878', '#a6c3e4', '#9ccf95', '#e8a088']
function Skills({ s }) {
  let n = 0
  return (
    <div className="stop-fill">
      {s.blurb && <p className="mt-2 text-[15px] leading-relaxed text-cream/85">{s.blurb}</p>}
      <div className="inventory">
        {s.groups.map((g, gi) => (
          <div key={g.name} className="inv-group" style={{ '--tint': SLOT_TINT[gi % SLOT_TINT.length] }}>
            <h3 className="inv-name">{g.name}</h3>
            <ul className="inv-grid">
              {g.items.map((it) => (
                <li key={it} className="inv-tile" style={{ '--d': `${0.08 + n * 0.06}s`, '--c': BRICK[n % BRICK.length], '--r': `${(n++ % 2 ? 1 : -1) * (16 + (n % 3) * 9)}deg` }} tabIndex={0} aria-label={`${it}, ${g.name}`}>
                  <span className={it.length > 9 ? 'inv-label inv-label-long' : 'inv-label'}>{it}</span>
                  <span className="inv-tip" aria-hidden="true">{it} · {g.name}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Plain list of projects (the backup page uses this). */
export function ProjectsList({ s }) {
  return (
    <ul className="mt-4 space-y-2.5">
      {s.projects.map((p) => (
        <li key={p.title} className="project">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-display text-lg font-bold leading-tight">{p.title}</h3>
            <span className="flex shrink-0 gap-3 text-sm font-semibold">
              {p.demo && <a className="link" href={p.demo} target="_blank" rel="noreferrer">Live Demo</a>}
              {p.github && <a className="link" href={p.github} target="_blank" rel="noreferrer" aria-label={`${p.title} on GitHub`}>GitHub</a>}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-cream/85">{p.description}</p>
          <p className="mt-2 text-xs text-amber">{p.tags.join('  /  ')}</p>
        </li>
      ))}
    </ul>
  )
}

/* Pixel icons for the project files, 8 x 8. */
const FILE_ICONS = {
  terminal: ['XXXXXXXX', 'X......X', 'X.X....X', 'X..X...X', 'X.X.XX.X', 'X......X', 'XXXXXXXX', '........'],
  shield: ['.XXXXXX.', 'XX....XX', 'X.....XX', 'X....X.X', 'XX.XX.XX', '.X.X..X.', '..X..X..', '...XX...'],
  server: ['XXXXXXXX', 'X.X....X', 'XXXXXXXX', 'X.X....X', 'XXXXXXXX', 'X.X....X', 'XXXXXXXX', '.X....X.'],
}
function FileIcon({ id, size = 26 }) {
  const rows = FILE_ICONS[id] ?? FILE_ICONS.terminal
  return (
    <svg viewBox="0 0 8 8" width={size} height={size} aria-hidden="true" shapeRendering="crispEdges">
      {rows.flatMap((r, y) => [...r].map((c, x) => (c === 'X' ? <rect key={`${x}${y}`} x={x} y={y} width="1" height="1" fill="currentColor" /> : null)))}
    </svg>
  )
}

/* Tiny isometric dioramas: a floating block of grass from the world, with the project built on it. */
const ISLAND = (
  <>
    <polygon points="60,58 104,36 60,14 16,36" fill="#5fb34a" />
    <polygon points="60,18 98,36 60,54 22,36" fill="#69bf52" opacity="0.5" />
    <polygon points="16,36 60,58 60,66 16,44" fill="#3f8a35" />
    <polygon points="104,36 60,58 60,66 104,44" fill="#2f6a29" />
    <polygon points="16,44 60,66 60,70 16,48" fill="#8a5a34" />
    <polygon points="104,44 60,66 60,70 104,48" fill="#6b4428" />
  </>
)
const DIORAMA = {
  // a database streams change events along a pipe into the CLI terminal
  terminal: (
    <>
      <polygon points="40,40 52,34 52,20 40,26" fill="#2f4fb0" />
      <polygon points="28,34 40,40 40,26 28,20" fill="#4f7cff" />
      <polygon points="28,20 40,14 52,20 40,26" fill="#86a8ff" />
      <rect x="29" y="27" width="10" height="2" fill="#86a8ff" />
      <rect x="29" y="32" width="10" height="2" fill="#86a8ff" />
      <rect x="52" y="30" width="16" height="3" fill="#c9ced6" />
      <rect className="iso-flow" x="52" y="29" width="4" height="4" fill="#ffc06a" />
      <rect className="iso-flow iso-flow2" x="52" y="29" width="4" height="4" fill="#5fd18a" />
      <polygon points="80,38 92,32 92,18 80,24" fill="#17112b" />
      <polygon points="68,32 80,38 80,24 68,18" fill="#2a1b45" />
      <polygon points="68,18 80,12 92,18 80,24" fill="#3a2c5e" />
      <rect x="70" y="23" width="7" height="2" fill="#5fd18a" />
      <rect x="70" y="27" width="5" height="2" fill="#fff3e0" />
      <rect className="px-blink" x="76" y="27" width="2" height="2" fill="#fff3e0" />
    </>
  ),
  // a checkpoint: the barrier gate and a traffic light deciding allow / review / block
  shield: (
    <>
      <polygon points="30,44 60,29 92,45 62,60" fill="#6b6f78" />
      <rect x="44" y="44" width="5" height="2" fill="#fff3e0" />
      <rect x="62" y="44" width="5" height="2" fill="#fff3e0" />
      <rect x="34" y="26" width="5" height="16" fill="#8a8f99" />
      <g className="iso-gate">
        <rect x="39" y="27" width="9" height="4" fill="#ff5d4d" />
        <rect x="48" y="27" width="9" height="4" fill="#fff3e0" />
        <rect x="57" y="27" width="9" height="4" fill="#ff5d4d" />
        <rect x="66" y="27" width="9" height="4" fill="#fff3e0" />
      </g>
      <rect x="86" y="30" width="3" height="12" fill="#8a8f99" />
      <rect x="83" y="12" width="9" height="20" fill="#17112b" />
      <rect className="iso-light iso-r" x="85" y="14" width="5" height="4" fill="#ff5d4d" />
      <rect className="iso-light iso-y" x="85" y="20" width="5" height="4" fill="#ffc06a" />
      <rect className="iso-light iso-g" x="85" y="26" width="5" height="4" fill="#5fd18a" />
    </>
  ),
  // a server tower answering requests, signal pulsing from the top
  server: (
    <>
      <polygon points="60,46 74,39 74,15 60,22" fill="#4a3486" />
      <polygon points="46,39 60,46 60,22 46,15" fill="#6c4bc8" />
      <polygon points="46,15 60,8 74,15 60,22" fill="#8f73e0" />
      <rect x="47" y="23" width="12" height="1" fill="#4a3486" />
      <rect x="47" y="31" width="12" height="1" fill="#4a3486" />
      <rect className="px-blink" x="50" y="25" width="3" height="3" fill="#5fd18a" />
      <rect className="px-blink" style={{ animationDelay: '0.4s' }} x="50" y="33" width="3" height="3" fill="#ffc06a" />
      <rect className="px-blink" style={{ animationDelay: '0.8s' }} x="50" y="40" width="3" height="2" fill="#5fd18a" />
      <g className="iso-signal">
        <rect x="56" y="2" width="8" height="2" fill="#fff3e0" />
        <rect x="52" y="5" width="3" height="2" fill="#fff3e0" />
        <rect x="65" y="5" width="3" height="2" fill="#fff3e0" />
      </g>
      <rect className="iso-pkt" x="80" y="22" width="4" height="4" fill="#fff3e0" />
      <rect className="iso-pkt iso-pkt2" x="80" y="22" width="4" height="4" fill="#fff3e0" />
    </>
  ),
}
function PixelShot({ id }) {
  return (
    <svg viewBox="0 0 120 75" preserveAspectRatio="xMidYMid meet" shapeRendering="crispEdges" aria-hidden="true">
      <rect width="120" height="75" fill="#2e2350" />
      {ISLAND}
      {DIORAMA[id] ?? DIORAMA.terminal}
    </svg>
  )
}
/** Projects as a tactile folder: the cards peek out of the pocket, fan out on hover, and the
 *  selected project opens in a details drawer on the right. */
function Projects({ s, open: cardOpen }) {
  const [sel, setSel] = useState(-1)
  const [closing, setClosing] = useState(false)
  const n = s.projects.length
  const num = String(stops.indexOf(s) + 1).padStart(2, '0')
  useEffect(() => {
    if (!cardOpen) setSel(-1) // leaving the stop tidies up straight away
  }, [cardOpen])
  const close = () => sel >= 0 && !closing && (play('click'), setClosing(true))
  const go = (i) => {
    play(sel < 0 ? 'shuffle' : 'click')
    setClosing(false)
    setSel(((i % n) + n) % n)
  }
  useEffect(() => {
    if (sel < 0) return
    const key = (e) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight') go(sel + 1)
      else if (e.key === 'ArrowLeft') go(sel - 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <>
      <p className="mt-2 text-[15px] leading-relaxed text-cream/85">{s.blurb}</p>
      <div className="folder">
        <div className="folder-files">
          {s.projects.map((p, i) => (
            <button
              key={p.title}
              type="button"
              className={`pfile ${sel === i ? 'pfile-on' : ''}`}
              style={{ '--i': i, '--rest': `${i * 10}deg`, '--fan': `${i * 16}deg`, '--pc': p.color ?? '#ffc06a', zIndex: n - i }}
              aria-label={`${p.title}: open details`}
              aria-pressed={sel === i}
              onClick={() => (sel === i ? close() : go(i))}
            >
              <span className="pf-tab">
                <FileIcon id={p.icon} size={12} />
                <span className="pf-tab-name">{p.short ?? p.title}</span>
              </span>
              <span className="pf-shot"><PixelShot id={p.icon} /></span>
              {p.stamp && <span className="pf-meta"><span className="pf-tag">{p.stamp}</span></span>}
              <span className="pf-line">{p.description}</span>
              <span className="pf-chips">{p.tags.map((t) => <span key={t}>{t}</span>)}</span>
            </button>
          ))}
        </div>
        <div className="folder-front" aria-hidden="true">
          <span className="folder-face" />
          <span className="folder-seam" />
          <PaperClip />
          <span className="folder-label">
            <span className="folder-num">{num}</span>
            <span className="folder-text">
              <span className="folder-name">Project Folder</span>
              <span className="folder-sub">hover to peek · click to open</span>
            </span>
          </span>
        </div>
      </div>
      {cardOpen && sel >= 0 && createPortal(
        <ProjectDrawer p={s.projects[sel]} i={sel} n={n} closing={closing} onPrev={() => go(sel - 1)} onNext={() => go(sel + 1)} onClose={close} onClosed={() => (setSel(-1), setClosing(false))} />,
        document.body,
      )}
    </>
  )
}

/** Details drawer on the right. Slides in, switches projects with a short slide, slides out. */
function ProjectDrawer({ p, i, n, closing, onPrev, onNext, onClose, onClosed }) {
  const ref = useRef(null)
  const dir = useRef(0)
  const last = useRef(i)
  if (last.current !== i) {
    dir.current = i > last.current ? 1 : -1
    last.current = i
  }
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    if (!closing) return
    if (reducedUI) return void onClosed()
    const t = setTimeout(onClosed, 320)
    return () => clearTimeout(t)
  }, [closing])
  return (
    <aside ref={ref} tabIndex={-1} className={`proj-panel ${closing ? 'proj-closing' : ''}`} aria-label={`${p.title} details`}>
      <span className="card-bolt card-bolt-tl" aria-hidden="true" />
      <span className="card-bolt card-bolt-tr" aria-hidden="true" />
      <span className="card-bolt card-bolt-bl" aria-hidden="true" />
      <span className="card-bolt card-bolt-br" aria-hidden="true" />
      <button type="button" className="proj-close" onClick={onClose} aria-label="Close">✕</button>
      <div key={i} className="proj-body" style={{ '--from': `${dir.current * 26}px` }}>
        <div className="flex items-center gap-3">
          <span className="proj-icon"><FileIcon id={p.icon} size={30} /></span>
          <div className="min-w-0 pr-8">
            <h3 className="font-display text-[1.45rem] font-extrabold leading-tight">{p.title}</h3>
            {p.role && <p className="text-[13px] font-semibold text-amber">{p.role}</p>}
          </div>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-cream/90">{p.description}</p>
        {p.points?.length > 0 && (
          <ul className="proj-points">
            {p.points.map((x) => <li key={x}>{x}</li>)}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap gap-1.5">{p.tags.map((t) => <span key={t} className="badge">{t}</span>)}</div>
        <div className="mt-5 flex flex-wrap gap-3">
          {p.github && <a className="btn" href={p.github} target="_blank" rel="noreferrer">GitHub ↗</a>}
          {p.demo && <a className="btn btn-ghost" href={p.demo} target="_blank" rel="noreferrer">Live demo ↗</a>}
        </div>
      </div>
    </aside>
  )
}

/* A pixel paper clip holding the folder shut, 7 x 18. */
const CLIP = ['.XXXXX.', 'X.....X', 'X.XXX.X', 'X.X.X.X', 'X.X.X.X', 'X.X.X.X', 'X.X.X.X', 'X.X.X.X', 'X.X.X.X', 'X.X.X.X', 'X.X.X.X', 'X.X.X.X', 'X.X.X.X', 'X.X...X', 'X.X...X', 'X.XXXXX', 'X......', '.XXXXX.']
function PaperClip() {
  return (
    <svg className="folder-clip" viewBox="0 0 7 18" shapeRendering="crispEdges" aria-hidden="true">
      {CLIP.flatMap((r, y) => [...r].map((ch, x) => (ch === 'X' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)))}
    </svg>
  )
}

/** Your email: click to copy it. */
function Mailbox() {
  const [state, setState] = useState('') // '' | 'sent' | 'fail'
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  const send = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setState('sent')
      play('coin')
    } catch {
      setState('fail')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState(''), 2400)
  }
  return (
    <button type="button" className={`mailbox ${state === 'sent' ? 'mailbox-sent' : ''}`} onClick={send} aria-label={`Copy my email address, ${profile.email}`}>
      <span className="mailbox-addr">{profile.email}</span>
      <span className="mailbox-act" aria-live="polite">{state === 'sent' ? 'copied ✓' : state === 'fail' ? 'copy failed' : 'copy'}</span>
    </button>
  )
}

/* ---------- Contact: postcard, stamp, pixel socials, paper plane ---------- */
const pixGrid = (rows, fill) => rows.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : <rect key={`${x},${y}`} x={x} y={y} width="1.04" height="1.04" fill={fill ?? AV_PAL[c]} />)))
const SOCIAL_ICON = {
  GitHub: { bg: '#2b2638', rows: ['X.......X', 'XX.....XX', 'XXXXXXXXX', 'XX.XXX.XX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '.X.XXX...', 'X..X.X...'] },
  LinkedIn: { bg: '#0a66c2', rows: ['.........', '.X.......', '.........', '.X.X.XX..', '.X.XX..X.', '.X.X...X.', '.X.X...X.', '.X.X...X.', '.........'] },
  X: { bg: '#15131c', rows: ['XX.....X.', '.XX...X..', '..XX.X...', '...XX....', '...XXX...', '..X..XX..', '.X....XX.', 'X......XX', '.........'] },
}
const PLANE = ['XX..........', '.XXXX.......', '.XXXXXXX....', '..XXXXXXXXXX', '..XXXXXXXX..', '.XXXXX.X....', '.XX...X.....', '......X.....']

function SocialBadges({ socials }) {
  return (
    <div className="ct-socials">
      {socials.filter((x) => x.url).map((x) => {
        const ic = SOCIAL_ICON[x.name]
        return (
          <a key={x.name} className="ct-badge" style={{ '--bg': ic?.bg ?? '#3b2a5c' }} href={x.url} target="_blank" rel="noreferrer" aria-label={x.name} data-tip={x.name}>
            {ic ? <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden="true">{pixGrid(ic.rows, '#fff3e0')}</svg> : x.name[0]}
          </a>
        )
      })}
    </div>
  )
}

function Stamp() {
  return (
    <div className="ct-stamp-wrap" aria-hidden="true">
      <svg className="ct-postmark" viewBox="0 0 64 64">
        <defs><path id="pm-arc" d="M32 32 m-23 0 a23 23 0 1 1 46 0 a23 23 0 1 1 -46 0" /></defs>
        <circle cx="32" cy="32" r="30" /><circle cx="32" cy="32" r="16" />
        <text><textPath href="#pm-arc">STOP 5 · FINISH LINE ·</textPath></text>
        <text x="32" y="36" textAnchor="middle" className="pm-mid">2026</text>
      </svg>
      <div className="ct-stamp">
        <div className="ct-stamp-in">
          <svg viewBox="0 0 24 28" shapeRendering="crispEdges">{pixGrid(AVATAR_IDLE)}</svg>
          <span>BINAYAK</span>
        </div>
      </div>
    </div>
  )
}

/** A pixel paper plane that takes off from the Send button and climbs in a straight line up to the right. */
function PaperPlane({ from, to, onDone }) {
  const el = useRef()
  useEffect(() => {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI
    const at = (k, sc) => `translate(${dx * k}px, ${dy * k}px) rotate(${deg}deg) scale(${sc})`
    const anim = el.current.animate(
      [
        { transform: at(0, 0.5), opacity: 0 },
        { transform: at(0.03, 1), opacity: 1, offset: 0.06 },
        { transform: at(0.85, 0.8), opacity: 1, offset: 0.85 },
        { transform: at(1, 0.65), opacity: 0 },
      ],
      { duration: 3200, easing: 'cubic-bezier(.4,.1,.6,1)', fill: 'forwards' },
    )
    anim.onfinish = onDone
    return () => anim.cancel()
  }, [from, to, onDone])
  return createPortal(
    <div ref={el} className="ct-plane" style={{ left: from.x, top: from.y }} aria-hidden="true">
      <svg viewBox="0 0 12 8" shapeRendering="crispEdges">{PLANE.flatMap((r, y) => [...r].map((c, x) => (c === '.' ? null : <rect key={`${x},${y}`} x={x} y={y} width="1.04" height="1.04" fill={y > 3 && x < 7 ? '#d8c9b0' : '#fff3e0'} />)))}</svg>
    </div>,
    document.body,
  )
}

const NOTE_ICON = {
  ok: ['.......X', '......XX', 'X....XX.', 'XX..XX..', '.XXXX...', '..XX....'],
  info: ['..XX..', '..XX..', '......', '.XXX..', '..XX..', '..XX..', '.XXXX.'],
  err: ['..XX..', '..XX..', '..XX..', '..XX..', '......', '..XX..'],
}
function Note({ note, fading }) {
  if (!note) return null
  const rows = NOTE_ICON[note.kind] ?? NOTE_ICON.info
  return (
    <div className={`ct-note ct-note-${note.kind}${fading ? ' ct-note-out' : ''}`} role="status">
      <span className="ct-note-ic"><svg viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" aria-hidden="true">{pixGrid(rows, 'currentColor')}</svg></span>
      <span><b>{note.title}</b>{note.text && <> {note.text}</>}</span>
    </div>
  )
}

function Contact({ s }) {
  const [sent, setSent] = useState(null)
  const [fading, setFading] = useState(false)
  // A success note fades away on its own after about 5.5 seconds; errors stay.
  useEffect(() => {
    setFading(false)
    if (sent?.kind !== 'ok') return
    const a = setTimeout(() => setFading(true), 5000)
    const b = setTimeout(() => setSent(null), 5600)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [sent])
  const [busy, setBusy] = useState(false)
  const [plane, setPlane] = useState(null)
  const form = useRef()
  const sendBtn = useRef()
  const flyPlane = () => {
    if (sendBtn.current) {
      const r = sendBtn.current.getBoundingClientRect()
      const from = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      const to = { x: window.innerWidth * 0.9, y: window.innerHeight * 0.36 }
      setPlane({ from, to, k: Date.now() })
    }
  }
  const fields = () => {
    const d = new FormData(form.current)
    return { name: `${d.get('name')}`.trim(), email: `${d.get('email')}`.trim(), message: `${d.get('message')}`.trim() }
  }
  const valid = () => form.current.reportValidity()
  const mailto = ({ name, message }) => {
    const subject = encodeURIComponent(`Hello from ${name}`)
    const body = encodeURIComponent(`${message}\n\n${name}`)
    window.location.href = `mailto:${profile.email}?subject=${subject}&body=${body}`
  }
  // Main button: deliver straight to my inbox through Formspree.
  const send = async (e) => {
    e.preventDefault()
    if (busy) return
    const f = fields()
    if (!profile.formspree) return ARTIFACT ? copy() : mailto(f)
    setBusy(true)
    setSent({ kind: 'info', title: 'Sending…' })
    try {
      const r = await fetch(`https://formspree.io/f/${profile.formspree}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: f.name, email: f.email, message: f.message, _subject: `Portfolio: hello from ${f.name}` }),
      })
      if (!r.ok) throw new Error(r.status)
      flyPlane()
      form.current.reset()
      setSent({ kind: 'ok', title: 'Message sent!', text: 'Thanks for reaching out, I will get back to you soon.' })
      play('coin')
    } catch {
      setSent(ARTIFACT ? { kind: 'info', title: 'Sending works on the live site.', text: 'Use Copy message here.' } : { kind: 'err', title: "Couldn't send.", text: `Try Open in email, or write to ${profile.email}` })
    } finally {
      setBusy(false)
    }
  }
  // Second button: copy (artifact) or open the visitor's email app (live site).
  const copy = () => {
    const f = fields()
    navigator.clipboard
      .writeText(`${f.message}\n\n${f.name}`)
      .then(() => setSent({ kind: 'ok', title: 'Copied!', text: `Paste it into an email to ${profile.email}` }))
      .catch(() => setSent({ kind: 'err', title: 'Copy failed.', text: `Email ${profile.email} directly` }))
  }
  const alt = () => {
    if (!valid()) return
    ARTIFACT ? copy() : mailto(fields())
  }
  return (
    <>
      {s.status && (
        <p className="ct-status"><i aria-hidden="true" />{s.status}</p>
      )}
      <p className="mt-2 text-[15px] leading-relaxed text-cream/90">{s.blurb}</p>
      <div className="ct-reach">
        <Mailbox />
        <SocialBadges socials={s.socials} />
      </div>
      <form ref={form} className="postcard" onSubmit={send}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block min-w-0 text-sm">
            <span className="text-cream/80">Your name</span>
            <input className="field" id="msg-name" name="name" required autoComplete="name" />
          </label>
          <label className="block min-w-0 text-sm">
            <span className="text-cream/80">Your email</span>
            <input className="field" id="msg-email" name="email" type="email" required autoComplete="email" />
          </label>
        </div>
        <label className="mt-3 block text-sm">
          <span className="text-cream/80">Message</span>
          <textarea className="field field-lined resize-none" id="msg-body" name="message" rows="2" required />
        </label>
        <div className="ct-foot">
          <div className="flex flex-wrap gap-3">
            <button ref={sendBtn} className="btn" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
            <button className="btn btn-ghost" type="button" onClick={alt}>{ARTIFACT ? 'Copy message' : 'Open in email'}</button>
          </div>
          <Stamp />
        </div>
        <div aria-live="polite"><Note note={sent} fading={fading} /></div>
      </form>
      {plane && <PaperPlane key={plane.k} from={plane.from} to={plane.to} onDone={() => setPlane(null)} />}
    </>
  )
}

export const BODY = { about: About, experience: Experience, skills: Skills, projects: Projects, contact: Contact }

/* Small pixel icons for each stop, drawn on an 8 x 8 grid. */
const ICONS = {
  about: ['..XXXX..', '.XXXXXX.', '.X.XX.X.', '.XXXXXX.', '..XXXX..', '...XX...', '.XXXXXX.', 'XXXXXXXX'],
  experience: ['..XXXX..', '..X..X..', 'XXXXXXXX', 'X......X', 'X..XX..X', 'XXXXXXXX', 'X......X', 'XXXXXXXX'],
  skills: ['...XX...', '..X..X..', 'XXX..XXX', 'X..XX..X', 'X..XX..X', 'XXX..XXX', '..X..X..', '...XX...'],
  projects: ['XXXXXXXX', 'X......X', 'X.X....X', 'X..X...X', 'X.X.XX.X', 'X......X', 'XXXXXXXX', '..XXXX..'],
  finish: ['X.XX.XX.', 'XX.XX.X.', 'X.XX.XX.', 'XX.XX.X.', 'X.......', 'X.......', 'X.......', 'X.......'],
  contact: ['XXXXXXXX', 'XX....XX', 'X.X..X.X', 'X..XX..X', 'X......X', 'X......X', 'XXXXXXXX', '........'],
}
export function PixelIcon({ id }) {
  return (
    <svg viewBox="0 0 8 8" width="22" height="22" aria-hidden="true" shapeRendering="crispEdges">
      {ICONS[id].flatMap((row, y) => [...row].map((c, x) => (c === 'X' ? <rect key={`${x}${y}`} x={x} y={y} width="1" height="1" fill="currentColor" /> : null)))}
    </svg>
  )
}

function Card({ s, i, open }) {
  const Body = BODY[s.id]
  return (
    <section inert={!open} aria-label={s.nav} className={`card ${s.id === 'contact' ? 'card-contact' : 'card-tall'} ${open ? 'card-open' : ''}`}>
      <span className="card-bolt card-bolt-tl" aria-hidden="true" />
      <span className="card-bolt card-bolt-tr" aria-hidden="true" />
      <span className="card-bolt card-bolt-bl" aria-hidden="true" />
      <span className="card-bolt card-bolt-br" aria-hidden="true" />
      <header className="card-head">
        <span className="card-num">{String(i + 1).padStart(2, '0')}</span>
        <span className="card-icon"><PixelIcon id={s.id} /></span>
        <span className="card-kicker">Stop {i + 1} of {stops.length}</span>
        <span className="card-steps" aria-hidden="true">
          {stops.map((_, k) => <span key={k} data-on={k <= i} />)}
        </span>
      </header>
      <h2 className="font-display text-[1.75rem] font-extrabold leading-tight tracking-tight">{s.title}</h2>
      <Body s={s} open={open} />
    </section>
  )
}

/* ---------- finish line ---------- */
const CONFETTI = ['#ffc06a', '#ff6b6b', '#7dd3fc', '#9be15d', '#fff3e0', '#c084fc']
function Confetti() {
  // pixel confetti raining down once when the ride is complete
  const bits = useMemo(() => Array.from({ length: 46 }, (_, k) => ({ x: Math.random() * 100, d: Math.random() * 0.6, s: 6 + Math.random() * 6, c: CONFETTI[k % CONFETTI.length], r: (Math.random() - 0.5) * 720, dx: (Math.random() - 0.5) * 120 })), [])
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, k) => <span key={k} style={{ left: `${b.x}%`, width: b.s, height: b.s * 0.6, background: b.c, animationDelay: `${b.d}s`, '--r': `${b.r}deg`, '--dx': `${b.dx}px` }} />)}
    </div>
  )
}
function FinishCard({ open, rider, total }) {
  const vehicle = useVehicle()
  const next = VEHICLES[(VEHICLES.findIndex((v) => v.id === vehicle) + 1) % VEHICLES.length]
  return (
    <section inert={!open} aria-label="Finish" className={`card finish-card ${open ? 'card-open' : ''}`}>
      <span className="finish-checker" aria-hidden="true" />
      <span className="card-bolt card-bolt-tl" aria-hidden="true" />
      <span className="card-bolt card-bolt-tr" aria-hidden="true" />
      <span className="card-bolt card-bolt-bl" aria-hidden="true" />
      <span className="card-bolt card-bolt-br" aria-hidden="true" />
      <header className="card-head">
        <span className="card-num">✓</span>
        <span className="card-icon"><PixelIcon id="finish" /></span>
        <span className="card-kicker">Finish line</span>
        <span className="card-steps" aria-hidden="true">{stops.map((_, k) => <span key={k} data-on />)}</span>
      </header>
      <h2 className="font-display text-[1.9rem] font-extrabold leading-tight tracking-tight">Ride complete!</h2>
      {rider ? (
        <p className="finish-rider finish-ticket">
          <span className="ticket-stub" aria-hidden="true">RIDE<br />PASS</span>
          <span className="ticket-main">
            You're rider <b>#{rider.toLocaleString('en-IN')}</b>
            {total ? <span className="ticket-total">{total.toLocaleString('en-IN')} {total === 1 ? 'ride' : 'rides'} so far</span> : null}
          </span>
        </p>
      ) : null}
      <p className="mt-3 text-[15px] leading-relaxed text-cream/90">
        Thanks for riding through my world. You took the <b className="text-amber">{MODES[vehicle]}</b>, and there are more rides you can try out and discover.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" className="btn" onClick={() => (play('click'), jumpTo(0))}>↺ Ride again</button>
        <button type="button" className="btn btn-ghost" onClick={() => (play('dice'), setVehicle(next.id), jumpTo(0))}>Try another ride →</button>
      </div>
    </section>
  )
}

/* ---------- chrome ---------- */

/* Pixel sun and moon for the day/night switch. */
const SUN_PX = ['3,0', '3,6', '0,3', '6,3', '1,1', '5,1', '1,5', '5,5', '2,2', '3,2', '4,2', '2,3', '3,3', '4,3', '2,4', '3,4', '4,4']
const MOON_PX = ['2,0', '3,0', '4,0', '1,1', '2,1', '0,2', '1,2', '0,3', '1,3', '0,4', '1,4', '2,4', '1,5', '2,5', '3,5', '4,5', '5,5', '2,6', '3,6', '4,6', '5,4', '6,4']
// Evening: half sun on the horizon, rays, two early stars, lines of light below.
const RAYS = [180, 155, 130, 110, 90, 70, 50, 25, 0].map((a) => {
  const r = (a * Math.PI) / 180
  return [12 + Math.cos(r) * 6.6, 14 - Math.sin(r) * 6.6, 12 + Math.cos(r) * 9, 14 - Math.sin(r) * 9]
})
const star = (x, y, s) => `M${x} ${y - s}L${x + s * 0.32} ${y - s * 0.32}L${x + s} ${y}L${x + s * 0.32} ${y + s * 0.32}L${x} ${y + s}L${x - s * 0.32} ${y + s * 0.32}L${x - s} ${y}L${x - s * 0.32} ${y - s * 0.32}Z`
function DuskIcon() {
  return (
    <g>
      <g stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
        {RAYS.map(([a, b, c, d], k) => <line key={k} x1={a} y1={b} x2={c} y2={d} />)}
        <line x1="2.5" y1="16.6" x2="21.5" y2="16.6" />
        <line x1="5" y1="19" x2="19" y2="19" />
        <line x1="7.5" y1="21.4" x2="16.5" y2="21.4" />
      </g>
      <path d="M6.6 14.6A5.4 5.4 0 0 1 17.4 14.6Z" fill="currentColor" />
      <path d={star(4, 3.6, 1.9)} fill="currentColor" />
      <path d={star(20, 3.6, 1.9)} fill="currentColor" />
    </g>
  )
}
/* Pixel speaker for the sound switch: waves when on, a cross when off. */
const SPK = ['0,3', '0,4', '0,5', '1,3', '1,4', '1,5', '2,2', '2,3', '2,4', '2,5', '2,6', '3,1', '3,2', '3,3', '3,4', '3,5', '3,6', '3,7', '4,0', '4,1', '4,2', '4,3', '4,4', '4,5', '4,6', '4,7', '4,8']
const WAVES = ['6,3', '6,4', '6,5', '7,1', '8,2', '8,3', '8,4', '8,5', '8,6', '7,7']
function SoundToggle() {
  const on = useSound()
  const px = [...SPK, ...(on ? WAVES : ['6,3', '8,3', '7,4', '6,5', '8,5'])]
  return (
    <button
      type="button"
      className="theme-btn pointer-events-auto"
      aria-pressed={on}
      data-sound={on ? 'on' : 'off'}
      aria-label={on ? 'Sound is on. Turn sound off' : 'Sound is off. Turn sound on'}
      title={on ? 'Sound on · click to mute' : 'Sound off · click for sound'}
      onPointerEnter={prewarm}
      onFocus={prewarm}
      onClick={() => setSound(!on)}
    >
      <svg key={on ? 'on' : 'off'} viewBox="0 0 9 9" className="theme-ico" shapeRendering="crispEdges" aria-hidden="true">
        {px.map((k) => {
          const [x, y] = k.split(',')
          return <rect key={k} x={x} y={y} width="1" height="1" />
        })}
      </svg>
    </button>
  )
}

function ThemeToggle() {
  const isNight = useNight()
  const dusk = DUSK_WORLDS.has(useWorld())
  const mood = dusk ? 'evening' : 'night'
  const px = isNight ? MOON_PX : SUN_PX
  // The whole UI follows the mood: html[data-mood=day|evening|night]
  useEffect(() => void (document.documentElement.dataset.mood = isNight ? mood : 'day'), [isNight, mood])
  return (
    <button
      type="button"
      className="theme-btn pointer-events-auto"
      aria-pressed={isNight}
      data-mood={isNight ? mood : 'day'}
      aria-label={isNight ? `${dusk ? 'Evening' : 'Night'} mode is on. Switch to day` : `Day mode is on. Switch to ${mood}`}
      title={isNight ? `${dusk ? 'Evening' : 'Night'} mode · click for day` : `Day mode · click for ${mood}`}
      onClick={() => (play(isNight ? 'dawn' : 'dusk'), setNight(!isNight))}
    >
      <svg key={isNight ? mood : 'day'} viewBox={isNight && dusk ? '0 0 24 24' : '0 0 7 7'} className="theme-ico" shapeRendering={isNight && dusk ? 'geometricPrecision' : 'crispEdges'} aria-hidden="true">
        {isNight && dusk ? <DuskIcon /> : px.map((k) => {
          const [x, y] = k.split(',')
          return <rect key={k} x={x} y={y} width="1" height="1" />
        })}
      </svg>
    </button>
  )
}

/* ---------- title screen ---------- */
const INTRO = "Binayak's World"
const GOLD_FROM = INTRO.indexOf('World')
const Letter = ({ c, el, gold }) => (c === ' ' ? <span className="hl hl-space"> </span> : <span ref={el} className={gold ? 'hl hl-gold' : 'hl'} data-c={c} aria-hidden="true">{c}</span>)
const span01 = (u, a, b) => Math.min(1, Math.max(0, (u - a) / (b - a)))
const bounce = (x) => {
  const n = 7.5625
  const d = 2.75
  if (x < 1 / d) return n * x * x
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375
  return n * (x -= 2.625 / d) * x + 0.984375
}
const reducedUI = window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** u: 0 -> 1 across the run-in before the first stop. Scrubbed, so scrolling back plays it in reverse. */
function drawTitle(u, intro, name, plaque, cue, sparks, hint) {
  const tilt = (k) => (k % 2 ? 1 : -1) * (18 + ((k * 37) % 23))
  intro.forEach((e, k) => {
    if (!e) return
    if (reducedUI) return void (e.style.opacity = 1 - span01(u, 0.2, 0.32))
    const f = k === 0 ? span01(u, 0.0, 0.1) : span01(u, 0.05 + k * 0.012, 0.16 + k * 0.012) // badge first, then left to right
    e.style.transform = f ? `translate(${tilt(k) * 0.4 * f}px, ${f * f * 70}vh) rotate(${tilt(k) * (k ? 3 : 0.6) * f}deg)` : ''
    e.style.opacity = 1 - span01(f, 0.55, 1)
  })
  name.forEach((e, k) => {
    if (!e) return
    if (reducedUI) return void (e.style.opacity = span01(u, 0.34, 0.46))
    const g = span01(u, 0.3 + k * 0.022, 0.4 + k * 0.022) // each block drops in and lands with a bounce
    e.style.transform = g < 1 ? `translateY(${-(1 - bounce(g)) * 16}vh) rotate(${(1 - g) * tilt(k) * 0.5}deg)` : ''
    e.style.opacity = Math.min(1, g * 2.2)
  })
  const pl = span01(u, 0.55, 0.68)
  plaque.style.opacity = pl
  plaque.style.transform = reducedUI ? '' : `translateY(${(1 - pl) * 18}px)`
  sparks.style.opacity = span01(u, 0.52, 0.62)
  cue.style.opacity = 1 - span01(u, 0.0, 0.05)
  hint.style.opacity = 1 - span01(u, 0.84, 0.97)
  hint.style.visibility = u >= 0.995 ? 'hidden' : 'visible'
}

export default function OverlayUI() {
  const active = useActiveStop()
  const world = useWorld()
  const seen = useRef({ active, world })
  useEffect(() => {
    if (active >= 0 && active !== seen.current.active) stopOpened(active) // a card opens: that stop's tune
    seen.current.active = active
  }, [active])
  useEffect(() => {
    if (world !== seen.current.world) worldChanged(world)
    seen.current.world = world
  }, [world])
  const navEl = useRef(null)
  // Phones: the stops bar scrolls sideways; keep the current stop in view.
  useEffect(() => {
    const nav = navEl.current
    const btn = nav?.children[active]
    if (!btn || nav.scrollWidth <= nav.clientWidth) return
    nav.scrollTo({ left: btn.offsetLeft - (nav.clientWidth - btn.offsetWidth) / 2, behavior: 'smooth' })
  }, [active])
  const fill = useRef(null)
  const dot = useRef(null)
  const pct = useRef(null)
  const bar = useRef(null)
  const ticks = useRef([])
  const vehicle = useVehicle()
  const hint = useRef(null)
  const introEls = useRef([])
  const nameEls = useRef([])
  const plaque = useRef(null)
  const cue = useRef(null)
  const sparks = useRef(null)
  const lastU = useRef(-1)
  const [finished, setFinished] = useState(false)
  const finRef = useRef(false)
  const [rider, setRider] = useState(null)
  const [total, setTotal] = useState(null)
  const [burst, setBurst] = useState(0)
  useEffect(() => void riderNumber().then(setRider), [])
  useEffect(() => void rideTotal().then(setTotal), [])

  useEffect(() => {
    const tick = () => {
      const t = Math.max(0, ride.t)
      const p = Math.round(t * 100)
      fill.current.style.transform = `scaleX(${t})`
      dot.current.style.left = `${t * 100}%`
      stops.forEach((st, k) => ticks.current[k] && (ticks.current[k].dataset.passed = t >= st.at - 0.002))
      dot.current.style.setProperty('--wait', `${ride.wait * 360}deg`)
      dot.current.dataset.waiting = ride.wait > 0
      const txt = `${p}%`
      if (pct.current.textContent !== txt) {
        pct.current.textContent = txt
        bar.current.setAttribute('aria-valuenow', p)
      }
      // Finish line: the end of the route, past the last stop
      const fin = ride.t >= 0.993 && ride.target >= 0.99
      if (fin !== finRef.current) {
        finRef.current = fin
        setFinished(fin)
        if (fin) {
          play('finish')
          setBurst((k) => k + 1)
        }
      }
      // Title screen follows the ride through the run-in (T0 -> 0)
      const u = Math.min(1, Math.max(0, (ride.t - T0) / -T0))
      if (Math.abs(u - lastU.current) > 1e-4) {
        lastU.current = u
        drawTitle(u, introEls.current, nameEls.current, plaque.current, cue.current, sparks.current, hint.current)
      }
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [])

  return (
    <div className="pointer-events-none fixed inset-0 z-10 text-cream">
      <CloudGate />
      <header className="scrim-top relative z-[1] flex items-center justify-between gap-3 px-3 py-3 md:px-[4vw] md:py-5">
        <button type="button" className="brand pointer-events-auto shrink-0" onClick={() => (play('click'), jumpTo(0))} aria-label={`${profile.name}, back to the start`}>
          <span className="brand-tile" aria-hidden="true">BD</span>
          <span className="hidden flex-col items-start leading-none md:flex">
            <span className="font-display text-lg font-extrabold tracking-tight">{profile.name}</span>
            <span className="brand-sub">Voxel ride portfolio</span>
          </span>
        </button>
        <div className="flex min-w-0 items-center gap-1.5 md:gap-3">
        <SoundToggle />
        <ThemeToggle />
        <nav ref={navEl} className="nav-panel pointer-events-auto" aria-label="Stops">
          {stops.map((s, i) => (
            <button key={s.id} type="button" className="nav-btn" aria-current={active === i ? 'step' : undefined} onClick={() => (play('click'), jumpTo(s.at))}>
              <span className="nav-num" aria-hidden="true">{i + 1}</span>
              <span className="nav-icon hidden lg:flex"><PixelIcon id={s.id} /></span>
              <span>{s.nav}</span>
            </button>
          ))}
        </nav>
        </div>
      </header>

      {stops.map((s, i) => <Card key={s.id} s={s} i={i} open={active === i} />)}
      <FinishCard open={finished} rider={rider} total={total} />
      {finished && burst > 0 && !reducedUI && <Confetti key={burst} />}

      <div ref={hint} className="hint">
        <div className="hero-wrap">
          {/* Title screen: "Enter Binayak's World" falls away block by block, then the name drops in. */}
          <p className="hero-title hero-intro" aria-hidden="true">
            <span className="hero-line"><span ref={(e) => (introEls.current[0] = e)} className="enter-badge">ENTER</span></span>
            <span className="hero-line">
              {[...INTRO].map((c, k) => <Letter key={k} c={c} gold={k >= GOLD_FROM} el={(e) => (introEls.current[1 + k] = e)} />)}
            </span>
            <span ref={cue} className="enter-cue"><span className="enter-arrow" />Scroll to enter</span>
          </p>
          <span ref={sparks} className="hero-sparks" aria-hidden="true">
            {[[-4, 8, 0], [96, -6, 0.7], [103, 62, 1.4], [44, -14, 2.1], [-8, 74, 2.8]].map(([x, y, d], k) => (
              <span key={k} className="sparkle" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${d}s` }} />
            ))}
          </span>
          <h1 className="hero-title hero-name font-display text-[clamp(2.6rem,5.8vw,6.5rem)] font-extrabold leading-[0.95] tracking-[-0.01em]" aria-label={profile.name}>
            {[...profile.name].map((c, k) => <Letter key={k} c={c} el={(e) => (nameEls.current[k] = e)} />)}
          </h1>
        </div>
        <p ref={plaque} className="hero-plaque"><span>{profile.role}</span></p>
      </div>

      <footer className="scrim-bottom absolute inset-x-0 bottom-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-8 md:px-[4vw] md:pb-6">
        <div className="route-row">
          <span className="route-label"><span className="route-gem" aria-hidden="true" />Route Progress</span>
          <VehicleSwitcher />
          <span className="text-right"><span ref={pct} className="route-pct tabular-nums">0%</span></span>
        </div>
        <div ref={bar} className="route-track" role="progressbar" aria-label="Route Progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
          <div ref={fill} className="route-fill" style={{ transform: 'scaleX(0)' }} />
          {stops.map((s, k) => (
            <span key={s.id} className="tick" style={{ left: `${s.at * 100}%` }} data-passed={false} ref={(el) => (ticks.current[k] = el)}>
              <span className="tick-flag">{k + 1}</span>
            </span>
          ))}
          <span ref={dot} className="dot"><PixelVehicle id={vehicle} size={20} /></span>
        </div>
      </footer>
    </div>
  )
}
