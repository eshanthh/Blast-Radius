import { StrictMode, Suspense, lazy, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import './styles.css'
import './site.css'
import { AuthProvider, useAuth } from './auth'
import SnorlaxChat from './chat/SnorlaxChat'
import Home from './site/Home'
import AuthPage from './site/AuthPage'
import Dashboard from './site/Dashboard'
import { BenchmarkSessionProvider } from './workspace/BenchmarkSession'
import { benchmarkSections, resolveWorkspaceRoute } from './workspace/navigation'
const Docs = lazy(() => import('./site/Docs'))
const BenchmarkApp = lazy(() => import('./BenchmarkApp'))
const benchmarkRoutes: string[] = benchmarkSections.map(([id]) => id)
function readRoute() {
  const raw = location.hash.slice(1) || 'home'
  const route = resolveWorkspaceRoute(raw)
  if (route !== raw) history.replaceState(null, '', `#${route}`)
  return route
}
function Routes() {
  const [page, setPage] = useState(readRoute)
  const { user, loading, error, refresh } = useAuth()
  useEffect(() => {
    const change = () => { const next = readRoute(); if (next === 'how-it-works') { document.getElementById(next)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); return } setPage(next); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', change); return () => window.removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    if (page === 'dashboard' && !loading && !user && !error) location.hash = 'login'
    if (!benchmarkRoutes.includes(page)) document.title = `${page.startsWith('docs') ? (page === 'docs/changelog' ? 'Changelog' : 'Documentation') : page === 'home' ? 'Understand the impact of change' : page === 'dashboard' ? 'Workspace' : page === 'signup' ? 'Create account' : page === 'reset' ? 'Reset password' : 'Log in'} | BlastRadius`
  }, [page, loading, user, error])
  if (page === 'docs' || page.startsWith('docs/')) return <Suspense fallback={<p className="route-loading">Loading documentation…</p>}><Docs topic={page.split('/')[1] || 'getting-started'} /></Suspense>
  if (benchmarkRoutes.includes(page)) return <Suspense fallback={<p className="route-loading">Loading benchmark workspace…</p>}><BenchmarkApp /></Suspense>
  if (page === 'dashboard') return loading ? <p role="status" className="route-loading">Opening your workspace…</p> : user ? <Dashboard key={user.id} /> : error ? <div className="route-loading"><p role="alert">{error}</p><button className="product-button dark" onClick={() => void refresh()}>Retry authentication</button></div> : <AuthPage mode="login" />
  if (page === 'login' || page === 'signup' || page === 'reset') return <AuthPage key={page} mode={page} />
  return <Home />
}
function App() {
  const { user } = useAuth()
  return <BenchmarkSessionProvider key={user?.id || 'public'}><Routes /><SnorlaxChat /></BenchmarkSessionProvider>
}
createRoot(document.getElementById('root')!).render(<StrictMode><AuthProvider><App /></AuthProvider></StrictMode>)
