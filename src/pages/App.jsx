import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { api, nameOf, practice, same, SAM, short, useApp, YOU } from '../lib/api.js'
import { CHAIN } from '../config.js'
import { Link, go, promiseId, useMedia, useRoute } from '../lib/router.jsx'
import { isDue, niceDate, isoFromDue } from '../lib/dates.js'
import { say } from '../lib/errors.js'
import { wordsFor } from '../lib/secrets.js'
import { essence } from '../ui/Tile.jsx'
import { Fingers, Logo } from '../ui/Fingers.jsx'
import { PromiseTile, PromiseView } from '../ui/PromiseView.jsx'
import { Flip, calm, gsap } from '../lib/motion.js'
import { read, write } from '../lib/secrets.js'
import { New } from './New.jsx'

const VIEWS = ['Coming up', 'Waiting', 'Kept']
const viewOf = (p) => (!p.linkedAt ? 'Waiting' : p.result === 1 ? 'Kept' : p.result === 3 ? 'Let go' : 'Coming up')

export default function App() {
  const route = useRoute()
  const id = promiseId(route)
  return <>
    {practice && <PracticeBar />}
    {route.path === '/app/new' ? <New /> : route.path.startsWith('/p') ? <Offer id={id} hash={route.hash} key={id} /> : <Shelf />}
  </>
}

function PracticeBar() {
  const { account } = useApp()
  const swap = () => api.become(same(account, SAM) ? YOU : SAM)
  return <div class="practice" role="note"><span>Practice mode: nothing goes on-chain.</span><button onClick={swap}>You’re {same(account, SAM) ? 'Sam' : 'Alex'}. Switch</button><button onClick={() => { api.reset(); api.become(YOU); go('/app') }}>Start over</button></div>
}

export function Wallet() {
  const { account, chainOk } = useApp()
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  if (practice) return null
  const act = async (fn) => { setBusy(true); setErr(null); try { await fn() } catch (e) { setErr({ text: say(e), install: e.install }) } setBusy(false) }
  return <div class="wallet">
    {!account ? <button class="pill small" disabled={busy} onClick={() => act(api.connect)}>{busy ? 'Connecting…' : 'Connect'}</button>
      : !chainOk ? <button class="pill small" disabled={busy} onClick={() => act(api.switchChain)}>Switch to {CHAIN.name}</button>
      : <button class="pill small" onClick={api.forget} title="Disconnect"><i class="ok" />{short(account)}</button>}
    {err && <p class="wallet-err" role="alert">{err.text} {err.install && <a href="https://metamask.io/download/" target="_blank" rel="noopener">Get MetaMask</a>}</p>}
  </div>
}

/** Reads now, then quietly again while the page is open. */
function useChain(fn, deps) {
  const [s, set] = useState({ loading: true })
  const n = useRef(0)
  const load = useCallback(async () => {
    const me = ++n.current
    try { const data = await fn(); if (me === n.current) set({ data }) } catch { if (me === n.current) set((o) => ({ ...o, loading: false, error: true })) }
  }, deps)
  useEffect(() => {
    set({ loading: true }); load()
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 15000)
    return () => { clearInterval(t); n.current++ }
  }, [load])
  return { ...s, load }
}

function Offer({ id, hash }) {
  const { account, skew } = useApp()
  const { data: p, loading, error, load } = useChain(() => (id ? api.get(id) : Promise.resolve(null)), [id, account, skew])
  return <div class="offer">
    <header class="app-top"><Link to="/app" aria-label="My promises"><Logo /></Link><Wallet /></header>
    {p ? <PromiseView p={p} fragment={hash} reload={load} page />
      : loading ? <p class="loading" role="status">Finding your promise…</p>
      : error ? <Empty title="BOT Chain didn’t answer" text="Your promise is safe. Check your connection and try again."><button class="pill" onClick={load}>Try again</button></Empty>
      : <Empty title="This promise isn’t here" text="It may have been taken back, or the link is missing a piece."><Link class="pill" to="/app/new">Make a new one</Link></Empty>}
  </div>
}

function Empty({ title, text, children, pose = 'apart' }) {
  return <div class="empty"><Fingers pose={pose} /><h1 class="serif">{title}</h1><p class="soft">{text}</p>{children}</div>
}

function Shelf() {
  const { account, skew } = useApp()
  const wide = useMedia('(min-width: 1080px)')
  const [view, setView] = useState('All')
  const [friend, setFriend] = useState(null)
  const [open, setOpen] = useState(null)
  const [hidden, setHidden] = useState(() => read('hidden') ?? [])
  const { data, loading, error, load } = useChain(() => (account ? api.list(account) : Promise.resolve([])), [account, skew])
  const main = useRef(null), flip = useRef(null), first = useRef(true), sheet = useRef(null)
  const other = (p) => (same(p.from, account) ? p.to : p.from)
  const all = (data ?? []).filter((p) => !hidden.includes(p.id))
  const shown = all.filter((p) => !friend || same(other(p), friend))
  const groups = [...VIEWS, 'Let go'].filter((v) => view === 'All' || v === view )
    .map((v) => [v, shown.filter((p) => viewOf(p) === v).sort((a, b) => (v === 'Coming up' ? a.due - b.due : b.due - a.due))]).filter(([, l]) => l.length)
  const current = all.find((p) => p.id === open)

  useEffect(() => { setOpen(null); setFriend(null); first.current = true }, [account])
  useEffect(() => { if (wide && open == null && all.length) setOpen((all.find((p) => p.linkedAt && !p.result && isDue(p.due)) ?? groups[0]?.[1][0] ?? all[0]).id) }, [wide, data])
  const change = (fn) => { if (!calm() && main.current) flip.current = Flip.getState(main.current.querySelectorAll('.app-tile')); fn() }
  useLayoutEffect(() => {
    if (!flip.current) return
    Flip.from(flip.current, { targets: main.current.querySelectorAll('.app-tile'), duration: 0.7, ease: 'expo.out', onEnter: (e) => gsap.fromTo(e, { autoAlpha: 0, scale: 0.9 }, { autoAlpha: 1, scale: 1, duration: 0.6 }) })
    flip.current = null
  }, [view, friend])
  useLayoutEffect(() => {
    if (!first.current || !all.length || calm()) return
    first.current = false
    gsap.from(main.current.querySelectorAll('.app-tile'), { autoAlpha: 0, y: 34, scale: 0.94, stagger: 0.06, duration: 0.9, clearProps: 'all' })
  }, [data])
  useEffect(() => { if (!wide && current) sheet.current?.showModal?.() }, [wide, open])

  const friends = [...all.reduce((m, p) => { const a = other(p); if (!/^0x0+$/.test(a) && !m.has(a)) m.set(a, p); return m }, new Map())]
  const hide = (p) => { const next = [...hidden, p.id]; setHidden(next); write('hidden', next); setOpen(null); sheet.current?.close?.() }
  const panel = current && <>
    <PromiseView p={current} reload={load} />
    {!current.linkedAt && !same(current.from, account) && <button class="quiet not-me" onClick={() => hide(current)}>Not for me, hide it</button>}
  </>

  return <div class={`shelf ${all.length ? '' : 'bare'}`}>
    <aside class="side">
      <Link to="/" aria-label="Pinky, home"><Logo /></Link>
      {friends.length > 0 && <ul>
        {friends.map(([a, p]) => <li key={a}><button aria-pressed={same(friend, a)} onClick={() => change(() => setFriend(same(friend, a) ? null : a))}>
          <Face addr={a} /><span><b>{nameOf(a, account)}</b><small>{wordsFor(p) ? essence(wordsFor(p)) : 'Just between you'}</small></span>
        </button></li>)}
      </ul>}
      <Link class="pill" to="/app/new">Make a promise</Link>
    </aside>
    <main ref={main}>
      <header class="app-top">
        <span class="only-small"><Link to="/" aria-label="Pinky, home"><Logo /></Link></span>
        {all.length > 0 && <div class="views" role="group" aria-label="Show">{['All', ...VIEWS].map((v) => <button key={v} class={v === view ? 'pill small' : 'tab'} aria-pressed={v === view} onClick={() => change(() => setView(v))}>{v}</button>)}</div>}
        <Wallet />
      </header>
      {!account ? <Empty title="Your promises live with your wallet" text="Connect to see them, or start writing one first."><div class="row"><Link class="pill ink" to="/app/new">Make a promise</Link></div></Empty>
        : loading && !data ? <p class="loading" role="status">Fetching your promises…</p>
        : error && !data ? <Empty title="BOT Chain didn’t answer" text="Your promises are safe. Try again in a moment."><button class="pill" onClick={load}>Try again</button></Empty>
        : !all.length ? <Empty title="Nothing promised yet" text="Think of one small thing, and one person."><Link class="pill ink" to="/app/new">Make a promise</Link></Empty>
        : !groups.length ? <p class="soft none">{view === 'Kept' ? 'The kept ones will shine here.' : 'Nothing here right now.'}</p>
        : groups.map(([name, list]) => <section key={name} class="shelf-row"><h2>{name}</h2><div class="tiles">
            {list.map((p) => <button key={p.id} class="app-tile" data-flip-id={p.id} aria-pressed={wide && p.id === open} aria-label={`${wordsFor(p) || 'Just between you'}, ${nameOf(other(p), account)}, ${niceDate(isoFromDue(p.due))}`} onClick={() => { setOpen(p.id); if (!wide && p.id === open) sheet.current?.showModal?.() }}>
              <PromiseTile p={p} />{viewOf(p) === 'Coming up' && isDue(p.due) && <i class="ping" />}
            </button>)}
          </div></section>)}
    </main>
    {wide && all.length > 0 && <aside class="open">{panel}</aside>}
    {!wide && current && <dialog class="sheet" ref={sheet} onClose={() => setOpen(null)} onClick={(e) => e.target === sheet.current && sheet.current.close()}><div><button class="quiet close" onClick={() => sheet.current.close()}>Close</button>{panel}</div></dialog>}
    <nav class="dock glass" aria-label="App"><Link to="/app/new" aria-label="Make a promise"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg></Link></nav>
  </div>
}

/** A little clay fingertip, coloured from the address. */
function Face({ addr }) {
  const hue = [22, 219, 332, 14, 260, 190][parseInt(addr.slice(-2), 16) % 6]
  return <svg class="friend" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="22" fill={`hsl(${hue} 90% 94%)`} /><path d="M12 46V24a10 10 0 0 1 20 0v22" fill={`hsl(${hue} 90% 76%)`} /><path d="M18 25v1.6M26 25v1.6" stroke={`hsl(${hue} 60% 18%)`} stroke-width="2.4" stroke-linecap="round" /><path d="M20 30q2 2 4 0" fill="none" stroke={`hsl(${hue} 60% 18%)`} stroke-width="1.6" stroke-linecap="round" /></svg>
}
