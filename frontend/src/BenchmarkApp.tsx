import { Suspense, lazy, useEffect, useState } from 'react'
import { ArrowUpRight, ChevronRight, Zap } from 'lucide-react'
import WorkspaceShell from './site/WorkspaceShell'
import './benchmark.css'
import { errorMessage, workspace } from './api'
import { benchmarkSections, resolveWorkspaceRoute, type BenchmarkRoute } from './workspace/navigation'
import { useBenchmarkSession } from './workspace/BenchmarkSession'
import { ErrorNote, Loading } from './components/ui'
import type { WorkspaceData } from './types'

const Overview = lazy(() => import('./views/Overview'))
const Infrastructure = lazy(() => import('./views/Infrastructure'))
const Simulator = lazy(() => import('./views/Simulator'))
const Mitigation = lazy(() => import('./views/Mitigation'))
const Evidence = lazy(() => import('./views/Evidence'))
const Evaluation = lazy(() => import('./views/Evaluation'))

const Changes = lazy(() => import('./views/Changes'))
const ImpactReport = lazy(() => import('./views/ImpactReport'))
const sections = benchmarkSections
type Route = BenchmarkRoute

function route(): Route {
  const hash = resolveWorkspaceRoute(window.location.hash.slice(1))
  return sections.find(([id]) => id === hash)?.[0] || 'overview'
}

export default function BenchmarkApp() {
  const [page, setPage] = useState<Route>(route)
  const [data, setData] = useState<WorkspaceData>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const { scenario, setScenario, result, setResult, clear, focusComponent, setFocusComponent } = useBenchmarkSession()

  useEffect(() => {
    function change() {
      setPage(route())
      if (window.location.hash !== '#main-content') window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])

  useEffect(() => {
    const title = sections.find(([id]) => id === page)?.[1]
    document.title = `${title} | BlastRadius`
  }, [page])

  useEffect(() => {
    const abort = new AbortController()
    workspace(abort.signal).then(setData).catch(failure => {
      if (!abort.signal.aborted) setError(errorMessage(failure))
    })
    return () => abort.abort()
  }, [attempt])

  function refresh() {
    setData(undefined); setError(''); clear(); setAttempt(attempt + 1)
  }

  const currentResult = result && result.dataset_version === data?.topology.dataset_version ? result : null

  return <WorkspaceShell section="benchmark" components={data?.topology.components} onComponent={setFocusComponent}>
    <main id="main-content" tabIndex={-1} key={page} className={`workspace-main benchmark-main route-enter page-${page}`}>
      <div className="workspace-breadcrumb"><Zap size={17} /><span>Benchmark</span><ChevronRight size={15} /><span>{sections.find(([id]) => id === page)?.[1]}</span></div>
      {!data ? error ? <div className="stack"><ErrorNote message={error} /><button className="button secondary retry" type="button"
        onClick={refresh}>Retry workspace</button></div> : <Loading /> :
        <Suspense fallback={<Loading label="Loading view" />}>
          {page === 'changes' && <Changes data={data} />}
          {page === 'report' && <ImpactReport data={data} />}
          {page === 'overview' && <Overview data={data} onImport={refresh} />}
          {page === 'infrastructure' && <Infrastructure key={focusComponent} data={data} initialSelection={focusComponent} />}
          {page === 'simulator' && <Simulator data={data} scenario={scenario} onScenario={setScenario} result={currentResult} onResult={setResult} />}
          {page === 'mitigation' && <Mitigation data={data} last={currentResult} />}
          {page === 'evidence' && <Evidence data={data} />}
          {page === 'evaluation' && <Evaluation data={data} />}
        </Suspense>}
      <footer className="benchmark-footer"><span>Participant workbook · INNOVEDAM 2026 · Separate from repository inspections</span><a href="/api/openapi.json" target="_blank" rel="noreferrer">OpenAPI schema <ArrowUpRight size={14} /></a></footer>
    </main>
  </WorkspaceShell>
}
