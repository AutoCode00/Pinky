import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { api, same, useApp } from '../lib/api.js'
import { MAX_TEXT, len } from '../config.js'
import { dueFromISO, guessDate, niceDate, isoFromDue } from '../lib/dates.js'
import { askHelper, compose, fits, hasHelper, KIND_NOTES, promising, splitLocally } from '../lib/helper.js'
import { savePhoto, wordsFor } from '../lib/secrets.js'
import { Link, go } from '../lib/router.jsx'
import { LOOKS, Tile } from '../ui/Tile.jsx'
import { DateField, TxNote, futureDay, shrink, useTx } from '../ui/PromiseView.jsx'
import { calm, gsap } from '../lib/motion.js'
import { isAddress } from 'ethers'

const takeDraft = () => {
  let t = window.__draft ?? ''
  try { t ||= sessionStorage.getItem('pinky:draft') ?? ''; sessionStorage.removeItem('pinky:draft') } catch { /* fine */ }
  delete window.__draft
  return t
}
const startsRight = (t) => (/^i(['’]ll| will)? promise/i.test(t.trim()) || !t.trim() ? t.trim() : promising(t.trim().replace(/^(to|i will|i['’]ll)\s+/i, '')))

export function New() {
  const { account } = useApp()
  const root = useRef(null)
  const [step, setStep] = useState(1)
  const [text, setText] = useState(takeDraft)
  const [isPrivate, setPrivate] = useState(true)
  const [ai, setAi] = useState(null) // null | asking | busy | failed | vague | {declined} | {clear}
  const [parts, setParts] = useState(null) // the three questions, answered here
  const [due, setDue] = useState('')
  const [look, setLook] = useState(0)
  const [photo, setPhoto] = useState(null)
  const [to, setTo] = useState('')
  const [named, setNamed] = useState(false)
  const ask = useRef(0)
  const { tx, run, busy } = useTx()

  useLayoutEffect(() => {
    if (calm()) return
    const ctx = gsap.context(() => gsap.from('.step > *', { autoAlpha: 0, y: 18, stagger: 0.07, duration: 0.8 }), root)
    return () => ctx.revert()
  }, [step])
  useLayoutEffect(() => {
    if (calm() || !(parts || ai?.clear)) return
    const ctx = gsap.context(() => gsap.from('.trio > *', { autoAlpha: 0, y: -26, scale: 0.94, stagger: 0.12, duration: 0.9 }), root)
    return () => ctx.revert()
  }, [!!parts, !!ai?.clear])

  const toStep2 = (e) => {
    e?.preventDefault()
    const t = startsRight(text)
    if (!fits(t)) return
    setText(t); setDue(due || guessDate(t)); setAi(null); setParts(null); setStep(2)
  }
  const askNow = async () => {
    const mine = ++ask.current
    setAi('busy')
    try {
      const r = await askHelper(text)
      if (mine !== ask.current) return
      if (r.status === 'clear') { setAi({ clear: r }) } else if (r.status === 'declined') setAi({ declined: KIND_NOTES[r.kind] ?? KIND_NOTES.harm })
      else { setAi('vague'); setParts(splitLocally(text)) }
    } catch { if (mine === ask.current) setAi('failed') }
  }
  const own = () => { ask.current++; setAi(null); setParts(null) }
  const patch = (k) => (v) => { const n = { ...parts, [k]: v }; setParts(n); if (k === 'due') setDue(v) }
  const composed = parts && compose(parts)
  const finish = (words, day) => { setText(words); setDue(day); setAi(null); setParts(null); setStep(3) }

  const badTo = named && to && (!isAddress(to.trim()) || same(to.trim(), account))
  const offer = () => run(async (s) => {
    const id = await api.offer({ to: named && to.trim() ? to.trim() : null, text, isPrivate, tile: look, due: dueFromISO(due) }, s)
    if (photo) { const p = await api.get(id); if (p) savePhoto(p, photo) }
    go(`/p/${id}`)
  })
  const back = () => { ask.current++; step === 2 && (ai || parts) ? own() : setStep(step - 1) }
  const words = text
  useEffect(() => { setDue((d) => d) }, [step])

  return (
    <main class="new" ref={root}>
      <header class="new-top">
        {step > 1 ? <button class="quiet" onClick={back} disabled={busy}>Back</button> : <Link class="quiet" to="/app">Close</Link>}
        <ol class="steps" aria-label={`Step ${step} of 3`}>{[1, 2, 3].map((n) => <li key={n} class={n === step ? 'on' : n < step ? 'past' : ''} />)}</ol>
      </header>

      {step === 1 && <form class="step" onSubmit={toStep2}>
        <label class="sr" for="say">Your promise</label>
        <textarea id="say" class="serif big" rows={3} autofocus value={text} placeholder="I promise…" onInput={(e) => setText([...e.currentTarget.value.replace(/\n/g, ' ')].slice(0, MAX_TEXT).join(''))} onKeyDown={(e) => { if (e.key === 'Enter') toStep2(e) }} />
        <p class="count" aria-live="polite">{len(text) > 150 ? `${MAX_TEXT - len(text)} left` : ''}</p>
        <Privacy value={isPrivate} onChange={setPrivate} />
        <button class="pill ink" disabled={!fits(startsRight(text))}>Next</button>
      </form>}

      {step === 2 && !ai && !parts && <div class="step" key="a">
        <h1 class="serif">{words}</h1>
        <DateField id="due" value={due} onChange={setDue} label="By when" />
        <div class="row">
          {hasHelper && <button class="pill ink" onClick={() => (isPrivate ? setAi('asking') : askNow())}>Make it clearer</button>}
          {!hasHelper && <button class="pill ink" onClick={() => setParts({ ...splitLocally(text), due })}>Make it clearer</button>}
          <button class="pill" disabled={!futureDay(due)} onClick={() => finish(text, due)}>Keep my own words</button>
        </div>
        {hasHelper && <button class="quiet" onClick={() => setParts({ ...splitLocally(text), due })}>Answer three questions instead</button>}
      </div>}
      {step === 2 && ai === 'asking' && <div class="step" key="b">
        <h1 class="serif">May the helper read this one?</h1>
        <p class="soft">You chose “just between us”. To suggest clearer words, your sentence is sent to an AI once. We don’t keep it, and it never goes on-chain.</p>
        <div class="row"><button class="pill ink" onClick={askNow}>Yes, this once</button><button class="pill" onClick={() => { setAi(null); setParts({ ...splitLocally(text), due }) }}>No, I’ll do it myself</button></div>
      </div>}
      {step === 2 && ai === 'busy' && <div class="step" key="c"><h1 class="serif thinking">{words}</h1><p class="soft" role="status">Finding the what, the when and the how…</p><button class="quiet" onClick={own}>Never mind</button></div>}
      {step === 2 && ai === 'failed' && <div class="step" key="d">
        <h1 class="serif">The helper is having a moment</h1><p class="soft">Your own words are good words. Carry on with them, or answer three short questions.</p>
        <div class="row"><button class="pill ink" onClick={own}>Use my own words</button><button class="pill" onClick={() => { setAi(null); setParts({ ...splitLocally(text), due }) }}>Three questions</button></div>
      </div>}
      {step === 2 && ai?.declined && <div class="step" key="e">
        <h1 class="serif">{ai.declined.title}</h1><p class="soft">{ai.declined.body}</p>
        {ai.declined.support && <a class="pill" href="https://findahelpline.com" target="_blank" rel="noopener">Find somebody to talk to</a>}
        <button class="quiet" onClick={() => { own(); setText(''); setDue(''); setStep(1) }}>Write something else</button>
      </div>}
      {step === 2 && ai?.clear && <Clear r={ai.clear} onUse={() => finish(ai.clear.text, ai.clear.due)} onEdit={() => { setParts({ what: ai.clear.what || splitLocally(ai.clear.text).what, due: ai.clear.due, how: ai.clear.how }); setAi(null) }} onOwn={own} />}
      {step === 2 && parts && (ai === null || ai === 'vague') && <form class="step" key="f" onSubmit={(e) => { e.preventDefault(); if (fits(composed) && futureDay(parts.due) && parts.what.trim()) finish(composed, parts.due) }}>
        <h1 class="serif">{ai === 'vague' ? 'What would it look like when it’s done?' : 'What, by when, and how you’ll know'}</h1>
        <div class="trio">
          <label class="part p1"><span>I promise</span><input value={parts.what} onInput={(e) => patch('what')(e.currentTarget.value)} placeholder="call grandma" /></label>
          <label class="part p2"><span>By when</span><DateBare value={parts.due} onChange={patch('due')} /></label>
          <label class="part p3"><span>We’ll know by</span><input value={parts.how} onInput={(e) => patch('how')(e.currentTarget.value)} placeholder="a photo after" /></label>
        </div>
        <p class="soft composed" aria-live="polite">{composed}{composed && !fits(composed) && ' That’s a bit long.'}</p>
        <div class="row"><button class="pill ink" disabled={!parts.what.trim() || !fits(composed) || !futureDay(parts.due)}>Use this</button><button type="button" class="pill" onClick={own}>Keep my own words</button></div>
      </form>}

      {step === 3 && <div class="step wide">
        <h1 class="serif">Give it a face</h1>
        <div class="looks" role="radiogroup" aria-label="Tile">
          {LOOKS.map((n, i) => <button key={n} role="radio" aria-checked={look === i} aria-label={n} onClick={() => setLook(i)}><Tile look={i} text={words} due={dueFromISO(due)} photo={i === 3 ? photo : null} /></button>)}
        </div>
        {look === 3 && <label class="quiet pick">{photo ? 'Change photo' : 'Add your own photo'}<input class="sr" type="file" accept="image/*" onChange={(e) => { const f = e.currentTarget.files?.[0]; if (f) shrink(f).then(setPhoto).catch(() => {}) }} /></label>}
        {look === 3 && <p class="hint">Photos stay on this device. Your friend can add their own.</p>}
        <p class="summary">{words} <span>{niceDate(isoFromDue(dueFromISO(due)))}</span></p>
        <Privacy value={isPrivate} onChange={setPrivate} />
        {named
          ? <div class="stack"><label class="field" for="to"><span>Friend’s wallet</span><input id="to" value={to} onInput={(e) => setTo(e.currentTarget.value)} placeholder="0x…" spellcheck={false} autocomplete="off" /></label>{badTo && <p class="hint">{same(to.trim(), account) ? 'This one needs somebody else.' : 'That doesn’t look like a wallet address.'}</p>}<button class="quiet" onClick={() => { setNamed(false); setTo('') }}>Send a link instead</button></div>
          : <button class="quiet" onClick={() => setNamed(true)}>I know my friend’s wallet</button>}
        {!busy && <button class="pill ink" disabled={named && (!to.trim() || badTo)} onClick={offer}>Offer my pinky</button>}
        <TxNote tx={tx} />
      </div>}
    </main>
  )
}

const DateBare = ({ value, onChange }) => <input type="date" value={value} onInput={(e) => onChange(e.currentTarget.value)} />

function Clear({ r, onUse, onEdit, onOwn }) {
  return <div class="step">
    <h1 class="serif">{r.text}</h1>
    <ul class="trio read"><li class="part p1"><span>What</span><b>{r.what}</b></li><li class="part p2"><span>By when</span><b>{niceDate(r.due)}</b></li><li class="part p3"><span>How we’ll know</span><b>{r.how}</b></li></ul>
    <div class="row"><button class="pill ink" onClick={onUse}>Use this</button><button class="pill" onClick={onEdit}>Edit it</button></div>
    <button class="quiet" onClick={onOwn}>Keep my own words</button>
  </div>
}

function Privacy({ value, onChange }) {
  return <fieldset class="seg-wrap"><legend class="sr">Who can read it</legend>
    <div class="seg" data-on={value ? 0 : 1}>
      <label><input type="radio" name="priv" class="sr" checked={value} onChange={() => onChange(true)} />Just between us</label>
      <label><input type="radio" name="priv" class="sr" checked={!value} onChange={() => onChange(false)} />Public</label>
    </div>
    <p class="hint">{value ? 'Only a fingerprint goes on-chain. Your words travel in the link.' : 'Your words go on BOT Chain, where anyone can read them for good.'}</p>
  </fieldset>
}
