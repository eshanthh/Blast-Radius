import { useState, type ReactNode } from 'react'
import { Folder, LogOut, Zap, PanelLeftClose, PanelLeftOpen, Network, FileText, FlaskConical, BookOpen, Database, ListChecks, Activity, Menu, X } from 'lucide-react'
import { useAuth } from '../auth'
import { signOutReliably } from '../insforge'
import { Brand } from './Shared'
import { useTheme } from './useTheme'
import WorkspaceTools from '../workspace/WorkspaceTools'
import type { Component } from '../types'
import '../workspace/workspace.css'
import { benchmarkSections } from '../workspace/navigation'

const sectionIcons = { simulator: Zap, infrastructure: Network, mitigation: FlaskConical, report: FileText, evidence: Activity, changes: BookOpen, overview: Database, evaluation: ListChecks }

export default function WorkspaceShell({ section, children, onWorkspace, operationBusy = false, components, onComponent }: {
  section: 'workspace' | 'benchmark'; children: ReactNode; onWorkspace?: () => void; operationBusy?: boolean; components?: Component[]; onComponent?: (id: string) => void
}) {
  const activeRoute = location.hash.slice(1)
  const { user, loading } = useAuth()
  const [mobileMenuRoute, setMobileMenuRoute] = useState<string | null>(null)
  const mobileMenu = mobileMenuRoute === activeRoute
  const [collapsed, setCollapsed] = useState(false)
  const [dark, setDark] = useTheme()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function signOut() {
    setBusy(true); setError('')
    try { await signOutReliably(); location.hash = 'login' }
    catch { setError('Could not sign out. Please retry.'); setBusy(false) }
  }
  return <div data-theme={dark ? 'dark' : 'light'} className={`product-site workspace-shell ${collapsed ? 'sidebar-collapsed' : ''} ${section === 'benchmark' ? 'benchmark-workspace' : ''}`}>
    <a href="#main-content" className="skip-link" onClick={event => {
      event.preventDefault(); document.getElementById('main-content')?.focus()
    }}>Skip to content</a>
    <aside className="workspace-sidebar">
      <div className="sidebar-brand"><Brand /><button type="button" className="sidebar-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</button></div>
      <button className="mobile-nav-toggle" type="button" aria-expanded={mobileMenu} aria-controls="workspace-navigation" onClick={() => setMobileMenuRoute(mobileMenu ? null : activeRoute)}>{mobileMenu ? <X size={17} /> : <Menu size={17} />}{mobileMenu ? 'Close navigation' : 'Navigation'}</button>
      <nav id="workspace-navigation" className={mobileMenu ? 'mobile-open' : ''} aria-label="Workspace navigation" onClick={() => setMobileMenuRoute(null)}>
        <a href="#dashboard" aria-current={section === 'workspace' ? 'page' : undefined} onClick={onWorkspace}><Folder size={19} /><span>Workspace</span></a>
        {benchmarkSections.map(([id, label], index) => {
          const Icon = sectionIcons[id]
          return <a key={id} href={`#${id}`} title={label} className={index === 4 ? 'nav-secondary-start' : undefined} aria-current={activeRoute === id ? 'page' : undefined}><Icon size={19} /><span>{label}</span></a>
        })}
      </nav>
      <WorkspaceTools dark={dark} onTheme={() => setDark(!dark)} components={components} onComponent={onComponent} />
      <div className="workspace-account">
        {loading ? <span role="status">Loading account…</span> : user ? <>
          <span className="account-initial">{(user.profile?.name as string || user.email || 'B').slice(0, 1).toUpperCase()}</span>
          <div><span>{user.profile?.name as string || 'Your workspace'}</span><small title={user.email}>{user.email}</small></div>
          <button type="button" aria-label="Sign out" onClick={() => void signOut()} disabled={busy || operationBusy}><LogOut size={18} /></button>
        </> : <a className="quiet-link" href="#login">Log in to your workspace</a>}
      </div>
      {error && <p className="product-error" role="alert">{error}</p>}
    </aside>
    <div className="workspace-body">{children}</div>
  </div>
}
