import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, ArrowUpRight, Check, ChevronRight, FileCode2, Folder, GitBranch, Github, LoaderCircle, LockKeyhole, Plus, Trash2 } from 'lucide-react'
import { insforge } from '../insforge'
import { NetworkArt } from './Shared'
import WorkspaceShell from './WorkspaceShell'
export interface Inspection {
  id: string; user_id: string; full_name: string; html_url: string; is_private: boolean; branch: string; commit_sha: string; inspected_at: string
  report: { file_count: number; manifest_count: number; dependency_count: number; partial: boolean; scope: string; warnings: string[]; manifests: { path: string; total: number; dependencies: { name: string; kind: string }[] }[]; signals: { name: string; count: number; paths: string[] }[] }
}
export default function Dashboard() {
  const [items, setItems] = useState<Inspection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [url, setUrl] = useState('')
  const [token, setToken] = useState('')
  const [privateAccess, setPrivateAccess] = useState(false)
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState<Inspection | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [notice, setNotice] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    let active = true
    void insforge.database.from('repository_inspections').select('*').order('inspected_at', { ascending: false }).limit(50).then(({ data, error }) => {
      if (active) { if (error) setError('Could not load saved inspections. Retry to reconnect.'); else setItems((data || []) as Inspection[]); setLoading(false) }
    })
    return () => { active = false }
  }, [attempt])
  async function connect(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    const submittedToken = token; setToken('')
    try {
      const { data, error } = await insforge.functions.invoke<{ inspection: Inspection; error?: string }>('inspect-repository', { body: { url: url.trim(), token: privateAccess ? submittedToken : '' } })
      if (error) throw error
      if (!data?.inspection) throw new Error(data?.error || 'No inspection was returned. Please retry.')
      setItems(current => [data.inspection, ...current.filter(item => item.id !== data.inspection.id)])
      setSelected(data.inspection); setUrl(''); setNotice('Inspection saved to your workspace.')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not inspect this repository. Please retry.')
    } finally { setBusy(false) }
  }
  async function remove(item: Inspection) {
    setBusy(true); setError('')
    const { error } = await insforge.database.from('repository_inspections').delete().eq('id', item.id)
    if (error) setError('Could not remove the saved inspection. Please retry.')
    else { setItems(current => current.filter(row => row.id !== item.id)); if (selected?.id === item.id) setSelected(null); setNotice('Saved inspection removed. The GitHub repository is unchanged.') }
    setRemoving(null); setBusy(false)
  }
  function focusConnect() { setSelected(null); requestAnimationFrame(() => input.current?.focus()) }
  return <WorkspaceShell section="workspace" operationBusy={busy} onWorkspace={() => setSelected(null)}>
    <main id="main-content" tabIndex={-1} className="workspace-main route-enter"><div className="workspace-breadcrumb"><Folder size={17} /><ChevronRight size={15} /><button type="button" onClick={() => setSelected(null)}>Workspace</button>{selected && <><ChevronRight size={15} /><span>{selected.full_name}</span></>}</div>
      <header className="workspace-heading"><div><h1>{selected ? selected.full_name : 'Your code. A clearer picture.'}</h1><p>{selected ? 'A static inspection of your repository, pinned to a commit.' : 'Connect a GitHub repository to inspect its structure and dependencies.'}</p></div><button className="product-button dark" type="button" onClick={focusConnect}><Plus size={17} />Connect repository</button></header>
      {error && <div className="product-error" role="alert">{error}<button type="button" onClick={() => { setError(''); setLoading(true); setAttempt(attempt + 1) }}>Retry loading workspace</button></div>}
      {notice && <p className="workspace-notice" role="status"><Check size={16} />{notice}</p>}
      {selected ? <section className="inspection-result" aria-label="Repository inspection">
        <div className="inspection-meta"><span>{selected.is_private ? <LockKeyhole size={15} /> : <Github size={15} />}{selected.is_private ? 'Private' : 'Public'}</span><span><GitBranch size={15} />{selected.branch}</span><a href={`${selected.html_url}/commit/${selected.commit_sha}`} target="_blank" rel="noreferrer">{selected.commit_sha.slice(0, 7)}<ArrowUpRight size={13} /></a><span>{new Date(selected.inspected_at).toLocaleString()}</span></div>
        <dl className="inspection-stats"><div><dt>Files inventoried</dt><dd>{selected.report.file_count.toLocaleString()}</dd></div><div><dt>Manifests read</dt><dd>{selected.report.manifest_count}</dd></div><div><dt>Dependency declarations</dt><dd>{selected.report.dependency_count.toLocaleString()}</dd></div></dl>
        <p className="scope-note">{selected.report.scope}</p>
        {selected.report.warnings.length > 0 && <details className="coverage-note" open><summary>Coverage notes · Partial inspection</summary><ul>{selected.report.warnings.map((warning, i) => <li key={i}>{warning}</li>)}</ul></details>}
        <h2>Infrastructure signals</h2><div className="signal-grid">{selected.report.signals.map(signal => <div key={signal.name}><span>{signal.name}</span><strong>{signal.count}</strong>{signal.paths.map(path => <small key={path}>{path}</small>)}</div>)}</div>
        <h2>Manifest dependencies</h2>{selected.report.manifests.length === 0 ? <p className="scope-note">No supported package.json or requirements manifests were read. This does not mean the repository has no dependencies.</p> : selected.report.manifests.map(manifest => <details className="manifest-detail" key={manifest.path} open><summary><FileCode2 size={18} />{manifest.path}<span>{manifest.total} declarations</span></summary><div className="dependency-list">{manifest.dependencies.map((dependency, i) => <div key={`${dependency.kind}-${dependency.name}-${i}`}><span>{dependency.name}</span><small>{dependency.kind}</small></div>)}</div></details>)}
        <div className="report-actions"><button className="product-button outline" type="button" onClick={() => { setUrl(selected.html_url); setPrivateAccess(selected.is_private); focusConnect() }}>Inspect latest commit</button><a className="quiet-link" href={selected.html_url} target="_blank" rel="noreferrer">Open on GitHub <ArrowUpRight size={17} /></a></div>
      </section> : <>
        <section className="connect-section"><div className="connect-art"><NetworkArt compact /></div><form className="product-form connect-form" onSubmit={connect}><h2>{items.length ? 'Connect another repository.' : 'Start with a repository.'}</h2><label>Repository URL<input ref={input} required type="url" maxLength={250} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://github.com/owner/repository" autoComplete="off" /></label>
          <label className="checkbox-label"><input type="checkbox" checked={privateAccess} onChange={e => { setPrivateAccess(e.target.checked); setToken('') }} />Use a GitHub token for private access or higher rate limits</label>
          {privateAccess && <div className="token-field"><label>GitHub read-only token<input required type="password" value={token} onChange={e => setToken(e.target.value.trim())} autoComplete="off" maxLength={255} spellCheck={false} placeholder="github_pat_…" /></label><p>Use a fine-grained token scoped to this repository with <strong>Contents: read</strong>. Used once for this inspection; never saved. <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Create token <ArrowUpRight size={12} /></a></p></div>}
          <button className="product-button dark" type="submit" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18} /> : <Github size={19} />}{busy ? 'Inspecting repository…' : 'Connect and inspect'}<ArrowRight size={17} /></button><p className="connect-scope">Public and private GitHub repositories · Read-only inspection</p>{busy && <p role="status" className="scope-note">Reading the default branch and supported manifests. This can take up to 30 seconds.</p>}
        </form></section>
        {loading ? <p role="status" className="scope-note">Loading your workspace…</p> : items.length > 0 && <section className="saved-repositories"><div className="saved-heading"><h2>Your repositories</h2><span>{items.length} saved inspections</span></div>{items.map(item => <div className="repository-row" key={item.id}><Github size={23} /><button className="repository-open" type="button" onClick={() => setSelected(item)}><strong>{item.full_name}</strong><span>{item.is_private ? 'Private' : 'Public'} · {item.branch} · {item.commit_sha.slice(0, 7)}</span></button><span className="repo-time">{new Date(item.inspected_at).toLocaleDateString()}</span>{removing === item.id ? <div className="remove-confirm"><span>Remove saved report?</span><button disabled={busy} type="button" onClick={() => remove(item)}>Remove</button><button type="button" onClick={() => setRemoving(null)}>Cancel</button></div> : <button className="remove-button" type="button" onClick={() => setRemoving(item.id)} aria-label={`Remove ${item.full_name}`}><Trash2 size={17} /></button>}<button className="remove-button" type="button" aria-label={`Open ${item.full_name}`} onClick={() => setSelected(item)}><ArrowUpRight size={19} /></button></div>)}</section>}
      </>}
      <a className="benchmark-link" href="#simulator"><div><h2>Explore the benchmark simulator</h2><p>Trace infrastructure impact with the participant dataset.</p></div><ArrowRight size={27} /></a>
    </main></WorkspaceShell>
}
