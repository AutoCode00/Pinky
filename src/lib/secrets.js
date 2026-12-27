// What never goes on-chain: private words, their salt, the invite key, your photo.
// Kept in this browser, keyed by what the contract knows (text hash, invite address).
import { ethers } from 'ethers'

const mem = new Map()
const NS = 'pinky:'
export const read = (k) => {
  try { const v = localStorage.getItem(NS + k); if (v != null) return JSON.parse(v) } catch { /* storage blocked */ }
  return mem.get(k) ?? null
}
export const write = (k, v) => {
  mem.set(k, v)
  try { localStorage.setItem(NS + k, JSON.stringify(v)); return true } catch { return false }
}

const b64 = (hex) => ethers.encodeBase64(hex).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64 = (s) => ethers.hexlify(ethers.decodeBase64(s.replace(/-/g, '+').replace(/_/g, '/')))

export const hashOf = (text, salt) => ethers.keccak256(ethers.concat([ethers.toUtf8Bytes(text), salt]))

/** Makes and saves everything an offer needs, before the transaction, so a closed tab loses nothing. */
export function prepare({ text, isPrivate, open }) {
  const out = { textHash: ethers.ZeroHash, invite: null }
  if (isPrivate) {
    const salt = ethers.hexlify(ethers.randomBytes(32))
    out.textHash = hashOf(text, salt)
    write('t:' + out.textHash, { text, salt })
  }
  if (open) {
    const key = ethers.hexlify(ethers.randomBytes(32))
    out.invite = ethers.computeAddress(key)
    write('k:' + out.invite.toLowerCase(), key)
  }
  return out
}

export const wordsFor = (p) => p.text || read('t:' + p.textHash)?.text || ''
export const inviteKeyFor = (p) => (p.invite ? read('k:' + p.invite.toLowerCase()) : null)
export const photoFor = (p) => read('p:' + p.textHash)
export const savePhoto = (p, data) => write('p:' + p.textHash, data)

/** The part after "#": browsers never send it to a server. */
export function fragmentFor(p) {
  const q = []
  const key = inviteKeyFor(p)
  if (key) q.push('k=' + b64(key))
  const t = p.text ? null : read('t:' + p.textHash)
  if (t) q.push('s=' + b64(t.salt), 't=' + b64(ethers.toUtf8Bytes(t.text)))
  return q.length ? '#' + q.join('&') : ''
}

/** Saves what a link brought along, only if it really belongs to this promise. */
export function absorb(p, fragment) {
  const q = Object.fromEntries(new URLSearchParams(fragment.replace(/^#/, '')))
  let mismatch = false
  try {
    if (q.k && p.invite) {
      const key = unb64(q.k)
      if (ethers.computeAddress(key).toLowerCase() === p.invite.toLowerCase()) write('k:' + p.invite.toLowerCase(), key)
      else mismatch = true
    }
    if (q.t && q.s && !p.text) {
      const text = ethers.toUtf8String(unb64(q.t)), salt = unb64(q.s)
      if (hashOf(text, salt) === p.textHash) write('t:' + p.textHash, { text, salt })
      else mismatch = true
    }
  } catch { mismatch = true }
  return { mismatch }
}

export async function signInvite(key, { chainId, contract, id, friend }) {
  const inner = ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(
    ['uint256', 'address', 'uint256', 'address'], [chainId, contract, id, friend]))
  return new ethers.Wallet(key).signMessage(ethers.getBytes(inner))
}
