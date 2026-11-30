import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, GitBranch, Github, FileCode2, Network, LockKeyhole, Moon, Sun } from 'lucide-react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useGSAP } from '@gsap/react'
import { Brand, NetworkArt, SiteFooter } from './Shared'
import { useAuth } from '../auth'
import { useTheme } from './useTheme'
import { loadAuthConfig } from '../authConfig'
import { authConfigured } from '../insforge'
gsap.registerPlugin(useGSAP, ScrollTrigger)
const capabilities = ['Manifest dependencies', 'Repository inventory', 'Infrastructure signals', 'Evidence-led simulation']
const features = [
  { title: 'Read your dependencies.', description: 'See package declarations from JavaScript and Python manifests, tied to a specific commit.', icon: FileCode2 },
  { title: 'Find infrastructure signals.', description: 'Locate container definitions, Terraform files, workflows, and tests in your repository.', icon: Network },
  { title: 'Keep your workspace yours.', description: 'Public or private repositories. Your saved inspection results are visible only to your account.', icon: LockKeyhole },
]
export default function Home() {
  const root = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(0)
  const { user, loading } = useAuth()
  const [dark, setDark] = useTheme()
  useEffect(() => {
    if (authConfigured) void loadAuthConfig().catch(() => { /* Auth page offers retry on failure. */ })
  }, [])
  useGSAP(() => {
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.from('.home-entrance', { y: 8, duration: .3, stagger: .025, ease: 'power2.out', clearProps: 'transform' })
    })
    media.add('(min-width: 1000px) and (min-height: 760px) and (prefers-reduced-motion: no-preference)', () => {
      const workflow = root.current!.querySelector<HTMLElement>('.workflow')!
      const cards = Array.from(workflow.querySelectorAll<HTMLElement>('.workflow-step'))
      workflow.classList.add('workflow-animated')
      gsap.set(cards.slice(1), { yPercent: 115 })
      // A single pin owns the scene. Only card transforms change during scrolling.
      const timeline = gsap.timeline({ scrollTrigger: {
        trigger: workflow, start: 'top 64px', end: () => `+=${window.innerHeight * 1.7}`,
        pin: true, scrub: .35, anticipatePin: 1, invalidateOnRefresh: true,
      } })
      cards.slice(1).forEach((card, index) => {
        timeline.to(cards[index], { scale: .96, duration: 1, ease: 'none' }, index)
          .to(card, { yPercent: 0, y: (index + 1) * 18, duration: 1, ease: 'none' }, index)
      })
      // Re-measure once fonts settle; no scroll-time layout reads.
      let active = true
      void document.fonts.ready.then(() => { if (active) ScrollTrigger.refresh() })
      return () => { active = false; workflow.classList.remove('workflow-animated') }
    })
    return () => media.revert()
  }, { scope: root })
  return <div ref={root} className="product-site home-page" data-theme={dark ? 'dark' : 'light'}>
    <header className="product-nav route-enter"><Brand /><nav aria-label="Main navigation"><a href="#how-it-works">How it works</a><a href="#simulator">Explore demo <ArrowUpRight size={14} /></a><details className="home-docs-menu"><summary>Docs / Changelog</summary><div className="home-docs-links"><a href="#docs">Documentation <ArrowUpRight size={14} /></a><a href="#docs/changelog">Changelog <ArrowUpRight size={14} /></a></div></details></nav><div className="nav-actions"><button type="button" className="home-theme-toggle" aria-label={dark ? 'Use light theme' : 'Use dark theme'} title={dark ? 'Use light theme' : 'Use dark theme'} onClick={() => setDark(!dark)}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button><a className="quiet-link" href={user ? '#dashboard' : '#login'}>{user ? 'Workspace' : 'Log in'}</a>{!loading && !user && <a className="product-button lime" href="#signup">Get started <ArrowRight size={16} /></a>}</div></header>
    <main className="w-full max-w-full overflow-x-hidden" id="main-content">
      <section className="home-hero">
        <h1 className="home-entrance max-w-6xl">See the impact.<br />Before you ship.</h1>
        <p className="home-entrance">Understand your dependencies.<br className="mobile-break" /> Explore what a change could affect.</p>
        <div className="hero-actions home-entrance"><a className="product-button dark" href={user ? '#dashboard' : '#signup'}>Connect a repository <ArrowUpRight size={18} /></a><a className="product-button outline" href="#simulator">Explore the simulator <ArrowRight size={18} /></a></div>
        <div className="hero-network home-entrance"><NetworkArt /></div>
      </section>
      <div className="capability-strip" aria-label="Product capabilities"><div className="capability-track">{[0, 1].map(copy => <div key={copy} aria-hidden={copy === 1}>{capabilities.map(label => <span key={label}><GitBranch size={17} />{label}</span>)}</div>)}</div></div>
      <section className="feature-section">
        <h2>A little more <span className="inline-server"><img src="/server-stack.webp" alt="" /></span> context.<br />A lot less guesswork.</h2>
        <div className="feature-accordion" style={{ gridAutoFlow: 'dense' }}>{features.map(({ title, description, icon: Icon }, i) => <article key={title} className={expanded === i ? 'expanded' : ''} onMouseEnter={() => setExpanded(i)}><button type="button" aria-expanded={expanded === i} aria-controls={`feature-${i}`} onClick={() => setExpanded(i)}><Icon size={27} /><span className="feature-title">{title}</span><ArrowUpRight size={21} /></button><p id={`feature-${i}`} hidden={expanded !== i}>{description}</p></article>)}</div>
      </section>
      <section className="workflow" id="how-it-works"><div className="workflow-title"><h2>From repository<br />to a clearer<br />picture.</h2><p>Start with what your code can tell you. Keep the assumptions visible.</p><a className="quiet-link" href={user ? '#dashboard' : '#signup'}>Open your workspace <ArrowUpRight size={17} /></a></div><div className="workflow-steps">
        <article className="workflow-step"><Github size={29} /><h3>Connect your code.</h3><p>Paste a GitHub URL. For a private repository, provide a token with read-only access. We never execute your code.</p><div className="url-illustration"><Github size={18} /><span>github.com / your-team / your-app</span><ArrowRight size={18} /></div></article>
        <article className="workflow-step"><FileCode2 size={29} /><h3>Read the structure.</h3><p>Inspect manifest dependencies and infrastructure file signals at the default branch’s latest commit. Every report states its coverage.</p><NetworkArt compact /></article>
        <article className="workflow-step lime-step"><GitBranch size={29} /><h3>Explore change impact.</h3><p>Open the separate benchmark simulator to explore infrastructure scenarios, follow dependency paths, and compare mitigations.</p><a className="quiet-link" href="#simulator">Try a scenario <ArrowUpRight size={18} /></a><span className="workflow-note">The simulator uses the participant workbook, not your repository.</span></article>
      </div></section>
      <section className="home-action"><h2>Make your next change<br />an informed one.</h2><div><a className="product-button dark" href={user ? '#dashboard' : '#signup'}>Create your workspace <ArrowUpRight size={18} /></a><p>Public and private GitHub repositories.</p></div></section>
    </main><SiteFooter />
  </div>
}
