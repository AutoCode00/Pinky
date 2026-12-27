import { useSyncExternalStore } from 'preact/compat'
import { useEffect, useState } from 'preact/hooks'

export const BASE = import.meta.env?.BASE_URL ?? '/'
/** Preview builds live inside a frame that owns its own address, so routes stay in memory there. */
export const PREVIEW = import.meta.env?.VITE_PREVIEW === '1'
export const asset = (p) => BASE + p

const parse = (loc, base = BASE) => ({
  path: '/' + loc.pathname.slice(base.length).replace(/^\/|\/$|index\.html$/g, '').replace(/\/$/, ''),
  hash: loc.hash,
  query: new URLSearchParams(loc.search),
})
const hasWindow = typeof window !== 'undefined'
let current = !hasWindow || PREVIEW ? { path: '/', hash: '', query: new URLSearchParams() } : parse(window.location)
const subs = new Set()
const set = (next) => { current = next; subs.forEach((f) => f()) }
if (hasWindow && !PREVIEW) window.addEventListener('popstate', () => set(parse(window.location)))

export function go(to, { replace = false, keepScroll = false } = {}) {
  if (PREVIEW) set(parse(new URL(to, 'https://preview.test'), '/'))
  else {
    const url = BASE + to.replace(/^\//, '')
    window.history[replace ? 'replaceState' : 'pushState'](null, '', url)
    set(parse(window.location))
  }
  if (!keepScroll) window.scrollTo({ top: 0, behavior: 'instant' })
}
export const href = (to) => (PREVIEW ? undefined : BASE + to.replace(/^\//, ''))
export const useRoute = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), () => current)

/** /p/12, or /p/?id=12 which GitHub Pages can serve with a real 200 and a link preview. */
export function promiseId(route) {
  const m = route.path.match(/^\/p\/(\d+)$/)
  const id = m ? m[1] : route.path === '/p' ? route.query.get('id') : null
  return /^\d{1,12}$/.test(id ?? '') ? Number(id) : null
}
export const shareUrl = (id, fragment) => `${window.location.origin}${BASE}p/?id=${id}${fragment}`

export function Link({ to, children, ...rest }) {
  const click = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
    e.preventDefault()
    go(to)
  }
  return <a href={href(to)} onClick={click} {...(PREVIEW && { role: 'link', tabIndex: 0, onKeyDown: (e) => e.key === 'Enter' && go(to) })} {...rest}>{children}</a>
}

export function useMedia(q) {
  const [on, setOn] = useState(() => hasWindow && window.matchMedia(q).matches)
  useEffect(() => { const m = window.matchMedia(q); const f = () => setOn(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [q])
  return on
}
