import { useEffect } from 'react'
import { profile, stops } from '../portfolioData.js'
import { BODY, PixelIcon, ProjectsList } from './OverlayUI.jsx'

/* The quick version of the portfolio, for devices where the 3D ride can't start
 * (no WebGL, graphics switched off, or a crash). Same content as the ride's cards,
 * read from portfolioData.js, so there is still only one place to edit. */
/* The backup page wears the flat pixel tile and plain name in the browser tab; the 3D site wears the cube and "— Portfolio Ride" (index.html). */
const TILE = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' shape-rendering='crispEdges'><rect x='1' y='1' width='30' height='30' fill='#ffc06a'/><rect x='1' y='1' width='30' height='3' fill='#ffe0a8'/><rect x='1' y='27' width='30' height='4' fill='#c98a3e'/><g fill='#2a1b45'><rect x='6' y='9' width='3' height='14'/><rect x='9' y='9' width='5' height='3'/><rect x='9' y='15' width='5' height='2'/><rect x='9' y='20' width='5' height='3'/><rect x='14' y='11' width='2' height='4'/><rect x='14' y='17' width='2' height='4'/><rect x='18' y='9' width='3' height='14'/><rect x='21' y='9' width='4' height='3'/><rect x='21' y='20' width='4' height='3'/><rect x='25' y='11' width='2' height='10'/></g></svg>`

export default function Fallback() {
  useEffect(() => {
    const link = document.querySelector('link[rel="icon"]')
    if (link) link.href = 'data:image/svg+xml,' + encodeURIComponent(TILE)
    document.title = profile.name // the backup page is just "Binayak Das"
  }, [])
  return (
    <main className="fb">
      <header className="fb-top">
        <span className="brand">
          <span className="brand-tile" aria-hidden="true">BD</span>
          <span className="flex flex-col items-start leading-none">
            <span className="font-display text-lg font-extrabold tracking-tight">{profile.name}</span>
            <span className="brand-sub">Voxel ride portfolio</span>
          </span>
        </span>
        <nav className="fb-nav" aria-label="Sections">
          {stops.map((s) => <a key={s.id} href={`#${s.id}`} className="nav-btn">{s.nav}</a>)}
        </nav>
      </header>

      <section className="fb-hero">
        <h1 className="hero-title font-display text-[clamp(2.6rem,7vw,5.5rem)] font-extrabold leading-[0.95] tracking-[-0.01em]">{profile.name}</h1>
        <p className="hero-plaque fb-plaque"><span>{profile.role}</span></p>
        <p className="fb-note">The 3D ride couldn't start on this device, so here's the quick version. Open it on a laptop or phone with graphics turned on to take the ride.</p>
      </section>

      <div className="fb-list">
        {stops.map((s, i) => {
          const Body = s.id === 'projects' ? ProjectsList : BODY[s.id] // the quick version keeps the plain list
          return (
            <section key={s.id} id={s.id} className="fb-card" aria-label={s.nav}>
              <header className="card-head">
                <span className="card-num">{String(i + 1).padStart(2, '0')}</span>
                <span className="card-icon"><PixelIcon id={s.id} /></span>
                <span className="card-kicker">{s.nav}</span>
              </header>
              <h2 className="font-display text-[1.75rem] font-extrabold leading-tight tracking-tight">{s.title}</h2>
              <Body s={s} open lite />
            </section>
          )
        })}
      </div>
      <footer className="fb-foot">© {new Date().getFullYear()} {profile.name}</footer>
    </main>
  )
}
