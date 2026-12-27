// A promise is about a calendar day, and both people must see the same day wherever they are.
// We store the author's local midnight (UTC+12 at most) and read the day back 12 hours later in UTC.
const DAY = 864e5
const HALF = DAY / 2
const pad = (n) => String(n).padStart(2, '0')

/** Practice mode can jump ahead; real mode never touches this (seconds). */
export const clock = { skew: 0 }
export const nowMs = () => Date.now() + clock.skew * 1000
export const todayISO = (d = new Date(nowMs())) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10)
export const isISO = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && addDays(s, 0) === s

export function dueFromISO(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  const offset = -new Date(y, m - 1, d).getTimezoneOffset() * 60e3
  return Math.floor((Date.parse(iso) - Math.min(offset, HALF)) / 1000)
}
export const isoFromDue = (due) => new Date(Number(due) * 1000 + HALF).toISOString().slice(0, 10)
export const daysLeft = (due, today = todayISO()) => Math.round((Date.parse(isoFromDue(due)) - Date.parse(today)) / DAY)
export const isDue = (due, now = nowMs()) => now >= Number(due) * 1000

const fmt = (iso, o) => new Intl.DateTimeFormat('en', { ...o, timeZone: 'UTC' }).format(Date.parse(iso))
export function niceDate(iso, today = todayISO()) {
  const same = iso.slice(0, 4) === today.slice(0, 4)
  return fmt(iso, { weekday: 'short', day: 'numeric', month: 'short', ...(!same && { year: 'numeric' }) })
}
export const shortDate = (iso) => fmt(iso, { day: 'numeric', month: 'short' })
export function countdown(due) {
  const n = daysLeft(due)
  return n > 1 ? `in ${n} days` : n === 1 ? 'tomorrow' : n === 0 ? 'today' : n === -1 ? 'yesterday' : `${-n} days ago`
}

/** Reads the everyday date words people use. Returns an ISO day after today, or ''. */
export function guessDate(text, today = todayISO()) {
  const t = text.toLowerCase()
  const dow = new Date(today).getUTCDay()
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
  const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
  if (/\btomorrow\b/.test(t)) return addDays(today, 1)
  const inN = t.match(/\bin (\d{1,3}) (day|week|month)s?\b/)
  if (inN) return addDays(today, Math.max(1, inN[1] * { day: 1, week: 7, month: 30 }[inN[2]]))
  const md = t.match(new RegExp(`\\b(${months.join('|')}) (\\d{1,2})\\b`)) ?? t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of )?(${months.join('|')})\\b`))
  if (md) {
    const [m, d] = months.includes(md[1]) ? [md[1], md[2]] : [md[2], md[1]]
    for (const y of [0, 1]) {
      const iso = `${+today.slice(0, 4) + y}-${pad(months.indexOf(m) + 1)}-${pad(d)}`
      if (isISO(iso) && iso > today) return iso
    }
  }
  const wd = days.findIndex((d) => new RegExp(`\\b${d}s?\\b`).test(t))
  if (wd >= 0) return addDays(today, (wd - dow + 7) % 7 || 7)
  if (/\bweekend\b/.test(t)) return addDays(today, (6 - dow + 7) % 7 || 7)
  if (/\bnext week\b/.test(t)) return addDays(today, 7)
  const by = t.match(new RegExp(`\\b(?:by|in|before|until) (${months.join('|')})\\b`))
  if (by) {
    for (const y of [0, 1]) {
      const iso = `${+today.slice(0, 4) + y}-${pad(months.indexOf(by[1]) + 1)}-01`
      if (iso > today) return iso
    }
  }
  return ''
}
