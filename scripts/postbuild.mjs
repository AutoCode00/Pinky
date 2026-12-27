// GitHub Pages has no rewrites: give every route a real file, and send the rest through 404.html.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
// Link previews need an absolute image address, e.g. SITE_URL=https://pinky.example
const site = (process.env.SITE_URL ?? '').replace(/\/$/, '')
writeFileSync('dist/index.html', readFileSync('dist/index.html', 'utf8').replaceAll('__SITE__', site))
for (const d of ['app', 'app/new', 'p', 'privacy']) { mkdirSync(`dist/${d}`, { recursive: true }); copyFileSync('dist/index.html', `dist/${d}/index.html`) }
copyFileSync('dist/index.html', 'dist/404.html')
