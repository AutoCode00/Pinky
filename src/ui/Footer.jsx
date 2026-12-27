import { useEffect, useRef, useState } from 'preact/hooks'
import { CHAIN, CONTRACT_ADDRESS, EXPLORER_URL, LINKS } from '../config.js'
import { Link, asset } from '../lib/router.jsx'
import { calm, gsap } from '../lib/motion.js'
import { Clay, Logo } from './Fingers.jsx'

/** Two counters from the contract, read without loading a wallet library. */
async function readStats() {
  const call = (data, id) => ({ jsonrpc: '2.0', id, method: 'eth_call', params: [{ to: CONTRACT_ADDRESS, data }, 'latest'] })
  const r = await fetch(CHAIN.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify([call('0x8fddae4c', 1), call('0xd5e52acf', 2)]) })
  const j = await r.json()
  return j.sort((a, b) => a.id - b.id).map((x) => Number(BigInt(x.result)))
}

export function Footer() {
  const root = useRef(null)
  const [stats, setStats] = useState(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => { if (CONTRACT_ADDRESS) readStats().then(setStats).catch(() => {}) }, [])
  useEffect(() => {
    if (calm()) return
    const ctx = gsap.context(() => {
      gsap.from('.foot-pim', { xPercent: -70, duration: 1.6, scrollTrigger: { trigger: '.foot-stage', start: 'top 70%' } })
      gsap.from('.foot-bot', { x: 160, autoAlpha: 0, duration: 1.4, scrollTrigger: { trigger: '.foot-stage', start: 'top 70%' } })
      gsap.from('.foot-tile', { y: 60, scale: 0.96, autoAlpha: 0, duration: 1.4, scrollTrigger: { trigger: '.foot-stage', start: 'top 75%' } })
    }, root)
    return () => ctx.revert()
  }, [])
  const copy = async () => { try { await navigator.clipboard.writeText(CONTRACT_ADDRESS); setCopied(true); setTimeout(() => setCopied(false), 1600) } catch { /* clipboard blocked */ } }

  return (
    <footer class="foot" ref={root}>
      <div class="foot-stage">
        <svg class="foot-pim" viewBox="0 0 640 200" aria-hidden="true">
          <Clay who="pim" w={64} d="M -160 190 C 60 170 180 96 330 96 L 566 96" face={[470, 98, 0]} nail={[582, 93, 90]} mood="happy" />
        </svg>
        <div class="foot-tile glass">
          <p class="serif">I promise to keep this safe.</p>
          <div><span>from BOT Chain</span><span>due never</span></div>
        </div>
        <a class="foot-bot pill" href={LINKS.botchain} target="_blank" rel="noopener" aria-label="BOT Chain, opens botchain.ai in a new tab">
          <img src={asset('botchain.svg')} alt="BOT Chain" width="151" height="30" />
        </a>
      </div>
      <div class="foot-contract">
        {CONTRACT_ADDRESS
          ? <>
              <button class="quiet" onClick={copy}>{copied ? 'Address copied' : `PinkyPromise · ${CONTRACT_ADDRESS.slice(0, 6)}…${CONTRACT_ADDRESS.slice(-4)}`}</button>
              <a class="pill small" href={EXPLORER_URL} target="_blank" rel="noopener">View on explorer <span aria-hidden="true">↗</span></a>
            </>
          : <span class="quiet">PinkyPromise · mainnet address coming soon</span>}
      </div>
      <p class="foot-live" aria-live="polite">{stats && `${stats[0].toLocaleString('en')} promises linked · ${stats[1].toLocaleString('en')} promises kept`}</p>
      <nav class="foot-links" aria-label="Footer">
        <Link to="/app/new">Make a promise</Link>
        <Link to="/?to=how">How it works</Link>
        <Link to="/?to=faq">FAQ</Link>
        <a href={LINKS.docs} target="_blank" rel="noopener">BOT Chain docs</a>
        <a href={LINKS.faucet} target="_blank" rel="noopener">Faucet</a>
        <a href={LINKS.telegram} target="_blank" rel="noopener">Telegram</a>
        <Link to="/privacy">Privacy</Link>
      </nav>
      <div class="foot-end"><Logo /><span>© 2026 Pinky · pinkies don’t lie</span></div>
    </footer>
  )
}
