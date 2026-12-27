import '@fontsource-variable/newsreader/opsz.css'
import '@fontsource-variable/newsreader/standard-italic.css'
import '@fontsource-variable/instrument-sans'
import './tokens.css'
import './site.css'
import './app.css'
import { render } from 'preact'
import { lazy, Suspense } from 'preact/compat'
import { useEffect } from 'preact/hooks'
import { useRoute } from './lib/router.jsx'
import { Home } from './pages/Home.jsx'
import { Privacy } from './pages/Privacy.jsx'

const App = lazy(() => import('./pages/App.jsx'))

function Root() {
  const route = useRoute()
  const inApp = /^\/(app|p)(\/|$)/.test(route.path)
  useEffect(() => { document.title = inApp ? 'Pinky' : 'Pinky · Promises worth linking pinkies for' }, [inApp])
  if (inApp) return <Suspense fallback={<div class="loading" role="status">One moment…</div>}><App /></Suspense>
  if (route.path === '/privacy') return <Privacy />
  return <Home />
}
render(<Root />, document.getElementById('root'))
