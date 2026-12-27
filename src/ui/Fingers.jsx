import { useId } from 'preact/hooks'

// Pim (peach) and Pom (blue): soft clay pinkies built from layered strokes.
const CLAY = {
  pim: { deep: '#E9793F', base: '#FFB48A', light: '#FFD9C0', nail: '#FFE9DC', cheek: '#F2703D', ink: '#4A2415' },
  pom: { deep: '#4E7FE0', base: '#8FB4FF', light: '#CADBFF', nail: '#E6EEFF', cheek: '#F39AC1', ink: '#16264D' },
}
// Each finger runs in, bends once and comes back, so the two hooks stack like a real clasp.
// Pom is Pim turned half a circle around (200, 177.5).
// Each finger runs in, bends once and comes back, so the two hooks stack like a real clasp.
// Pom is Pim turned half a circle around (200, 177.5).
const HOOK = {
  pim: 'M -1000 470 C -640 372 -190 110 96 110 L 222 110 A 45 45 0 0 1 222 200 L 112 200',
  pom: 'M 1400 -115 C 1040 -17 590 245 304 245 L 178 245 A 45 45 0 0 1 178 155 L 288 155',
}
const FACE = { pim: [72, 113, -8], pom: [328, 244, -8] }
const NAIL = { pim: [103, 197, -90], pom: [297, 152, 90] }
const AREA = { x: -1040, y: -160, width: 2480, height: 680 }

export function Clay({ who, d, w = 45, face, nail, mood = 'smile' }) {
  const c = CLAY[who], u = useId().replace(/\W/g, '') + who
  return (
    <g>
      <defs>
        <mask id={`m${u}`} maskUnits="userSpaceOnUse" {...AREA}>
          <path d={d} fill="none" stroke="#fff" stroke-width={w} stroke-linecap="round" stroke-linejoin="round" />
        </mask>
        <filter id={`b${u}`} filterUnits="userSpaceOnUse" {...AREA}><feGaussianBlur stdDeviation="6" /></filter>
      </defs>
      <g mask={`url(#m${u})`}>
        <rect {...AREA} fill={c.deep} />
        <path d={d} fill="none" stroke={c.base} stroke-width={w * 0.94} stroke-linecap="round" transform="translate(-2 -9)" filter={`url(#b${u})`} />
        <path d={d} fill="none" stroke={c.light} stroke-width={w * 0.34} stroke-linecap="round" transform="translate(-4 -17)" filter={`url(#b${u})`} opacity=".95" />
      </g>
      {nail && (
        <g transform={`translate(${nail[0]} ${nail[1]}) rotate(${nail[2]})`}>
          <rect x="-11" y="-13" width="22" height="24" rx="10" fill={c.nail} opacity=".85" />
          <path d="M -6 -8 Q 0 -11 6 -8" stroke="#fff" stroke-width="2.5" stroke-linecap="round" fill="none" />
        </g>
      )}
      {face && <Face c={c} at={face} mood={mood} />}
    </g>
  )
}

function Face({ c, at: [x, y, r], mood }) {
  const closed = mood === 'happy'
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`} class="face">
      <ellipse cx="-19" cy="7" rx="6" ry="4" fill={c.cheek} opacity=".45" />
      <ellipse cx="19" cy="7" rx="6" ry="4" fill={c.cheek} opacity=".45" />
      <g class="eyes" stroke={c.ink} fill="none" stroke-width="3.2" stroke-linecap="round">
        {closed
          ? <><path d="M -14 -2 q 4 -5 8 0" /><path d="M 6 -2 q 4 -5 8 0" /></>
          : <><ellipse cx="-10" cy="-2" rx="2.6" ry="3.6" fill={c.ink} stroke="none" /><ellipse cx="10" cy="-2" rx="2.6" ry="3.6" fill={c.ink} stroke="none" /></>}
        {mood === 'calm' ? <path d="M -4 8 h 8" /> : mood === 'oh' ? <circle cx="0" cy="8" r="2.4" fill={c.ink} stroke="none" /> : <path d="M -5 6 q 5 6 10 0" />}
      </g>
    </g>
  )
}

/** pose: linked | apart | alone | lean. `free` lets the arms run past the edges. */
export function Fingers({ pose = 'linked', free = false, class: cls = '', label }) {
  const u = useId().replace(/\W/g, '')
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }
  if (pose === 'lean') {
    return (
      <svg class={`fingers fade-b ${cls}`} viewBox="60 30 280 200" {...a11y}>
        <g class="pim"><Clay who="pim" w={78} d="M 128 330 C 130 230 142 150 162 88" face={[152, 112, 12]} mood="happy" /></g>
        <g class="pom"><Clay who="pom" w={78} d="M 272 330 C 270 230 258 150 238 88" face={[248, 112, -12]} mood="happy" /></g>
      </svg>
    )
  }
  if (pose === 'alone') {
    return (
      <svg class={`fingers fade-l ${cls}`} viewBox="-40 72 340 160" {...a11y}>
        <g class="pim"><Clay who="pim" d={HOOK.pim} face={FACE.pim} nail={NAIL.pim} mood="oh" /></g>
      </svg>
    )
  }
  // Three stacked layers, so each finger moves on its own compositor layer.
  const mood = pose === 'apart' ? 'smile' : 'happy'
  const box = '10 72 380 212'
  return (
    <div class={`fingers clasp ${free ? '' : 'fade-lr'} ${pose === 'apart' ? 'gap' : ''} ${cls}`} {...a11y}>
      <svg class="pom" viewBox={box}><Clay who="pom" d={HOOK.pom} face={FACE.pom} nail={NAIL.pom} mood={mood} /></svg>
      <svg class="pim" viewBox={box}><Clay who="pim" d={HOOK.pim} face={FACE.pim} nail={NAIL.pim} mood={mood} /></svg>
      <svg class="pom" viewBox={box}>
        <defs><clipPath id={`over${u}`}><rect x="212" y="120" width="130" height="70" /></clipPath></defs>
        <g clip-path={`url(#over${u})`}><Clay who="pom" d={HOOK.pom} nail={NAIL.pom} /></g>
      </svg>
    </div>
  )
}

/** Two linked loops. */
export function Logo({ word = true }) {
  const u = useId().replace(/\W/g, '')
  return (
    <span class="logo">
      <svg viewBox="0 0 46 28" width="38" height="23" aria-hidden="true" fill="none" stroke-width="5">
        <defs><clipPath id={`l${u}`}><rect x="20" y="0" width="12" height="14" /></clipPath></defs>
        <rect x="3" y="3.5" width="25" height="21" rx="10.5" stroke="#FF9D69" />
        <rect x="18" y="3.5" width="25" height="21" rx="10.5" stroke="#7BA4FB" />
        <rect x="3" y="3.5" width="25" height="21" rx="10.5" stroke="#FF9D69" clip-path={`url(#l${u})`} />
      </svg>
      {word && <b>pinky</b>}
    </span>
  )
}
