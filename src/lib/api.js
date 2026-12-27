import { useSyncExternalStore } from 'preact/compat'
import { CONTRACT_ADDRESS } from '../config.js'
import { createLive, iface } from './live.js'
import { createPractice, MIA, SAM, YOU } from './practice.js'
import { read, write } from './secrets.js'
import { clock } from './dates.js'

let session = false
try {
  if (new URLSearchParams(location.search).has('practice')) sessionStorage.setItem('pinky:practice', '1')
  session = sessionStorage.getItem('pinky:practice') === '1'
} catch { /* storage blocked */ }

let state = { account: null, chainOk: true, skew: 0, names: read('names') ?? {} }
const subs = new Set()
const emit = (patch) => { state = { ...state, ...patch }; clock.skew = state.skew; subs.forEach((f) => f()) }

export const practice = !CONTRACT_ADDRESS || session
export const api = practice ? createPractice(emit) : createLive(emit)
export { iface, YOU, SAM }
export const useApp = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => state)
export const same = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase()

export const short = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '')
const CAST = { [YOU]: 'Alex', [SAM]: 'Sam', [MIA]: 'Mia' }
export function nameOf(addr, account = state.account) {
  if (!addr || /^0x0+$/.test(addr)) return 'a friend'
  if (same(addr, account)) return 'You'
  return state.names[addr.toLowerCase()] || (practice && CAST[addr]) || short(addr)
}
export function rename(addr, name) {
  const names = { ...state.names }
  if (name.trim()) names[addr.toLowerCase()] = name.trim().slice(0, 24)
  else delete names[addr.toLowerCase()]
  write('names', names)
  emit({ names })
}
api.restore().catch(() => {})
