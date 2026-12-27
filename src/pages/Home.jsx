import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Fingers, Logo } from '../ui/Fingers.jsx'
import { Tile } from '../ui/Tile.jsx'
import { Footer } from '../ui/Footer.jsx'
import { Link, asset, go, useRoute } from '../lib/router.jsx'
import { addDays, dueFromISO, todayISO } from '../lib/dates.js'
import { ScrollTrigger, blurIn, calm, gsap, linkUp, shine } from '../lib/motion.js'
import { MAX_TEXT, len } from '../config.js'

const inDays = (n) => dueFromISO(addDays(todayISO(), n))
const photo = (n) => asset(`photos/${n}.webp`)
const nextSunday = () => (7 - new Date(todayISO()).getUTCDay()) % 7 || 7

const EXAMPLES = [
  { label: 'Call grandma', before: 'I’ll call grandma more often.', what: 'Call grandma', when: 'Sunday', how: 'A photo after', tile: { look: 3, text: 'Call grandma on Sunday', photo: photo('phone') } },
  { label: 'Get moving', before: 'I’ll get back in shape someday.', what: 'Go for one swim', when: 'Saturday', how: 'A picture of wet hair', tile: { look: 0, text: 'Go for one swim', note: 'on Saturday' } },
  { label: 'See each other', before: 'We should really catch up soon.', what: 'Have coffee with you', when: 'Saturday', how: 'Two empty cups', tile: { look: 5, text: 'Coffee, you and me', note: 'on Saturday' } },
]
const FAQ = [
  ['Can I delete it?', 'You can take an offer back any time before your friend links. After that it stays, for both of you. If you made it public, the words remain in the chain’s history either way, so choose “just between us” for anything personal.'],
  ['Will people see broken promises?', 'There’s no score, ever. Pinky never counts what didn’t work out, and a promise you both let go becomes a quiet outline, not a mark against anyone. As with anything on-chain, the answers themselves are public.'],
  ['Does AI read private ones?', 'Only if you ask it to. It sees your sentence once to suggest a clearer version, and we don’t keep it. You can always skip it and use your own words.'],
  ['What does it cost?', 'Just gas, usually a small fraction of one BOT. No fees, no tokens, nothing at stake but your word.'],
]

function Phone({ children, class: cls }) {
  return (
    <div class={`phone ${cls}`}>
      <div class="phone-in">
        <i class="island" />
        <div class="phone-top"><Logo /><span class="avatar" /></div>
        {children}
      </div>
    </div>
  )
}

function Hero() {
  const root = useRef(null)
  useLayoutEffect(() => {
    if (calm()) return
    const ctx = gsap.context((self) => {
      const q = self.selector
      document.fonts.ready.then(() => self.add(() => {
        gsap.set(q('h1'), { visibility: 'visible' })
        blurIn(q('h1')[0])
      }))
      gsap.set(q('h1'), { visibility: 'hidden' })
      gsap.from(q('.hero-copy > p, .hero-copy > .row'), { autoAlpha: 0, y: 14, stagger: 0.1, delay: 0.35 })
      gsap.from(q('.phone.main'), { y: 90, autoAlpha: 0, duration: 1.5, delay: 0.3 })
      gsap.from(q('.phone.side'), { autoAlpha: 0, xPercent: (i) => (i ? -30 : 30), duration: 1.8, delay: 0.7 })
      gsap.from(q('.phone.main .grid .tile'), { y: 40, autoAlpha: 0, stagger: 0.07, delay: 0.85 })
      const link = linkUp(q('.hero-clasp')[0], { delay: 0.9, from: 190 })
      link.fromTo(q('.lit'), { opacity: 0 }, { opacity: 1, duration: 1.1, ease: 'sine.out' }, 'linked-=.05')
        .fromTo(q('.feature'), { scale: 1 }, { scale: 1.03, duration: 0.25, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 'linked')
      gsap.to(q('.phone.main'), { yPercent: -5, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
      gsap.to(q('.hero-clasp'), { y: -70, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true } })
    }, root)
    return () => ctx.revert()
  }, [])
  const side = <div class="grid">{[4, 1, 5, 3].map((l) => <Tile key={l} look={l} text="" due={inDays(9)} />)}</div>
  return (
    <section class="hero" ref={root}>
      <div class="hero-copy">
        <h1 class="serif">Promises worth <br />linking pinkies for</h1>
        <p class="lead">Say it to a friend. Make it clear. Keep it together.</p>
        <div class="row">
          <Link class="pill" to="/app/new">Make a promise</Link>
          <Link class="pill" to="/?to=how">See how it works</Link>
        </div>
      </div>
      <div class="hero-stage" aria-hidden="true">
        <Phone class="side left">{side}</Phone>
        <Phone class="side right">{side}</Phone>
        <Phone class="main">
          <div class="feature"><i class="lit" /></div>
          <div class="grid">
            <Tile look={3} text="Call grandma" photo={photo('phone')} />
            <Tile look={2} text="Swim by June" due={inDays(40)} />
            <Tile look={5} text="No phones at dinner" due={inDays(6)} />
            <Tile look={1} text="Book the trip" due={inDays(16)} />
            <Tile look={0} text="Watch one sunrise" due={inDays(3)} />
            <Tile look={4} text="Give your book back" due={inDays(11)} />
          </div>
        </Phone>
        <Fingers class="hero-clasp" free />
      </div>
    </section>
  )
}

function Small() {
  const root = useRef(null)
  useLayoutEffect(() => {
    if (calm()) return
    const mm = gsap.matchMedia(root)
    mm.add('(min-width: 860px)', () => {
      gsap.utils.toArray('.float').forEach((el) => gsap.fromTo(el, { y: Number(el.dataset.d) * 1.1 }, { y: -Number(el.dataset.d), ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: 0.6 } }))
    })
    mm.add('(min-width: 1px)', () => {
      gsap.from('.float .tile', { scale: 0.86, autoAlpha: 0, stagger: 0.12, duration: 1.4, scrollTrigger: { trigger: root.current, start: 'top 65%' } })
    })
    return () => mm.revert()
  }, [])
  return (
    <section class="littles" ref={root}>
      <header class="center"><h2>Small ones count too</h2><p class="lead">The ones you’d never write down are often the ones that matter.</p></header>
      <div class="float f1" data-d="50"><Tile look={3} text="Call grandma on Sunday" photo={photo('phone')} /></div>
      <div class="float f2" data-d="95"><Tile look={2} text="Swim by June" due={inDays(60)} /></div>
      <div class="float f3" data-d="65"><Tile look={5} text="No phones at dinner" note="starting tonight" /></div>
      <div class="float f4 photo-ticket" data-d="115" style={{ '--photo': `url(${new URL(photo('lake'), document.baseURI)})` }}><Tile look={1} text="The trip we keep postponing" due={inDays(16)} /></div>
    </section>
  )
}

function Someday() {
  const root = useRef(null), first = useRef(true)
  const [i, setI] = useState(0)
  const ex = EXAMPLES[i]
  useLayoutEffect(() => {
    if (calm()) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { duration: 0.9 }, ...(first.current && { scrollTrigger: { trigger: '.stage', start: 'top 68%' } }) })
      tl.from('.before p', { autoAlpha: 0, y: 16 })
        .from('.split li', { autoAlpha: 0, x: -90, scale: 0.94, stagger: 0.14 }, '-=.35')
        .from('.after .tile', { autoAlpha: 0, x: -60, scale: 0.9, duration: 1.2 }, '-=.6')
    }, root)
    first.current = false
    return () => ctx.revert()
  }, [i])
  return (
    <section class="someday" id="how" ref={root}>
      <header class="center"><h2>From “someday” <br />to Saturday</h2><p class="lead">A little help makes it clear: what, by when, and how you’ll both know. Never more than you meant.</p></header>
      <div class="tabs" role="group" aria-label="Examples">
        {EXAMPLES.map((e, k) => <button key={e.label} aria-pressed={k === i} class={k === i ? 'pill small' : 'tab'} onClick={() => setI(k)}>{e.label}</button>)}
      </div>
      <div class="stage" key={i} aria-live="polite">
        <div class="before"><p class="serif">{ex.before}</p></div>
        <ul class="split">
          <li class="glass"><span>What</span><b>{ex.what}</b></li>
          <li class="glass"><span>By when</span><b>{ex.when}</b></li>
          <li class="glass"><span>How we’ll know</span><b>{ex.how}</b></li>
        </ul>
        <div class="after"><Tile {...ex.tile} due={i ? undefined : inDays(nextSunday())} /></div>
      </div>
    </section>
  )
}

function Endings() {
  const root = useRef(null)
  useLayoutEffect(() => {
    if (calm()) return
    const ctx = gsap.context(() => {
      gsap.from('.end', { y: 70, autoAlpha: 0, stagger: 0.14, duration: 1.3, scrollTrigger: { trigger: '.ends', start: 'top 78%' } })
      shine(root.current, { delay: 0.6, scrollTrigger: { trigger: '.ends', start: 'top 60%' } })
    }, root)
    return () => ctx.revert()
  }, [])
  return (
    <section class="endings" ref={root}>
      <header class="center"><h2>How it ends is <br />up to both of you</h2><p class="lead">When the day comes, you each say how it went. It settles once you agree.</p></header>
      <div class="ends">
        <article class="end" onMouseEnter={(e) => !calm() && shine(e.currentTarget)}>
          <Tile look={0} text="Watch one sunrise together" state="kept" />
          <h3>Kept</h3><p>Your tile gets a glossy finish.</p>
        </article>
        <article class="end">
          <Tile look={5} text="Paint the kitchen" due={inDays(23)} state="moved" />
          <h3>Moved</h3><p>Life happens. Fold the corner, pick a new day.</p>
        </article>
        <article class="end">
          <Tile look={2} text="Learn the ukulele" state="letgo" />
          <h3>Let go</h3><p>Some promises did their job by being said.</p>
        </article>
      </div>
    </section>
  )
}

function Between() {
  const root = useRef(null)
  useLayoutEffect(() => {
    if (calm()) return
    const ctx = gsap.context(() => {
      gsap.from('.mode', { y: 90, autoAlpha: 0, stagger: 0.15, duration: 1.4, scrollTrigger: { trigger: '.panel', start: 'top 55%' } })
      gsap.from('.hash', { duration: 2, scrambleText: { text: 'Meet me at the lake in May.', chars: '0123456789abcdef', speed: 0.5 }, ease: 'none', delay: 0.5, scrollTrigger: { trigger: '.modes', start: 'top 60%' } })
    }, root)
    return () => ctx.revert()
  }, [])
  return (
    <section class="between" ref={root}>
      <div class="panel">
        <header class="center"><h2>Public, or just between us</h2><p class="lead">Here’s what BOT Chain sees, either way.</p></header>
        <div class="modes">
          <article class="mode glass">
            <h3>Public</h3>
            <p class="seen serif">Meet me at the lake in May.</p>
            <ul><li>Your words and your friend’s line back</li><li>The date, and how it went</li><li>Both wallet addresses</li></ul>
          </article>
          <article class="mode glass">
            <h3>Just between us</h3>
            <p class="seen hash">0x9f3c71e0…b8d204a6</p>
            <ul><li>A fingerprint of your words, never the words</li><li>The date, and how it went</li><li>Both wallet addresses</li></ul>
          </article>
        </div>
        <p class="panel-note">Private words travel inside your link and stay in your two browsers. Keep that link: nobody else can recover it, us included.</p>
      </div>
    </section>
  )
}

function Questions() {
  return (
    <section class="faq" id="faq">
      <h2>Fair questions</h2>
      <div>{FAQ.map(([q, a]) => <details key={q} name="faq"><summary>{q}<i aria-hidden="true" /></summary><p>{a}</p></details>)}</div>
    </section>
  )
}

function Who() {
  const [text, setText] = useState('')
  const start = (e) => { e.preventDefault(); try { sessionStorage.setItem('pinky:draft', text) } catch { /* fine */ } window.__draft = text; go('/app/new') }
  return (
    <section class="who">
      <header class="center"><h2 class="serif">Who comes to mind?</h2></header>
      <form class="glass" onSubmit={start}>
        <label class="sr" for="who">Your promise</label>
        <input id="who" value={text} onInput={(e) => setText([...e.currentTarget.value].slice(0, MAX_TEXT).join(''))} placeholder="I promise to…" autocomplete="off" />
        <button class="pill small ink" type="submit">{len(text) ? 'Make it clear' : 'Start'}</button>
      </form>
    </section>
  )
}

export function Home() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => { const f = () => setScrolled(window.scrollY > 40); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f) }, [])
  const route = useRoute()
  useEffect(() => {
    const to = route.query.get('to')
    if (to) document.getElementById(to)?.scrollIntoView({ behavior: calm() ? 'instant' : 'smooth' })
  }, [route])
  useEffect(() => {
    let ctx
    document.fonts.ready.then(() => {
      if (!calm()) ctx = gsap.context(() => gsap.utils.toArray('header.center').forEach((h) => gsap.from(h.children, { autoAlpha: 0, y: 22, stagger: 0.1, duration: 1.2, scrollTrigger: { trigger: h, start: 'top 82%' } })))
      ScrollTrigger.refresh()
    })
    return () => ctx?.revert()
  }, [])
  return (
    <div class="site">
      <nav class={`top ${scrolled ? 'scrolled' : ''}`} aria-label="Main"><Link to="/" aria-label="Pinky, home"><Logo /></Link><Link class="pill" to="/app/new">Make a promise</Link></nav>
      <main><Hero /><Small /><Someday /><Endings /><Between /><Questions /><Who /></main>
      <Footer />
    </div>
  )
}
