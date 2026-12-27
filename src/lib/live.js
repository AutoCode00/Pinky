import { ethers } from 'ethers'
import abi from '../../contracts/PinkyPromise.abi.json'
import { CHAIN, CONTRACT_ADDRESS } from '../config.js'
import { inviteKeyFor, prepare, read, signInvite, write } from './secrets.js'
import { friendly } from './errors.js'

export const iface = new ethers.Interface(abi)
const hexId = '0x' + CHAIN.id.toString(16)

// Wallets announce themselves (EIP-6963); MetaMask first, then whatever is there.
const found = []
if (typeof window !== 'undefined') {
  window.addEventListener('eip6963:announceProvider', (e) => found.push(e.detail))
  window.dispatchEvent(new Event('eip6963:requestProvider'))
}
const injected = () => (found.find((d) => d.info?.rdns === 'io.metamask') ?? found[0])?.provider ?? window.ethereum

function plain(id, p) {
  return {
    id: Number(id), from: p.from, to: p.to, text: p.text, textHash: p.textHash, replyLine: p.replyLine,
    tile: Number(p.tile), due: Number(p.due), linkedAt: Number(p.linkedAt),
    a: Number(p.a), b: Number(p.b), result: Number(p.result),
    invite: p.invite === ethers.ZeroAddress ? null : p.invite,
    proposedDue: Number(p.proposedDue), proposedBy: p.proposedBy,
    moved: Number(p.result) === 2,
  }
}

export function createLive(emit) {
  const reader = new ethers.JsonRpcProvider(CHAIN.rpc, CHAIN.id, { staticNetwork: true, cacheTimeout: -1 }) // never show an answer from before a transaction
  const contract = new ethers.Contract(CONTRACT_ADDRESS, abi, reader)
  let account = null, chainOk = false, eth = null
  const push = () => emit({ account, chainOk })

  async function sync(ask) {
    eth = injected()
    if (!eth) { if (ask) throw friendly('You’ll need MetaMask to link pinkies.', { install: true }); return }
    const accounts = await eth.request({ method: ask ? 'eth_requestAccounts' : 'eth_accounts' })
    account = accounts[0] ? ethers.getAddress(accounts[0]) : null
    chainOk = Number(await eth.request({ method: 'eth_chainId' })) === CHAIN.id
    if (!eth.pinkyBound) {
      eth.pinkyBound = true
      eth.on?.('accountsChanged', (a) => { account = a[0] ? ethers.getAddress(a[0]) : null; push() })
      eth.on?.('chainChanged', (c) => { chainOk = Number(c) === CHAIN.id; push() })
    }
    push()
  }

  async function switchChain() {
    try {
      await eth.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hexId }] })
    } catch (e) {
      if ((e.code ?? e.data?.originalError?.code) !== 4902 && e.data?.originalError?.code !== 4902) throw e
      await eth.request({
        method: 'wallet_addEthereumChain',
        params: [{ chainId: hexId, chainName: CHAIN.name, rpcUrls: [CHAIN.rpc], blockExplorerUrls: [CHAIN.scan], nativeCurrency: { name: 'BOT', symbol: 'BOT', decimals: 18 } }],
      })
    }
    chainOk = Number(await eth.request({ method: 'eth_chainId' })) === CHAIN.id
    push()
    if (!chainOk) throw friendly(`Switch to ${CHAIN.name} to go on.`)
  }

  async function connect() {
    await sync(true)
    write('wallet', true)
    if (!chainOk) await switchChain()
    return account
  }

  /** Dry-runs first so a doomed transaction never reaches the wallet. */
  async function send(step, method, args) {
    if (!account || !chainOk) await connect()
    step('sign')
    const signer = await new ethers.BrowserProvider(eth, CHAIN.id).getSigner(account)
    await contract[method].staticCall(...args, { from: account })
    const tx = await contract.connect(signer)[method](...args)
    step('pending', tx.hash)
    // Our own node confirms it, whichever node the wallet uses.
    let receipt = null
    for (const end = Date.now() + 120_000; !receipt && Date.now() < end;) {
      receipt = await reader.getTransactionReceipt(tx.hash).catch(() => null)
      if (!receipt) await new Promise((r) => setTimeout(r, 900))
    }
    if (!receipt) throw friendly('This is taking longer than usual. Check your wallet before you try again.')
    if (receipt.status !== 1) throw friendly('The chain turned that one down. Nothing changed.')
    return receipt
  }

  const get = async (id) => {
    const p = plain(id, await contract.get(id))
    return p.from === ethers.ZeroAddress ? null : p
  }

  return {
    mode: 'live',
    iface,
    connect,
    switchChain,
    restore: () => (read('wallet') ? sync(false) : Promise.resolve()),
    forget: () => { write('wallet', false); account = null; push() },
    get,
    list: async (who) => (await Promise.all((await contract.promisesOf(who)).map(get))).filter(Boolean).reverse(),
    stats: async () => { const [linked, kept] = await Promise.all([contract.linkedTotal(), contract.keptTotal()]); return { linked: Number(linked), kept: Number(kept) } },
    async offer({ to, text, isPrivate, tile, due }, step) {
      if (!account || !chainOk) await connect()
      const s = prepare({ text, isPrivate, open: !to })
      const words = isPrivate ? '' : text
      const receipt = to
        ? await send(step, 'offer', [to, words, s.textHash, tile, due])
        : await send(step, 'offerWithInvite', [words, s.textHash, tile, due, s.invite])
      const log = receipt.logs.map((l) => { try { return iface.parseLog(l) } catch { return null } }).find((l) => l?.name === 'Offered')
      return Number(log.args.id)
    },
    async link(p, reply, step) {
      if (!account || !chainOk) await connect()
      if (!p.invite) return send(step, 'link', [p.id, reply])
      const key = inviteKeyFor(p)
      if (!key) throw friendly('Ask your friend to send the full link.')
      const sig = await signInvite(key, { chainId: CHAIN.id, contract: CONTRACT_ADDRESS, id: p.id, friend: account })
      return send(step, 'linkWithInvite', [p.id, reply, sig])
    },
    withdraw: (p, step) => send(step, 'withdraw', [p.id]),
    answer: (p, o, step) => send(step, 'answer', [p.id, o]),
    move: (p, due, step) => send(step, 'move', [p.id, due]),
  }
}
