import { useRef, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Moon, Sun } from 'lucide-react'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { Brand, SiteFooter } from './Shared'
import { useTheme } from './useTheme'
import './docs.css'

interface Article { id: string; label: string; title: string; description: string; body: ReactNode }

const articles: Article[] = [
  {
    id: 'getting-started', label: 'Getting started', title: 'Understand the impact.',
    description: 'A practical guide to exploring dependencies, simulating changes, and reviewing the evidence in BlastRadius.',
    body: <>
      <section><h2>Start with a scenario</h2><p>The public simulator uses the INNOVEDAM 2026 PS-04 participant workbook. It contains 60 components, 107 dependencies, 600 historical observations, and 36 practice changes.</p>
        <ol className="docs-steps"><li><h3>Choose a change</h3><p>Open the simulator and select CH013 to model identity-queue becoming unavailable. You can also enter a custom component and change type.</p></li><li><h3>Follow the impact</h3><p>Run the simulation. Select an affected component to see its strongest dependency path, risk classification, supporting evidence, and recommended checks.</p></li><li><h3>Test an assumption</h3><p>Open Mitigation and compare a proposed isolation, fallback, or compatibility assumption. Review the exposure that remains before taking action.</p></li></ol>
        <a className="product-button dark" href="#simulator">Open the simulator <ArrowRight size={17} /></a>
      </section>
      <section><h2>Choose your workspace</h2><dl className="docs-definitions"><div><dt>Benchmark simulator</dt><dd>Explore the supplied infrastructure model, run practice and custom changes, compare mitigations, and export results. Public access is available without an account.</dd></div><div><dt>Repository workspace</dt><dd>Sign in to inspect a GitHub repository’s package declarations and infrastructure files at a specific commit. Each saved report describes its inspection coverage.</dd></div></dl><p>The simulator’s dependency model comes from the participant workbook. Repository inspections produce their own static inventory reports.</p></section>
      <section><h2>Read the results in context</h2><p>Results describe simulated exposure under the workbook rules. Dependency completeness and the feasibility of mitigation assumptions require engineering verification.</p><a className="quiet-link" href="#docs/risk-rules">Read the risk rules <ArrowRight size={16} /></a></section>
    </>,
  },
  {
    id: 'simulator', label: 'Simulator & mitigation', title: 'Trace a proposed change.',
    description: 'Move from an affected component to its dependency path, evidence, and next engineering action.',
    body: <>
      <section><h2>Configure the scenario</h2><p>Select a practice case or choose a component and one of five change types. Unavailable exposes all eligible first-hop contracts. API, Schema, Event, and Auth incompatible changes select the corresponding first-hop contract. Schema changes use Data dependencies.</p><p>Urgency and description provide context. The dependency rules determine the risk classification.</p></section>
      <section><h2>Inspect the result</h2><p>The graph follows providers toward their consumers. Select a node or an affected-component row to inspect the strongest path and the edge evidence. High, Degraded, and Uncertain describe the modeled exposure.</p><ul><li>Downstream counts exclude the changed root. Exports include the root as High.</li><li>A component can be exposed both directly and indirectly.</li><li>Minimum hop distance is calculated independently of the strongest path.</li><li>Historical telemetry adds context to declared dependencies.</li></ul></section>
      <section><h2>Reproduce the demo</h2><p>CH013 changes S006, identity-queue, to Unavailable. The baseline yields 22 downstream components — 1 High, 15 Degraded, and 6 Uncertain — including 6 downstream Tier 0 components.</p><p>In Mitigation, load that scenario, choose Isolate a dependency, select L008, add the action, and run the comparison. Under that isolation assumption, exposure becomes 3 downstream components and 0 downstream Tier 0 components. One High downstream exposure remains.</p><p>Dependency isolation assumes the relationship can be removed operationally. A modeled reduction needs validation through the appropriate integration, compatibility, or failover tests.</p><a className="quiet-link" href="#mitigation">Open Mitigation <ArrowRight size={16} /></a></section>
      <section><h2>Export and evaluate</h2><p>Use CSV for component-level results or JSON for the full explanations. Evaluation accepts custom inputs and batches of practice cases. The participant workbook has no official answer key, so repeatability is measured separately from jury correctness.</p><p>Recent reports live in the browser session and the API’s bounded in-memory cache. Export a result you need to retain.</p></section>
    </>,
  },
  {
    id: 'risk-rules', label: 'Risk rules & evidence', title: 'Know what each label means.',
    description: 'The workbook’s six rules govern direction, propagation, classification, and interpretation.',
    body: <>
      <section><h2>Classify each dependency</h2><div className="docs-table"><table><caption>Edge classification under rule R4</caption><thead><tr><th>Strength</th><th>Evidence</th><th>Risk</th></tr></thead><tbody><tr><td>Hard</td><td>Confirmed or Observed</td><td>High</td></tr><tr><td>Soft</td><td>Confirmed or Observed</td><td>Degraded</td></tr><tr><td>Unknown</td><td>Any</td><td>Uncertain</td></tr><tr><td>Any</td><td>Inferred</td><td>Uncertain</td></tr></tbody></table></div><p>Unsupported edge classifications also produce Uncertain exposure when traversed.</p></section>
      <section><h2>Follow the path</h2><ol><li>Impact travels from provider to consumer.</li><li>The change type filters eligible first-hop contracts.</li><li>Later hops allow every contract type.</li><li>Each edge receives its risk classification.</li><li>The weakest edge determines a path’s risk. The strongest eligible path determines a component’s risk. The changed root is High, and cycles must terminate.</li><li>Interpret the result as exposure under the supplied assumptions.</li></ol></section>
      <section><h2>Handle incomplete evidence</h2><p>Unknown strength and Inferred evidence retain an Uncertain classification. Use the path inspector to identify the relationship that needs verification. Missing telemetry leaves the declared dependency available to the benchmark.</p><p>Evidence corrections in the sandbox change a modeling assumption. Physical risk reduction depends on operational measures such as compatibility, isolation, or verified graceful degradation.</p><details><summary>How cycles and equal paths are handled</summary><p>Paths cannot re-enter the changed root. The engine updates a node only when it finds a stronger bottleneck score. Stable component and edge ordering resolves equally strong paths reproducibly.</p></details></section>
    </>,
  },
  {
    id: 'repositories', label: 'Repository inspections', title: 'Read what your code declares.',
    description: 'Connect a repository to inspect supported manifests and infrastructure file signals at a pinned commit.',
    body: <>
      <section><h2>Connect a repository</h2><ol><li>Sign in and open your workspace.</li><li>Enter a GitHub repository URL in the form https://github.com/owner/repository.</li><li>For private access, supply a fine-grained token scoped to the selected repository with Contents read permission and any required organization approval.</li><li>Run the inspection and open the saved report.</li></ol><p>The token is cleared from the form after submission and is used for that inspection. A later inspection requires entering it again.</p><a className="product-button dark" href="#dashboard">Open your workspace <ArrowRight size={17} /></a></section>
      <section><h2>Understand coverage</h2><p>The inspector reads the default branch at a specific commit. It processes up to eight package.json or requirements manifests, with up to forty displayed declarations per manifest. Reports expose truncation, skipped files, and parsing limitations.</p><p>Container, Terraform, GitHub Actions, and test signals identify matching file paths. Runtime relationships and vulnerability assessment require additional analysis. Code and repository scripts remain unexecuted during inspection.</p></section>
      <section><h2>Saved reports and access</h2><p>InsForge provides authentication and saved report storage. Database policies scope reports to their owner. Authentication and GitHub inspection require network access.</p><p>The implemented sign-in paths include email, GitHub, and Google. Release verification still includes real provider consent, email delivery, and two-user report isolation checks.</p></section>
    </>,
  },
  {
    id: 'local-setup', label: 'Running locally', title: 'Run the benchmark locally.',
    description: 'Start the frontend and Python engine, or prepare a built workspace for an offline demonstration.',
    body: <>
      <section><h2>Install and start</h2><p>Use Python 3.12, Node.js 22.12 or newer, npm, and Make. From the project directory, run the following commands.</p><pre><code>{'make setup\nmake dev'}</code></pre><p>The development interface opens on port 5173 and the API on port 8000. Dependency installation requires internet access.</p></section>
      <section><h2>Prepare an offline demo</h2><pre><code>{'make build\nmake api'}</code></pre><p>Open http://127.0.0.1:8000 after startup. The built benchmark uses bundled assets and the local workbook. Repository inspection and account services require their online providers.</p></section>
      <section><h2>Verify the workspace</h2><dl className="docs-definitions"><div><dt><code>make test</code></dt><dd>Run Python tests, frontend lint, and TypeScript checks.</dd></div><div><dt><code>make evaluate</code></dt><dd>Run the practice benchmark and determinism checks.</dd></div><div><dt><code>make smoke</code></dt><dd>Run browser checks against the running app. Google Chrome is the default browser channel.</dd></div></dl><p>Use BLASTRADIUS_BROWSER to select another installed Chromium channel. Keep the original participant workbook intact and use the dataset validation tools when inspecting a compatible input.</p></section>
    </>,
  },
  {
    id: 'api', label: 'API reference', title: 'Use the simulation API.',
    description: 'Submit a component change and receive deterministic risk classifications with dependency explanations.',
    body: <>
      <section><h2>Run a simulation</h2><p>Send a JSON body to <code>POST /api/simulations</code>. The component identifier and change type are required. Urgency defaults to Planned.</p><pre><code>{JSON.stringify({ component_id: 'S006', change_type: 'Unavailable', urgency: 'Planned' }, null, 2)}</code></pre><p>The result includes affected components and edges, strongest paths, evidence summaries, owner actions, assumptions, and a simulation identifier.</p></section>
      <section><h2>Common endpoints</h2><dl className="docs-definitions"><div><dt><code>GET /api/workspace</code></dt><dd>Load topology, summary, and practice changes from a single snapshot.</dd></div><div><dt><code>POST /api/simulations/mitigate</code></dt><dd>Compare a scenario against request-local dependency edits.</dd></div><div><dt><code>POST /api/simulations/batch</code></dt><dd>Run practice cases, custom scenarios, or both.</dd></div><div><dt><code>GET /api/simulations/&#123;id&#125;/export</code></dt><dd>Download the cached result with format=csv or format=json.</dd></div></dl><a className="quiet-link" href="/api/docs">Open interactive API reference <ArrowRight size={16} /></a></section>
      <section><h2>Limits and errors</h2><p>JSON request bodies are limited to 128 KiB and workbook uploads to 2 MiB. A batch accepts up to 100 scenarios. Missing or expired cached results return 404. Invalid inputs return 422, oversized bodies return 413, and unsupported content types return 415.</p></section>
    </>,
  },
]

const releases = [
  { title: 'Theme and navigation polish', status: '29 November 2026', items: ['Added the saved theme preference to login, signup, and password reset.', 'Hide Get started for signed-in visitors and preload Google and GitHub sign-in options.', 'Restore scroll-driven card stacking in How it works, with a static layout for reduced motion.'] },
  { title: 'Documentation inside the app', status: '29 November 2026', items: ['Added internal documentation with guides for the simulator, risk rules, repository inspections, local setup, and API.', 'Added this changelog and connected the homepage documentation menu to these pages.'] },
  { title: 'Social sign-in and navigation', status: 'Release e1d92c1', items: ['Added GitHub and Google sign-in through the configured InsForge providers.', 'Added short page entrances and interaction feedback with reduced-motion support. Real provider consent and inbox verification remain release checks.'] },
  { title: 'Theme and workspace refinements', status: '28 November 2026', items: ['Added a shared light and dark preference across the homepage and workspace.', 'Improved contrast for controls, risk labels, graph nodes, and charts.', 'Consolidated duplicate navigation while retaining Simulator, Infrastructure, Mitigation, Impact report, Evidence, Practice cases, Dataset, and Evaluation.'] },
  { title: 'Repository workspace', status: '28 November 2026', items: ['Added authenticated, commit-pinned repository inspections and saved reports scoped to their owner.', 'Added supported manifest declarations, infrastructure file signals, and explicit coverage notes.'] },
  { title: 'Deterministic simulation engine', status: '28 November 2026', items: ['Implemented workbook validation, dependency traversal, strongest-path risk classification, cycle handling, and evidence explanations.', 'Added isolated mitigation comparisons, practice evaluation, and CSV / JSON exports.'] },
]

export default function Docs({ topic }: { topic: string }) {
  const root = useRef<HTMLDivElement>(null)
  const [dark, setDark] = useTheme()
  const changelog = topic === 'changelog'
  const article = articles.find(item => item.id === topic) || articles[0]
  useGSAP(() => {
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.docs-article', { y: 6, duration: 0.22, ease: 'power2.out', clearProps: 'transform' })
    })
    return () => media.revert()
  }, { scope: root, dependencies: [topic], revertOnUpdate: true })
  return <div ref={root} className="product-site docs-page" data-theme={dark ? 'dark' : 'light'}>
    <a className="skip-link" href="#docs-content" onClick={event => { event.preventDefault(); document.getElementById('docs-content')?.focus() }}>Skip to documentation</a>
    <header className="product-nav"><Brand /><nav aria-label="Documentation navigation"><a href="#docs" aria-current={!changelog ? 'page' : undefined}>Documentation</a><a href="#docs/changelog" aria-current={changelog ? 'page' : undefined}>Changelog</a></nav><div className="nav-actions"><button type="button" className="home-theme-toggle" aria-label={dark ? 'Use light theme' : 'Use dark theme'} onClick={() => setDark(!dark)}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button><a className="product-button lime" href="#simulator">Explore demo <ArrowRight size={16} /></a></div></header>
    <div className="docs-layout"><aside className="docs-sidebar"><nav aria-label="Documentation topics">{articles.map(item => <a key={item.id} href={'#docs/' + item.id} aria-current={!changelog && item.id === article.id ? 'page' : undefined}>{item.label}</a>)}<a href="#docs/changelog" aria-current={changelog ? 'page' : undefined}>Changelog</a></nav><a className="docs-home" href="#home"><ArrowLeft size={14} />Back to home</a></aside>
      <main id="docs-content" tabIndex={-1} className="docs-article" key={topic}>
        <header className="docs-intro"><h1>{changelog ? 'Changelog' : article.title}</h1><p>{changelog ? 'Product updates and release notes.' : article.description}</p></header>
        {changelog ? <><p className="docs-release-date">November 2026</p><div className="docs-timeline">{releases.map(release => <section key={release.title}><span className="docs-release-status">{release.status}</span><h2>{release.title}</h2><ul>{release.items.map(item => <li key={item}>{item}</li>)}</ul></section>)}</div></> : article.body}
        <footer className="docs-article-footer"><span>BlastRadius · INNOVEDAM 2026 PS-04</span><a href={changelog ? '#docs' : '#docs/changelog'}>{changelog ? 'Read documentation' : 'View changelog'} <ArrowRight size={15} /></a></footer>
      </main>
    </div><SiteFooter />
  </div>
}
