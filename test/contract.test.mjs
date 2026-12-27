import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { ethers } from 'ethers'

const abi = JSON.parse(readFileSync('contracts/PinkyPromise.abi.json'))
const { bytecode } = JSON.parse(readFileSync('contracts/PinkyPromise.bytecode.json'))
const PORT = 8599
const DAY = 86400
const [None, Kept, Moved, LetGo] = [0n, 1n, 2n, 3n]
let node, rpc, ana, ben, eve, c

before(async () => {
  node = spawn('npx', ['hardhat', 'node', '--config', 'scripts/hardhat.config.cjs', '--port', PORT], { detached: true, stdio: ['ignore', 'pipe', 'inherit'] })
  await new Promise((ok) => node.stdout.on('data', (d) => /Started HTTP/.test(d) && ok()))
  rpc = new ethers.JsonRpcProvider(`http://127.0.0.1:${PORT}`, undefined, { cacheTimeout: -1 })
  ;[ana, ben, eve] = await Promise.all([0, 1, 2].map(async (i) => rpc.getSigner(i)))
  c = await new ethers.ContractFactory(abi, bytecode, ana).deploy()
  await c.waitForDeployment()
})
after(() => { rpc?.destroy(); if (node) process.kill(-node.pid) })

const as = (s) => c.connect(s)
const now = async () => (await rpc.getBlock('latest')).timestamp
const skip = async (s) => { await rpc.send('evm_increaseTime', [s]); await rpc.send('evm_mine', []) }
const send = async (p) => (await p).wait()
const idOf = (r) => r.logs.map((l) => c.interface.parseLog(l)).find((l) => l.name === 'Offered').args.id
const fails = async (p, name) => assert.rejects(async () => send(p), (e) => {
  const data = e.data ?? e.info?.error?.data?.data ?? e.info?.error?.data
  const got = e.revert?.name ?? (data && c.interface.parseError(data)?.name)
  assert.equal(got, name); return true
})
async function linked({ text = 'call grandma on Sunday', hash = ethers.ZeroHash, days = 3 } = {}) {
  const due = (await now()) + days * DAY
  const id = idOf(await send(as(ana).offer(await ben.getAddress(), text, hash, 1, due)))
  await send(as(ben).link(id, text ? 'about time' : ''))
  return { id, due }
}

test('public promise, kept by both', async () => {
  const { id, due } = await linked()
  let p = await c.get(id)
  assert.equal(p.text, 'call grandma on Sunday')
  assert.equal(p.textHash, ethers.id('call grandma on Sunday'))
  assert.equal(p.replyLine, 'about time')
  assert.equal(p.due, BigInt(due))
  await fails(as(ana).answer(id, Kept), 'TooEarly')
  await skip(3 * DAY)
  await send(as(ana).answer(id, Kept))
  assert.equal((await c.get(id)).result, None)
  const kept = await c.keptTotal()
  await send(as(ben).answer(id, Kept))
  p = await c.get(id)
  assert.equal(p.result, Kept)
  assert.equal(await c.keptTotal(), kept + 1n)
  await fails(as(ben).answer(id, LetGo), 'AlreadyFinished')
  await fails(as(ben).move(id, (await now()) + DAY), 'AlreadyFinished')
})

test('different answers stay open until they match', async () => {
  const { id } = await linked()
  await skip(3 * DAY)
  await send(as(ana).answer(id, Kept))
  await send(as(ben).answer(id, LetGo))
  assert.equal((await c.get(id)).result, None)
  await send(as(ana).answer(id, LetGo))
  assert.equal((await c.get(id)).result, LetGo)
})

test('private promise keeps only a hash and refuses a public reply', async () => {
  const hash = ethers.keccak256(ethers.concat([ethers.toUtf8Bytes('secret'), ethers.randomBytes(32)]))
  const due = (await now()) + DAY
  const id = idOf(await send(as(ana).offer(await ben.getAddress(), '', hash, 0, due)))
  await fails(as(ben).link(id, 'hello'), 'ReplyWouldBePublic')
  await send(as(ben).link(id, ''))
  const p = await c.get(id)
  assert.equal(p.text, ''); assert.equal(p.textHash, hash)
  await fails(as(ana).offer(ethers.ZeroAddress, '', ethers.ZeroHash, 0, due), 'NothingWritten')
})

test('moving needs the same date from both, then the promise goes on', async () => {
  const { id } = await linked()
  await skip(3 * DAY)
  await fails(as(ana).answer(id, Moved), 'PickADate')
  const d1 = (await now()) + 5 * DAY, d2 = d1 + DAY
  await send(as(ana).move(id, d1))
  await send(as(ana).move(id, d1)) // proposing twice is not agreeing
  assert.equal((await c.get(id)).result, None)
  await send(as(ben).move(id, d2)) // counter-proposal
  let p = await c.get(id)
  assert.equal(p.a, None); assert.equal(p.b, Moved); assert.equal(p.proposedDue, BigInt(d2))
  await send(as(ana).move(id, d2))
  p = await c.get(id)
  assert.equal(p.due, BigInt(d2)); assert.equal(p.result, Moved); assert.equal(p.a, None); assert.equal(p.b, None)
  await fails(as(ana).answer(id, Kept), 'TooEarly')
  await skip(7 * DAY)
  await send(as(ana).answer(id, Kept)); await send(as(ben).answer(id, Kept))
  assert.equal((await c.get(id)).result, Kept)
})

test('answering takes back your own proposal, not theirs', async () => {
  const { id } = await linked()
  await skip(3 * DAY)
  const d = (await now()) + 5 * DAY
  await send(as(ana).move(id, d))
  await send(as(ben).answer(id, Kept))
  assert.equal((await c.get(id)).proposedDue, BigInt(d))
  await send(as(ana).answer(id, Kept))
  const p = await c.get(id)
  assert.equal(p.result, Kept); assert.equal(p.proposedDue, 0n)
})

test('who may do what', async () => {
  const due = (await now()) + DAY
  await fails(as(ana).offer(await ana.getAddress(), 'x', ethers.ZeroHash, 0, due), 'NeedsSomebodyElse')
  await fails(as(ana).offer(ethers.ZeroAddress, 'x', ethers.ZeroHash, 0, due - 2 * DAY), 'DateHasPassed')
  await fails(as(ana).offer(ethers.ZeroAddress, 'x', ethers.ZeroHash, 0, due + 40000 * DAY), 'DateTooFar')
  await fails(as(ana).offer(ethers.ZeroAddress, 'x'.repeat(801), ethers.ZeroHash, 0, due), 'TooLong')
  const id = idOf(await send(as(ana).offer(await ben.getAddress(), 'x', ethers.ZeroHash, 0, due)))
  await fails(as(ana).link(id, ''), 'NeedsSomebodyElse')
  await fails(as(eve).link(id, ''), 'NotYours')
  await fails(as(ben).withdraw(id), 'NotYours')
  await fails(as(ana).move(id, due + DAY), 'NotLinkedYet')
  await send(as(ben).link(id, ''))
  await fails(as(ana).withdraw(id), 'AlreadyLinked')
  await fails(as(eve).move(id, due + DAY), 'NotYours')
  await fails(as(eve).link(9999, ''), 'NotFound')
})

test('withdraw clears the offer; late links are refused', async () => {
  const due = (await now()) + DAY
  const id = idOf(await send(as(ana).offer(ethers.ZeroAddress, 'x', ethers.ZeroHash, 0, due)))
  await send(as(ana).withdraw(id))
  assert.equal((await c.get(id)).from, ethers.ZeroAddress)
  await fails(as(ben).link(id, ''), 'NotFound')
  const id2 = idOf(await send(as(ana).offer(ethers.ZeroAddress, 'x', ethers.ZeroHash, 0, due)))
  await skip(2 * DAY)
  await fails(as(ben).link(id2, ''), 'DateHasPassed')
})

test('open offer: only the link holder can accept, and a copied signature is useless', async () => {
  const key = ethers.Wallet.createRandom()
  const due = (await now()) + DAY
  const id = idOf(await send(as(ana).offerWithInvite('x', ethers.ZeroHash, 0, due, key.address)))
  const { chainId } = await rpc.getNetwork()
  const sign = (who) => key.signMessage(ethers.getBytes(ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
    ['uint256', 'address', 'uint256', 'address'], [chainId, c.target, id, who]))))
  await fails(as(eve).link(id, ''), 'InviteNeeded')
  const forBen = await sign(await ben.getAddress())
  await fails(as(eve).linkWithInvite(id, '', forBen), 'InviteNeeded')
  await fails(as(eve).linkWithInvite(id, '', '0x'), 'InviteNeeded')
  await send(as(ben).linkWithInvite(id, 'mine', forBen))
  assert.equal((await c.get(id)).to, await ben.getAddress())
  assert.ok((await c.promisesOf(await ben.getAddress())).includes(id))
})
