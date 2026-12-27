import { render } from 'preact'
import { isoFromDue } from './dates.js'
import { photoFor } from './secrets.js'
import { Tile } from '../ui/Tile.jsx'
import { Logo } from '../ui/Fingers.jsx'

function save(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

export async function addToCalendar(p, words) {
  const { createEvent } = await import('ics')
  const [y, m, d] = isoFromDue(p.due).split('-').map(Number)
  const { value } = createEvent({
    title: words ? `Pinky: ${words}` : 'A pinky promise',
    start: [y, m, d], duration: { days: 1 },
    alarms: [{ action: 'display', description: 'Your pinky promise is today', trigger: { hours: 9, minutes: 0, before: false } }],
  })
  if (value) save(new Blob([value], { type: 'text/calendar' }), `pinky-${p.id}.ics`)
}

export async function sharePicture(p, words) {
  const { toBlob } = await import('html-to-image')
  const state = p.result === 1 ? 'kept' : p.result === 3 ? 'letgo' : p.moved ? 'moved' : undefined
  const host = Object.assign(document.createElement('div'), { className: 'card-host' })
  document.body.append(host)
  render(<div class="card"><Tile look={p.tile} text={words} due={p.due} state={state} photo={photoFor(p)} /><p class="serif">{state === 'kept' ? 'We kept it.' : 'Pinkies linked.'}</p><Logo /></div>, host)
  try {
    await Promise.all([...host.querySelectorAll('img')].map((i) => i.decode().catch(() => {})))
    const blob = await toBlob(host.firstElementChild, { width: 1080, height: 1350, pixelRatio: 1 })
    if (!blob) return
    const file = new File([blob], `pinky-${p.id}.png`, { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) await navigator.share({ files: [file] }).catch(() => {})
    else save(blob, file.name)
  } finally {
    render(null, host)
    host.remove()
  }
}
