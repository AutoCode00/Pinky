// Practice mode: the same rules as the contract, kept in this browser. Nothing goes on-chain.
import { prepare, inviteKeyFor, read, write } from './secrets.js'
import { friendly } from './errors.js'
import { addDays, dueFromISO, todayISO } from './dates.js'
import { ethers } from 'ethers'

export const YOU = '0x1111111111111111111111111111111111111111'
export const SAM = '0x2222222222222222222222222222222222222222'
export const MIA = '0x3333333333333333333333333333333333333333'
const NONE = ethers.ZeroAddress
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const stop = (name) => { throw { name } }

function seed() {
  const at = (n) => dueFromISO(addDays(todayISO(), n))
  const base = { replyLine: '', linkedAt: 1, a: 0, b: 0, result: 0, invite: null, proposedDue: 0, proposedBy: NONE, moved: false }
  const mk = (id, from, to, text, tile, days, more = {}) => ({ ...base, id, from, to, text, textHash: ethers.id(text), tile, due: at(days), ...more })
  return [
    mk(1, YOU, SAM, 'I promise to call grandma on Sunday and send you a photo after.', 0, -9, { a: 1, b: 1, result: 1, replyLine: 'she will love it' }),
    mk(2, SAM, YOU, 'I promise to swim twenty lengths without stopping.', 2, 24, { replyLine: 'I’ll bring the towels' }),
    mk(3, YOU, MIA, 'I promise no phones at dinner this week.', 5, 6, { replyLine: 'mine goes in the drawer' }),
    mk(4, MIA, YOU, 'I promise to book the trip we keep postponing.', 1, 16, { moved: true, result: 2 }),
    mk(5, YOU, SAM, 'I promise to give your book back, with the page still folded.', 4, 11),
    mk(6, YOU, MIA, 'I promise to learn one song on the ukulele.', 3, -20, { a: 3, b: 3, result: 3 }),
    mk(7, SAM, YOU, 'I promise to fix the squeaky door.', 5, 0),
  ]
}

export function createPractice(emit) {
  let db = read('practice') ?? seed()
  let account = read('practice-who') ?? YOU
  let skew = read('practice-skew') ?? 0
  const now = () => Date.now() / 1000 + skew
  const save = () => write('practice', db)
  const find = (id) => db.find((p) => p.id === Number(id)) ?? null
  const push = () => emit({ account, chainOk: true, skew })
  const tx = async (step, fn) => { step('sign'); await wait(350); step('pending'); await wait(750); const r = fn(); save(); return r }
  const mine = (p) => account === p.from ? 'a' : account === p.to ? 'b' : stop('NotYours')
  const live = (p) => { if (!p.linkedAt) stop('NotLinkedYet'); if (p.result === 1 || p.result === 3) stop('AlreadyFinished'); return mine(p) }

  return {
    mode: 'practice',
    connect: async () => { push(); return account },
    switchChain: async () => {},
    restore: async () => push(),
    forget: () => {},
    become(who) { account = who; write('practice-who', who); push() },
    skipTo(p) { skew = Math.max(skew, p.due - Date.now() / 1000 + 60); write('practice-skew', skew); push() },
    reset() { db = seed(); skew = 0; write('practice-skew', 0); save(); push() },
    get: async (id) => { const p = find(id); return p && { ...p } },
    list: async (who) => db.filter((p) => p.from === who || p.to === who).map((p) => ({ ...p })).reverse(),
    stats: async () => ({ linked: db.filter((p) => p.linkedAt).length, kept: db.filter((p) => p.result === 1).length }),
    offer: ({ to, text, isPrivate, tile, due }, step) => tx(step, () => {
      if (to === account) stop('NeedsSomebodyElse')
      if (due <= now()) stop('DateHasPassed')
      const s = prepare({ text, isPrivate, open: !to })
      const id = Math.max(0, ...db.map((p) => p.id)) + 1
      db.push({ id, from: account, to: to || NONE, text: isPrivate ? '' : text, textHash: isPrivate ? s.textHash : ethers.id(text), replyLine: '', tile, due, linkedAt: 0, a: 0, b: 0, result: 0, invite: s.invite, proposedDue: 0, proposedBy: NONE, moved: false })
      return id
    }),
    link: ({ id }, reply, step) => tx(step, () => {
      const p = find(id) ?? stop('NotFound')
      if (account === p.from) stop('NeedsSomebodyElse')
      if (p.linkedAt) stop('AlreadyLinked')
      if (p.to !== NONE && p.to !== account) stop('NotYours')
      if (p.due <= now()) stop('DateHasPassed')
      if (p.invite && !inviteKeyFor(p)) throw friendly('Ask your friend to send the full link.')
      Object.assign(p, { to: account, replyLine: reply, linkedAt: Math.floor(now()) })
    }),
    withdraw: ({ id }, step) => tx(step, () => {
      const p = find(id) ?? stop('NotFound')
      if (p.from !== account) stop('NotYours')
      if (p.linkedAt) stop('AlreadyLinked')
      db = db.filter((x) => x !== p)
    }),
    answer: ({ id }, o, step) => tx(step, () => {
      const p = find(id) ?? stop('NotFound')
      const me = live(p)
      if (now() < p.due) stop('TooEarly')
      p[me] = o
      if (p.proposedBy === account) Object.assign(p, { proposedDue: 0, proposedBy: NONE })
      if (p.a === p.b) Object.assign(p, { result: o, moved: false, proposedDue: 0, proposedBy: NONE })
    }),
    move: ({ id }, due, step) => tx(step, () => {
      const p = find(id) ?? stop('NotFound')
      const me = live(p), other = me === 'a' ? 'b' : 'a'
      if (due <= now()) stop('DateHasPassed')
      if (p.proposedDue === due && p.proposedBy !== account) {
        Object.assign(p, { due, result: 2, moved: true, a: 0, b: 0, proposedDue: 0, proposedBy: NONE })
      } else {
        if (p.proposedDue && p.proposedBy !== account) p[other] = 0
        Object.assign(p, { [me]: 2, proposedDue: due, proposedBy: account })
      }
    }),
  }
}
