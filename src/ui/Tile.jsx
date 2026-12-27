import { countdown, daysLeft, isoFromDue, shortDate } from '../lib/dates.js'
import { splitLocally } from '../lib/helper.js'
import { asset } from '../lib/router.jsx'

export const LOOKS = ['Sunrise', 'Ticket', 'Rings', 'Polaroid', 'Dots', 'Big type']
const FALLBACK_PHOTO = asset('photos/beach.webp')

/** The part worth showing on a small square: no "I promise to", first sentence only. */
export function essence(text) {
  const { what } = splitLocally(text.split(/(?<=[^\s.]{2})[.!?]\s/)[0])
  return what.charAt(0).toUpperCase() + what.slice(1)
}
const sizeOf = (s) => (s.length < 26 ? 'l' : s.length < 58 ? 'm' : 's')

/**
 * state: undefined | 'kept' | 'moved' | 'letgo'
 * Everything inside is sized in container units, so one tile works from 90px to a share card.
 */
export function Tile({ look = 0, text = '', due, since, state, photo, hidden, note, class: cls = '', ...rest }) {
  const name = LOOKS[look] ?? LOOKS[0]
  const key = name.toLowerCase().replace(' ', '')
  const words = hidden ? 'Just between us' : essence(text)
  const iso = due ? isoFromDue(due) : ''
  const sub = note ?? (state === 'kept' ? 'Kept' : state === 'letgo' ? 'Let go' : due ? countdown(due) : '')
  return (
    <div class={`tile t-${key} is-${state ?? 'open'} z-${sizeOf(words)} ${cls}`} {...rest}>
      <div class="tile-in">
        {key === 'sunrise' && <><i class="sun" /><p>{words}</p><small>{sub}</small></>}
        {key === 'ticket' && <>
          <div class="stub"><b>{iso ? Number(iso.slice(8)) : '–'}</b><span>{iso ? shortDate(iso).replace(/\d+\s?/, '').trim() : 'soon'}</span></div>
          <div class="pass"><p>{words}</p><small>{sub}</small></div>
        </>}
        {key === 'rings' && <>
          <svg viewBox="0 0 100 62" aria-hidden="true" fill="none" stroke-width="2.6">
            {[7, 13, 19, 25].map((r) => <circle key={r} cx="37" cy="31" r={r} stroke="var(--r1)" />)}
            {[7, 13, 19, 25].map((r) => <circle key={r} cx="63" cy="31" r={r} stroke="var(--r2)" />)}
          </svg>
          <p>{words}</p><small>{sub}</small>
        </>}
        {key === 'polaroid' && <figure><img src={photo || FALLBACK_PHOTO} alt="" crossorigin="anonymous" /><figcaption>{words}</figcaption></figure>}
        {key === 'dots' && <><Dots due={due} since={since} done={!!state && state !== 'moved'} /><p>{words}</p><small>{sub}</small></>}
        {key === 'bigtype' && <><p>{words}</p><small>{sub}</small></>}
      </div>
      {state === 'moved' && <span class="fold" aria-hidden="true"><b>{iso && shortDate(iso)}</b></span>}
      {state === 'kept' && <span class="gloss" aria-hidden="true"><i class="shine" /></span>}
    </div>
  )
}

/** One dot per day. The ones still to come are filled; at most 35 so they stay dots. */
function Dots({ due, since, done }) {
  const left = due ? Math.max(0, daysLeft(due)) : 12
  const total = Math.min(35, Math.max(left, since && due ? Math.round((due - since) / 86400) : 0, 14))
  const on = done ? 0 : Math.min(left, total)
  return <div class="dots">{Array.from({ length: total }, (_, i) => <i key={i} class={i < on ? 'on' : ''} />)}</div>
}
