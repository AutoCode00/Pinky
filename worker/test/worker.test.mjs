import test from 'node:test'
import assert from 'node:assert/strict'
import { handle, check, dayOf } from '../src/index.js'

const env = { ALLOWED_ORIGINS: 'https://pinky.test', MODEL: 'm' }
const today = new Date().toISOString().slice(0, 10)
const later = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)
const good = { status: 'clear', kind: 'none', what: 'call grandma', due: later, how: 'a photo', text: 'I promise to call grandma on Sunday.' }
let seen
const fake = (out, stop = 'end_turn') => () => ({ beta: { messages: { create: async (p) => { seen = p; if (out instanceof Error) throw out; return { stop_reason: stop, content: [{ type: 'text', text: typeof out === 'string' ? out : JSON.stringify(out) }] } } } } })
const post = (body, client = fake(good), origin = 'https://pinky.test') =>
  handle(new Request('https://w/pinky/clear', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), env, client)

test('returns a clear version', async () => {
  const r = await post({ text: 'call grandma', today })
  assert.equal(r.status, 200)
  assert.equal(r.headers.get('access-control-allow-origin'), 'https://pinky.test')
  assert.equal((await r.json()).due, later)
  assert.match(seen.messages[0].content, /call grandma/)
})
test('other sites, long and empty text are refused', async () => {
  assert.equal((await post({ text: 'x' }, fake(good), 'https://evil.test')).status, 403)
  assert.equal((await post({ text: 'x'.repeat(201) })).status, 400)
  assert.equal((await post({ text: '  ' })).status, 400)
  assert.equal((await post({ text: '🤙'.repeat(200) })).status, 200)
})
test('declines, refusals and bad output', async () => {
  assert.deepEqual(await (await post({ text: 'x' }, fake({ ...good, status: 'declined', kind: 'debt' }))).json(), { status: 'declined', kind: 'debt' })
  assert.equal((await (await post({ text: 'x' }, fake('', 'refusal'))).json()).status, 'declined')
  assert.equal((await post({ text: 'x' }, fake(good, 'max_tokens'))).status, 502)
  assert.equal((await post({ text: 'x' }, fake('not json'))).status, 502)
  assert.equal((await post({ text: 'x' }, fake(new Error('secret promise')))).status, 502)
})
test('dates are checked', () => {
  assert.equal(check({ ...good, due: '2020-01-01' }, today), null)
  assert.equal(check({ ...good, due: '2027-02-31' }, today), null)
  assert.equal(check({ ...good, text: 'x'.repeat(201) }, today), null)
  assert.equal(dayOf('1999-01-01'), today)
})
