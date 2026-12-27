import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { guessDate, dueFromISO, isoFromDue } from '../src/lib/dates.js'
import { absorb, fragmentFor, prepare, wordsFor, inviteKeyFor } from '../src/lib/secrets.js'
import { ethers } from 'ethers'

test('everybody sees the same day, and it can always be tomorrow', () => {
  const code = `import {dueFromISO,isoFromDue,addDays,todayISO} from './src/lib/dates.js';
    for (const iso of ['2027-01-10','2027-03-28','2027-07-01','2027-10-31']) if (isoFromDue(dueFromISO(iso))!==iso) throw iso;
    if (dueFromISO(addDays(todayISO(),1))*1000<=Date.now()) throw 'tomorrow is in the past'`
  for (const TZ of ['Pacific/Pago_Pago', 'Pacific/Honolulu', 'America/Los_Angeles', 'America/New_York', 'UTC', 'Europe/Paris', 'Asia/Kolkata', 'Asia/Tokyo', 'Pacific/Auckland', 'Pacific/Kiritimati'])
    execFileSync('node', ['--input-type=module', '-e', code], { env: { ...process.env, TZ } })
  assert.equal(isoFromDue(dueFromISO('2027-05-05')), '2027-05-05')
})
test('reads everyday dates', () => {
  const t = '2026-12-25' // a Friday
  const cases = { 'call grandma on Sunday': '2026-12-27', 'swim by June': '2027-06-01', tomorrow: '2026-12-26', 'on friday': '2027-01-01', 'in 2 weeks': '2027-01-08', 'on March 3': '2027-03-03', 'the 5th of may': '2027-05-05', 'this weekend': '2026-12-26', someday: '', 'I may call you': '' }
  for (const [k, v] of Object.entries(cases)) assert.equal(guessDate(k, t), v, k)
})
test('a private link carries its words, and only fits its own promise', () => {
  const s = prepare({ text: 'olá 🤙 secret', isPrivate: true, open: true })
  const p = { text: '', textHash: s.textHash, invite: s.invite }
  const frag = fragmentFor(p)
  assert.ok(!frag.includes('secret'))
  assert.equal(absorb(p, frag).mismatch, false)
  assert.equal(wordsFor(p), 'olá 🤙 secret')
  assert.ok(inviteKeyFor(p))
  const other = { text: '', textHash: ethers.id('x'), invite: ethers.Wallet.createRandom().address }
  assert.equal(absorb(other, frag).mismatch, true)
  assert.equal(wordsFor(other), '')
  assert.equal(absorb(p, '#t=%%%&s=1').mismatch, true)
})
