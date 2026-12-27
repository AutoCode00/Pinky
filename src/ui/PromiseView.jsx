import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { api, iface, nameOf, practice, rename, same, SAM, useApp, YOU } from '../lib/api.js'
import { CHAIN, MAX_REPLY, len } from '../config.js'
import { addDays, countdown, dueFromISO, isDue, isoFromDue, isISO, niceDate, todayISO } from '../lib/dates.js'
import { absorb, fragmentFor, inviteKeyFor, photoFor, savePhoto, wordsFor } from '../lib/secrets.js'
import { say } from '../lib/errors.js'
import { PREVIEW, go, shareUrl } from '../lib/router.jsx'
import { calm, gsap, linkUp, shine } from '../lib/motion.js'
import { Fingers } from './Fingers.jsx'
import { Tile } from './Tile.jsx'
import { addToCalendar, sharePicture } from '../lib/share.jsx'

export const stateOf = (p) => (p.result === 1 ? 'kept' : p.result === 3 ? 'letgo' : p.moved ? 'moved' : undefined)
const OUTCOME = { 1: 'Kept', 2: 'Moved', 3: 'Let go' }

export function PromiseTile({ p, ...rest }) {
  const words = wordsFor(p)
  return <Tile look={p.tile} text={words} hidden={!words} due={p.due} since={p.linkedAt > 1 ? p.linkedAt : undefined} state={stateOf(p)} photo={photoFor(p)} {...rest} />
}

/** Runs one transaction at a time and remembers how to try it again. */
export function useTx(onDone) {
  const [tx, setTx] = useState(null)
  const run = async (fn) => {
    const go = async () => {
      setTx({ step: 'start' })
      try {
        const out = await fn((step, hash) => setTx({ step, hash }))
        setTx(null)
        await onDone?.(out)
        return out
      } catch (e) {
        setTx({ error: say(e, iface), install: e.install, retry: go })
      }
    }
    return go()
  }
  return { tx, run, busy: !!tx && !tx.error, clear: () => setTx(null) }
}
export function TxNote({ tx }) {
  if (!tx) return null
  if (tx.error) return (
    <div class="note" role="alert">
      <p>{tx.error}</p>
      {tx.install
        ? <a class="pill small" href="https://metamask.io/download/" target="_blank" rel="noopener">Get MetaMask</a>
        : <button class="pill small" onClick={tx.retry}>Try again</button>}
    </div>
  )
  return (
    <p class="note busy" role="status">
      {practice ? 'Practising…' : tx.step === 'pending' ? 'Writing it down on BOT Chain…' : tx.step === 'sign' ? 'Say yes in your wallet…' : 'Getting ready…'}
      {tx.hash && <a href={`${CHAIN.scan}/tx/${tx.hash}`} target="_blank" rel="noopener">See it on the explorer</a>}
    </p>
  )
}

export function DateField({ value, onChange, id, label = 'Date' }) {
  return <label class="field" for={id}><span>{label}</span><input id={id} type="date" value={value} min={addDays(todayISO(), 1)} max={addDays(todayISO(), 36000)} onInput={(e) => onChange(e.currentTarget.value)} /></label>
}
export const futureDay = (iso) => isISO(iso) && iso > todayISO()

/** One promise, wherever it is in its life. Used on /p/:id and in the app's right-hand panel. */
export function PromiseView({ p, fragment = '', reload, page = false }) {
  const { account } = useApp()
  const root = useRef(null)
  const before = useRef(null)
  const [bad, setBad] = useState(false)
  const [, redraw] = useState(0)
  const [reply, setReply] = useState('')
  const [moving, setMoving] = useState(false)
  const [newDay, setNewDay] = useState('')
  const [copied, setCopied] = useState('')
  const { tx, run, busy, clear } = useTx(reload)

  useEffect(() => { if (fragment) { setBad(absorb(p, fragment).mismatch); redraw((n) => n + 1) } }, [p.id, fragment])
  useEffect(() => { clear(); setMoving(false); setReply(''); setCopied('') }, [p.id, account])

  const words = wordsFor(p)
  const isFrom = same(account, p.from), isTo = same(account, p.to)
  const mine = isFrom ? p.a : isTo ? p.b : 0, theirs = isFrom ? p.b : p.a
  // A bare address is no way to greet somebody; the address itself stays in the small line below.
  const warm = (a) => { const n = nameOf(a, account); return n.startsWith('0x') ? 'your friend' : n }
  const other = warm(isFrom ? p.to : p.from), author = nameOf(p.from, account), up = (t) => t.charAt(0).toUpperCase() + t.slice(1)
  const linked = p.linkedAt > 0, done = p.result === 1 || p.result === 3, due = isDue(p.due)
  const part = isFrom || isTo
  const isPrivate = !p.text
  const forSomebodyElse = !linked && !isFrom && !/^0x0+$/.test(p.to) && !!account && !isTo
  const needsKey = !!p.invite && !inviteKeyFor(p)
  const proposal = p.proposedDue ? { iso: isoFromDue(p.proposedDue), mine: same(p.proposedBy, account) } : null

  // Celebrate only what changes in front of you.
  useLayoutEffect(() => {
    const was = before.current
    before.current = { id: p.id, linked, result: p.result }
    if (!was || was.id !== p.id || calm() || !root.current) return
    if (!was.linked && linked) linkUp(root.current.querySelector('.clasp') ?? root.current)
    if (was.result !== 1 && p.result === 1) shine(root.current, { delay: 0.2 })
    if (was.result !== p.result && p.result !== 1) gsap.from(root.current.querySelector('.tile'), { rotation: -3, scale: 0.95, duration: 1.2 })
  }, [p])

  const link = () => shareUrl(p.id, fragmentFor(p))
  const canShare = !needsKey && !!words
  const copy = async () => { try { await navigator.clipboard.writeText(link()); setCopied('Copied') } catch { setCopied('Copy it from below') } setTimeout(() => setCopied((c) => (c === 'Copied' ? '' : c)), 1800) }
  const addPhoto = (e) => {
    const file = e.currentTarget.files?.[0]
    if (!file) return
    shrink(file).then((data) => { savePhoto(p, data); redraw((n) => n + 1); reload?.() }).catch(() => setCopied('That picture wouldn’t open'))
  }

  let heading, body
  if (!linked && isFrom) {
    heading = due ? 'The day came before the link did' : 'Your pinky is out'
    body = due
      ? <p class="soft">Take this one back, then offer it again with a new date.</p>
      : <>
          {page && <p class="soft">This one needs somebody else. Send them the link and wait for theirs.</p>}
          {canShare
            ? PREVIEW || practice
              ? <button class="pill ink" onClick={() => { api.become(same(p.to, YOU) || same(p.from, SAM) ? YOU : SAM); go(`/p/${p.id}`) }}>Open it as your friend</button>
              : <>
                  <div class="row">
                    <button class="pill ink" onClick={copy}>{copied === 'Copied' ? 'Copied' : 'Copy link'}</button>
                    {navigator.share && <button class="pill" onClick={() => navigator.share({ text: 'I’m holding out a pinky.', url: link() }).catch(() => {})}>Send it</button>}
                  </div>
                  {copied && copied !== 'Copied' && <input class="raw" readOnly value={link()} aria-label="Link" onFocus={(e) => e.currentTarget.select()} />}
                  {(isPrivate || p.invite) && <p class="hint">Whoever has this link can read it and link pinkies, so send it to just them.</p>}
                </>
            : <p class="soft">The full link lives in the browser where you made this. Open Pinky there to send it.</p>}
        </>
  } else if (!linked) {
    heading = `${up(warm(p.from))} is holding out a pinky`
    if (due) body = <p class="soft">The date has passed. Ask them to offer it again with a new one.</p>
    else if (forSomebodyElse) body = <p class="soft">This one is for another wallet, {nameOf(p.to, account)}. If that’s yours too, switch to it.</p>
    else if (bad || needsKey || !words) body = <p class="soft">{bad ? 'This link doesn’t match the promise. ' : ''}Ask your friend to send the full link{!words ? '. Without it, the words stay hidden.' : '.'}</p>
    else body = <>
      {isPrivate
        ? <p class="hint">Just between you two: only a fingerprint of these words is on BOT Chain.</p>
        : <label class="line"><span class="sr">One line back, optional</span><input value={reply} placeholder="Say something back, if you like" onInput={(e) => setReply([...e.currentTarget.value].slice(0, MAX_REPLY).join(''))} disabled={busy} />{len(reply) > 70 && <small>{MAX_REPLY - len(reply)}</small>}</label>}
      {!busy && <button class="pill ink" onClick={() => run((s) => api.link(p, reply.trim(), s))}>Link pinkies</button>}
    </>
  } else if (done) {
    heading = p.result === 1 ? 'You kept it' : 'You let this one go'
    if (!part) heading = p.result === 1 ? 'They kept it' : 'They let this one go'
    body = p.result === 1 ? null : <p class="soft">Some promises did their job by being said.</p>
  } else if (!part) {
    heading = 'Pinkies linked'
    body = <p class="soft">Between {author} and {nameOf(p.to, account)}.</p>
  } else if (proposal && !proposal.mine && !moving) {
    heading = `${up(other)} would like ${niceDate(proposal.iso)}`
    body = !busy && <div class="row">
      <button class="pill ink" onClick={() => run((s) => api.move(p, p.proposedDue, s))}>Move it</button>
      <button class="pill" onClick={() => { setNewDay(addDays(proposal.iso, 1)); setMoving(true) }}>Another day</button>
    </div>
  } else if (proposal?.mine && !moving && !due) {
    heading = `You suggested ${niceDate(proposal.iso)}`
    body = <><p class="soft">It moves when {other} agrees.</p>{!busy && <button class="quiet" onClick={() => { setNewDay(proposal.iso); setMoving(true) }}>Suggest another day</button>}</>
  } else if (!due && !moving) {
    heading = countdown(p.due).replace(/^./, (c) => c.toUpperCase())
    body = <div class="row slim">
      {!PREVIEW && <button class="quiet" onClick={() => addToCalendar(p, words)}>Add to calendar</button>}
      <button class="quiet" onClick={() => { setNewDay(addDays(isoFromDue(p.due), 1)); setMoving(true) }}>Move the date</button>
      {practice && <button class="quiet" onClick={() => { api.skipTo(p); reload() }}>Skip to the day</button>}
    </div>
  } else if (!moving) {
    const differ = mine > 0 && theirs > 0
    heading = differ ? 'You remember it differently' : mine ? `You said ${OUTCOME[mine].toLowerCase()}` : 'How did it go?'
    body = <>
      <p class="soft">{differ ? `${up(other)} said ${OUTCOME[theirs].toLowerCase()}. Talk, then update.` : mine ? `Waiting for ${other}. You can still change yours.` : theirs ? `${up(other)} has answered. Say how it was for you first.` : 'You each answer. It settles when you agree.'}</p>
      {!busy && <div class="answers">
        {[[1, 'Kept'], [2, 'Moved'], [3, 'Let go']].map(([o, name]) => (
          <button key={o} class={`answer o${o}`} aria-pressed={mine === o} onClick={() => (o === 2 ? (setNewDay(proposal?.iso ?? addDays(todayISO(), 7)), setMoving(true)) : mine !== o && run((s) => api.answer(p, o, s)))}><i aria-hidden="true" />{name}</button>
        ))}
      </div>}
    </>
  }
  if (moving && !busy) {
    heading = 'Which day works better?'
    body = <form class="stack" onSubmit={(e) => { e.preventDefault(); if (futureDay(newDay)) run(async (s) => { await api.move(p, dueFromISO(newDay), s); setMoving(false) }) }}>
      <DateField id="newday" value={newDay} onChange={setNewDay} label="New date" />
      <p class="hint">{up(other)} needs to agree before it moves.</p>
      <div class="row"><button class="pill ink" disabled={!futureDay(newDay)}>Suggest it</button><button type="button" class="pill" onClick={() => setMoving(false)}>Not now</button></div>
    </form>
  }

  return (
    <article class={`pv ${page ? 'as-page' : ''}`} ref={root}>
      <div class="pv-art">
        <PromiseTile p={p} />
        <div class="pv-hands">{!linked ? <Fingers pose="alone" label="Pim holds out a hand" /> : p.result === 1 ? <Fingers pose="lean" label="Pim and Pom lean on each other" /> : p.result === 3 ? null : <Fingers label="Pim and Pom, pinkies linked" />}</div>
      </div>
      <div class="pv-text">
        <h1 class="serif">{heading}</h1>
        {words ? <blockquote>{words}</blockquote> : <blockquote class="lost">Just between the two of them.</blockquote>}
        <p class="meta">{author}{linked ? <> and {isTo ? 'you' : nameOf(p.to, account)}</> : null}, {niceDate(isoFromDue(p.due))}{isPrivate ? ', just between you' : ''}</p>
        {p.replyLine && <p class="reply"><span>{nameOf(p.to, account)}</span>{p.replyLine}</p>}
        <div class="acts">{body}<TxNote tx={tx} /></div>
        <div class="row slim end-row">
          {(linked || isFrom) && p.tile === 3 && <label class="quiet pick">{photoFor(p) ? 'Change photo' : 'Add your photo'}<input class="sr" type="file" accept="image/*" onChange={addPhoto} /></label>}
          {linked && words && part && !PREVIEW && <button class="quiet" onClick={() => sharePicture(p, words)}>Save as picture</button>}
          {!linked && isFrom && !busy && <button class="quiet" onClick={() => run(async (s) => { await api.withdraw(p, s); go('/app') })}>Take it back</button>}
          {linked && part && !page && <Nickname addr={isFrom ? p.to : p.from} />}
        </div>
      </div>
    </article>
  )
}

function Nickname({ addr }) {
  const [on, setOn] = useState(false)
  if (!on) return <button class="quiet" onClick={() => setOn(true)}>Name this friend</button>
  return <form class="nick" onSubmit={(e) => { e.preventDefault(); rename(addr, e.currentTarget.elements.nick.value); setOn(false) }}><input name="nick" aria-label="Nickname, saved on this device" placeholder="Nickname" autofocus maxLength={24} /><button class="quiet">Save</button></form>
}

/** Photos stay on this device, small enough for local storage. */
export async function shrink(file, size = 640) {
  const img = await createImageBitmap(file)
  const c = document.createElement('canvas'), s = Math.min(img.width, img.height)
  c.width = c.height = size
  c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size)
  return c.toDataURL('image/webp', 0.8)
}
