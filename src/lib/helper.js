import { HELPER_URL, MAX_TEXT, len } from '../config.js'
import { guessDate, niceDate, todayISO } from './dates.js'

export const hasHelper = !!HELPER_URL

/** Asks the Worker for one clearer version. Throws on any trouble; the app then goes on without it. */
export async function askHelper(text) {
  const r = await fetch(HELPER_URL.replace(/\/$/, '') + '/pinky/clear', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, today: todayISO() }),
    signal: AbortSignal.timeout(45_000),
    referrerPolicy: 'strict-origin',
  })
  if (!r.ok) throw new Error('helper ' + r.status)
  return r.json()
}

/** "call grandma" -> "I promise to call grandma"; "no phones" -> "I promise no phones". */
export const promising = (w) => (/^(no|not|never|that|you|we|we['’]ll|you['’]ll|my|a|an|the)\b/i.test(w) ? `I promise ${w}` : `I promise to ${w}`)

/** The same three questions, answered on this device. Not AI: it only tidies what was typed. */
export function splitLocally(text) {
  const what = text.trim().replace(/^i promise(?: that i(?:'|’)?ll| to| i(?:'|’)?ll)?\s*/i, '').replace(/[.!\s]+$/, '')
  return { what, due: guessDate(text), how: '' }
}
export function compose({ what, due, how }) {
  const w = what.trim().replace(/[.!\s]+$/, '')
  if (!w) return ''
  let out = promising(w)
  if (due && !guessDate(w)) out += `, by ${niceDate(due)}`
  out += '.'
  if (how.trim()) out += ` We’ll know by ${how.trim().replace(/[.!\s]+$/, '')}.`
  return out
}
export const fits = (s) => len(s) > 0 && len(s) <= MAX_TEXT

export const KIND_NOTES = {
  self_harm: { title: 'This one we’ll leave out.', body: 'If any of it is about hurting yourself, please don’t carry it alone. You can find somebody to talk to, in your country, right now.', support: true },
  harm: { title: 'This one we’ll leave out.', body: 'Pinky is for promises that are good for both people. If somebody may be in danger, please reach out for help.', support: true },
  control: { title: 'This one we’ll leave out.', body: 'A promise shouldn’t decide who somebody sees, what they wear or where they are. If a relationship feels like that, talking to somebody helps.', support: true },
  illegal: { title: 'This one we’ll leave out.', body: 'Pinky keeps to things that are fine to do. Want to promise something else?' },
  debt: { title: 'Money is better kept elsewhere.', body: 'A pinky promise isn’t a contract, so it’s a poor place for loans and debts. Try promising something you’ll do together.' },
}
