// Two people, two browsers, the real contract on a local chain, a stand-in wallet and a stand-in helper.
// Needs Playwright with Chromium:  npm run compile && npm run e2e
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { ethers } from 'ethers'
const { chromium } = createRequire(import.meta.url)('playwright')

const RPC = 'http://127.0.0.1:8545', SITE = 'http://localhost:5199', HELPER = 'https://helper.test'
const abi = JSON.parse(readFileSync('contracts/PinkyPromise.abi.json')), { bytecode } = JSON.parse(readFileSync('contracts/PinkyPromise.bytecode.json'))
const kids = []
const start = (cmd, args, ready, env = {}) => new Promise((ok, no) => {
  const k = spawn(cmd, args, { detached: true, env: { ...process.env, ...env } }); kids.push(k)
  k.stderr.pipe(process.stderr); k.stdout.on('data', (d) => ready.test(d) && ok()); k.on('exit', (c) => no(new Error(cmd + ' exited ' + c)))
})
const stop = () => kids.forEach((k) => { k.removeAllListeners('exit'); try { process.kill(-k.pid) } catch { /* gone */ } })
const shots = process.env.SHOTS
let step = 'start'
try {
  await start('npx', ['hardhat', 'node', '--config', 'scripts/hardhat.config.cjs'], /Started HTTP/)
  const rpc = new ethers.JsonRpcProvider(RPC, undefined, { cacheTimeout: -1 })
  const c = await new ethers.ContractFactory(abi, bytecode, await rpc.getSigner(9)).deploy(); await c.waitForDeployment()
  const out = 'node_modules/.e2e'
  execFileSync('npx', ['vite', 'build', '--outDir', out, '--logLevel', 'error'], { stdio: 'inherit', env: { ...process.env, VITE_NETWORK: 'local', VITE_CONTRACT_ADDRESS: c.target, VITE_HELPER_URL: HELPER } })
  await start('npx', ['vite', 'preview', '--outDir', out, '--port', '5199', '--strictPort'], /Local/)
  const accounts = await rpc.send('eth_accounts', [])
  const browser = await chromium.launch()
  const errors = []
  let helper = null, helperCalls = 0

  async function person(i, { wallet = true, skew = 0 } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } })
    if (skew) await ctx.clock.install({ time: Date.now() + skew })
    await ctx.route(HELPER + '/**', (r) => { helperCalls++; return helper ? r.fulfill({ json: helper, headers: { 'access-control-allow-origin': '*' } }) : r.fulfill({ status: 502, headers: { 'access-control-allow-origin': '*' } }) })
    if (wallet) await ctx.addInitScript(({ me, RPC }) => {
      let chain = '0x1', on = {}, added = false
      window.__reject = false
      const node = (method, params) => fetch(RPC, { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }).then((r) => r.json()).then((j) => { if (j.error) throw j.error; return j.result })
      window.ethereum = {
        on: (e, f) => { on[e] = f },
        async request({ method, params }) {
          if (method === 'eth_requestAccounts') { sessionStorage.ok = 1; return [me] }
          if (method === 'eth_accounts') return sessionStorage.ok ? [me] : []
          if (method === 'eth_chainId') return chain
          if (method === 'wallet_switchEthereumChain') { if (!added) throw { code: 4902 }; chain = params[0].chainId; on.chainChanged?.(chain); return null }
          if (method === 'wallet_addEthereumChain') { added = true; chain = params[0].chainId; on.chainChanged?.(chain); return null }
          if (method === 'eth_sendTransaction' && window.__reject) throw { code: 4001, message: 'User rejected' }
          return node(method, params)
        },
      }
    }, { me: accounts[i], RPC })
    const page = await ctx.newPage()
    page.setDefaultTimeout(9000)
    page.on('pageerror', (e) => errors.push(e.message))
    return page
  }
  let n = 0
  const shot = async (p) => shots && p.screenshot({ path: `${shots}/${String(n++).padStart(2, '0')}.png` })
  const see = (p, t) => p.getByText(t).first().waitFor()
  const press = (p, t) => p.getByRole('button', { name: t, exact: true }).click()

  // ---- private promise, AI asked first
  step = 'private: helper asks first'
  const ana = await person(0)
  await ana.goto(SITE + '/app/new')
  await ana.fill('#say', 'call grandma more'); await press(ana, 'Next')
  await press(ana, 'Make it clearer'); await see(ana, 'May the helper read this one?'); assert.equal(helperCalls, 0)
  step = 'helper down'
  await press(ana, 'Yes, this once'); await see(ana, 'having a moment'); await press(ana, 'Use my own words')
  step = 'helper declines'
  helper = { status: 'declined', kind: 'self_harm' }
  await press(ana, 'Make it clearer'); await press(ana, 'Yes, this once'); await see(ana, 'Find somebody to talk to'); await shot(ana); await press(ana, 'Write something else')
  step = 'helper vague'
  helper = { status: 'vague' }
  await ana.fill('#say', 'be better'); await press(ana, 'Next'); await press(ana, 'Make it clearer'); await press(ana, 'Yes, this once')
  await see(ana, 'What would it look like when it’s done?'); await press(ana, 'Keep my own words')
  step = 'helper clear'
  const day = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10)
  helper = { status: 'clear', text: 'I promise to call grandma on Sunday and send you a photo.', due: day, what: 'Call grandma', how: 'A photo after' }
  await press(ana, 'Make it clearer'); await press(ana, 'Yes, this once'); await see(ana, 'How we’ll know'); await ana.waitForTimeout(shots ? 1200 : 0); await shot(ana)
  await press(ana, 'Use this')
  await ana.getByRole('radio', { name: 'Ticket' }).click()
  step = 'reject, then retry'
  await ana.evaluate(() => { window.__reject = true })
  await press(ana, 'Offer my pinky'); await see(ana, 'You closed the wallet window'); await shot(ana)
  await ana.evaluate(() => { window.__reject = false })
  await press(ana, 'Try again'); await see(ana, 'Your pinky is out')
  const onchain = await c.get(1)
  assert.equal(onchain.text, ''); assert.notEqual(onchain.invite, ethers.ZeroAddress)
  step = 'copy link'
  await ana.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await press(ana, 'Copy link'); await see(ana, 'Copied')
  const url = await ana.evaluate(() => navigator.clipboard.readText())
  assert.match(url, /\/p\/\?id=1#k=.+&s=.+&t=.+/); assert.ok(!url.includes('grandma')); await shot(ana)

  step = 'private link without its text'
  const ben = await person(1)
  await ben.goto(url.split('#')[0]); await see(ben, 'Ask your friend to send the full link'); await shot(ben)
  step = 'broken link'
  await ben.goto('about:blank'); await ben.goto(url.slice(0, -3) + 'AAA'); await see(ben, 'doesn’t match')
  step = 'no wallet: can read, offering to link asks to install'
  const guest = await person(5, { wallet: false })
  await guest.goto(url); await see(guest, 'call grandma on Sunday'); await press(guest, 'Link pinkies'); await see(guest, 'You’ll need MetaMask'); await shot(guest)
  step = 'friend links from the full link'
  await ben.goto('about:blank'); await ben.goto(url); await see(ben, 'call grandma on Sunday')
  assert.equal(await ben.getByPlaceholder('Say something back, if you like').count(), 0)
  await press(ben, 'Link pinkies'); await ben.getByRole('heading', { name: 'In 3 days' }).waitFor(); await ben.waitForTimeout(shots ? 2800 : 0); await shot(ben)
  assert.equal((await c.get(1)).to.toLowerCase(), accounts[1].toLowerCase())
  step = 'words survive without the fragment'
  await ben.goto(SITE + '/p/1'); await see(ben, 'call grandma on Sunday')
  step = 'stranger'
  const eve = await person(3); await eve.goto(SITE + '/p/1'); await see(eve, 'Just between the two of them.')

  // ---- public promise with a reply, named friend
  step = 'public promise to a named wallet'
  await ana.goto(SITE + '/app/new'); await ana.fill('#say', 'no phones at dinner tomorrow'); await ana.getByText('Public', { exact: true }).click(); await press(ana, 'Next')
  await press(ana, 'Keep my own words'); await press(ana, 'I know my friend’s wallet')
  await ana.fill('#to', accounts[0]); await see(ana, 'somebody else'); await ana.fill('#to', accounts[1])
  await press(ana, 'Offer my pinky'); await see(ana, 'Your pinky is out')
  assert.equal((await c.get(2)).text, 'I promise no phones at dinner tomorrow')
  await eve.goto(SITE + '/app'); await press(eve, 'Connect'); await eve.goto(SITE + '/p/2'); await see(eve, 'for another wallet')
  await ben.goto(SITE + '/p/2'); await ben.getByPlaceholder('Say something back, if you like').fill('mine goes in the drawer'); await press(ben, 'Link pinkies'); await see(ben, 'mine goes in the drawer')

  // ---- the day comes
  step = 'move the date'
  await rpc.send('evm_increaseTime', [4 * 86400]); await rpc.send('evm_mine', [])
  const skew = 4 * 864e5
  const save = async (p) => ({ ls: await p.evaluate(() => JSON.stringify(localStorage)) })
  const later = async (i, from) => { const { ls } = await save(from); const p = await person(i, { skew }); await p.goto(SITE + '/privacy'); await p.evaluate((s) => Object.entries(JSON.parse(s)).forEach(([k, v]) => localStorage.setItem(k, v)), ls); await p.evaluate(() => { sessionStorage.ok = 1 }); return p }
  const ana2 = await later(0, ana), ben2 = await later(1, ben)
  await ana2.goto(SITE + '/p/1'); await see(ana2, 'How did it go?'); await press(ana2, 'Moved'); await press(ana2, 'Suggest it'); await see(ana2, 'You said moved')
  await ben2.goto(SITE + '/p/1'); await see(ben2, 'would like'); await shot(ben2); await press(ben2, 'Move it'); await ben2.getByRole('heading', { name: 'In 7 days' }).waitFor()
  assert.equal((await c.get(1)).result, 2n)
  step = 'different answers, then the same'
  await ana2.goto(SITE + '/p/2'); await press(ana2, 'Kept'); await see(ana2, 'You said kept')
  await ben2.goto(SITE + '/p/2'); await see(ben2, 'has answered'); await press(ben2, 'Let go'); await see(ben2, 'You remember it differently')
  await press(ben2, 'Kept'); await see(ben2, 'You kept it'); await ben2.waitForTimeout(shots ? 2600 : 0); await shot(ben2)
  assert.equal(await c.keptTotal(), 1n)
  step = 'picture and shelf'
  const [dl] = await Promise.all([ben2.waitForEvent('download'), press(ben2, 'Save as picture')])
  if (shots) await dl.saveAs(shots + '/card.png')
  await ben2.goto(SITE + '/app'); await see(ben2, 'Coming up'); await ben2.waitForTimeout(shots ? 1500 : 200); assert.equal(await ben2.locator('.app-tile').count(), 2); await shot(ben2)
  step = 'withdraw'
  await ana2.goto(SITE + '/app/new'); await ana2.fill('#say', 'water your plants in 3 days'); await press(ana2, 'Next'); await press(ana2, 'Keep my own words'); await press(ana2, 'Offer my pinky'); await see(ana2, 'Your pinky is out')
  await press(ana2, 'Take it back'); await see(ana2, 'Coming up'); assert.equal((await c.get(3)).from, ethers.ZeroAddress)
  step = 'missing promise and footer'
  await ana2.goto(SITE + '/p/99'); await see(ana2, 'This promise isn’t here')
  await ana.goto(SITE + '/'); await see(ana, /promises linked · 1 promises? kept/)
  assert.match(await ana.getByText('View on explorer').getAttribute('href'), new RegExp('/address/' + c.target))
  assert.equal(await ana.locator('footer a[href*="github"], footer a[href*="x.com"], footer a[href*="twitter"]').count(), 0)
  assert.deepEqual(errors, [])
  console.log('e2e: all good')
  await browser.close(); rpc.destroy()
} catch (e) { console.error(`e2e failed at "${step}":`, e.message); process.exitCode = 1 } finally { stop(); setTimeout(() => process.exit(), 300) }
