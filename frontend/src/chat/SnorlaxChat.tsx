import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { ArrowUp, GripHorizontal, RotateCcw, X } from 'lucide-react'
import { useBenchmarkSession } from '../workspace/BenchmarkSession'
import { Snorlax } from './Snorlax'
import './chat.css'

interface Message { role: 'user' | 'assistant'; content: string; sources?: string[]; truncated?: boolean }
interface Position { x: number; y: number }
function dimensions(open: boolean) {
  return { width: open ? Math.min(400, window.innerWidth - 24) : 104,
    height: open ? Math.min(580, window.innerHeight - 24) : 122 }
}
function clamp(p: Position, open: boolean): Position {
  const { width, height } = dimensions(open)
  return { x: Math.max(12, Math.min(p.x, window.innerWidth - width - 12)),
    y: Math.max(12, Math.min(p.y, window.innerHeight - height - 12)) }
}

export default function SnorlaxChat() {
  const { result, focusComponent } = useBenchmarkSession()
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<Position>(() => clamp({ x: window.innerWidth - 128, y: window.innerHeight - 146 }, false))
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [includeAnalysis, setIncludeAnalysis] = useState(true)
  const input = useRef<HTMLTextAreaElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const controller = useRef<AbortController | null>(null)
  const drag = useRef<{ x: number; y: number; origin: Position } | null>(null)
  const moved = useRef(false)

  useEffect(() => {
    const resize = () => setPosition(p => clamp(p, open))
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [open])
  useEffect(() => { if (open) input.current?.focus() }, [open])
  useEffect(() => { if (log.current) log.current.scrollTop = messages.length || busy || error ? log.current.scrollHeight : 0 }, [messages, busy, error, open])
  useEffect(() => () => controller.current?.abort(), [])

  function toggle(next: boolean) {
    const before = dimensions(open), after = dimensions(next)
    setPosition(p => clamp({ x: p.x + before.width - after.width, y: p.y + before.height - after.height }, next))
    setOpen(next)
    if (!next) requestAnimationFrame(() => launcher.current?.focus())
  }
  function beginDrag(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return
    moved.current = false
    drag.current = { x: event.clientX, y: event.clientY, origin: position }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    if (!drag.current) return
    const dx = event.clientX - drag.current.x, dy = event.clientY - drag.current.y
    if (Math.hypot(dx, dy) > 5) moved.current = true
    if (moved.current) setPosition(clamp({ x: drag.current.origin.x + dx, y: drag.current.origin.y + dy }, open))
  }
  function moveKeys(event: KeyboardEvent<HTMLButtonElement>) {
    const delta: Record<string, Position> = { ArrowLeft: { x: -24, y: 0 }, ArrowRight: { x: 24, y: 0 }, ArrowUp: { x: 0, y: -24 }, ArrowDown: { x: 0, y: 24 } }
    if (delta[event.key]) {
      event.preventDefault()
      const shift = delta[event.key]
      setPosition(p => clamp({ x: p.x + shift.x, y: p.y + shift.y }, open))
    }
  }
  const dragHandlers = { onPointerDown: beginDrag, onPointerMove: moveDrag,
    onPointerUp: () => { drag.current = null }, onPointerCancel: () => { drag.current = null; moved.current = true }, onKeyDown: moveKeys }

  async function send(value: string) {
    const question = value.trim()
    if (!question || controller.current || question.length > 4000) return
    const history = messages.slice(-12)
    while (history.length && history.reduce((sum, m) => sum + m.content.length, question.length) > 48000) history.splice(0, 2)
    const conversation: Message[] = [...history, { role: 'user', content: question }]
    const abort = new AbortController()
    controller.current = abort
    setMessages(conversation); setDraft(''); setError(''); setBusy(true)
    const timeout = window.setTimeout(() => abort.abort(), 55000)
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        signal: abort.signal, body: JSON.stringify({ messages: conversation.map(({ role, content }) => ({ role, content })),
          simulation_id: includeAnalysis ? result?.simulation_id || null : null, component_id: focusComponent || null, page: location.hash.slice(1) || 'overview' }) })
      const data = await response.json()
      if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Snorlax could not read that request. Try a shorter message.')
      if (typeof data.answer !== 'string') throw new Error('Snorlax received an empty reply. Please try again.')
      setMessages([...conversation, { role: 'assistant', content: data.answer, sources: data.sources, truncated: data.truncated }])
    } catch (failure) {
      setMessages(history); setDraft(question)
      setError(abort.signal.aborted ? 'The reply took too long. Your question is saved below; try sending it again.' : failure instanceof Error ? failure.message : 'Unable to connect. Please try again.')
    } finally {
      window.clearTimeout(timeout); controller.current = null; setBusy(false)
      requestAnimationFrame(() => input.current?.focus())
    }
  }

  return <aside className={`snorlax-widget ${open ? 'is-open' : ''}`} style={{ left: position.x, top: position.y }}
    aria-label="Snorlax companion" onKeyDown={event => { if (event.key === 'Escape' && open) { event.stopPropagation(); toggle(false) } }}>
    {!open ? <button ref={launcher} className="snorlax-launcher" aria-label="Open Snorlax chat. Drag or use arrow keys to move."
      aria-expanded={false} {...dragHandlers} onClick={event => { if (!moved.current || event.detail === 0) toggle(true); moved.current = false }}>
      <Snorlax thinking={busy} /><span>Ask Snorlax <span className="snorlax-status-dot" /></span>
    </button> : <section className="snorlax-panel" role="dialog" aria-label="Snorlax assistant">
      <header className="snorlax-header">
        <Snorlax thinking={busy} />
        <div><h2>Snorlax</h2><p>Your BlastRadius companion</p></div>
        <button className="snorlax-icon snorlax-grip" aria-label="Move chat. Drag or use arrow keys." title="Drag to move · arrow keys also work" {...dragHandlers}><GripHorizontal size={19} /></button>
        <button className="snorlax-icon" onClick={() => toggle(false)} aria-label="Minimize chat"><X size={18} /></button>
      </header>
      <div className="snorlax-context"><span className="snorlax-status-dot" /><span>{result && includeAnalysis ? `${result.root_component.component_id} · ${result.change_type}` : 'Workbook companion'}</span>
        {result && <label className="snorlax-analysis-toggle"><input type="checkbox" checked={includeAnalysis} onChange={event => setIncludeAnalysis(event.target.checked)} />Use analysis</label>}
        <button className="snorlax-icon" disabled={busy || (!messages.length && !error)} aria-label="New chat" title="New chat" onClick={() => { setMessages([]); setError(''); setDraft(''); input.current?.focus() }}><RotateCcw size={14} /></button>
      </div>
      <div className="snorlax-messages" ref={log} role="log" aria-label="Chat messages" aria-live="polite" aria-relevant="additions text">
        {!messages.length && <div className="snorlax-welcome">
          <div className="snorlax-welcome-art"><Snorlax /></div>
          <span className="snorlax-eyebrow">A LITTLE CALM. A LOT OF CLARITY.</span>
          <h3>Big changes?<br />Let’s make sense of them.</h3>
          <p>Ask me about your dependencies, risk, or what to do next. I’ll help you untangle it.</p>
          <div className="snorlax-prompts">{[result ? 'Explain my current simulation' : 'What is happening in this workspace?', 'What do the risk levels mean?', 'How can I reduce the blast radius?'].map(prompt => <button key={prompt} disabled={busy} onClick={() => void send(prompt)}>{prompt}<span aria-hidden="true">↗</span></button>)}</div>
        </div>}
        {messages.map((message, index) => <article key={index} className={`snorlax-message ${message.role}`}>
          <span className="snorlax-speaker">{message.role === 'user' ? 'You' : 'Snorlax'}</span>
          <p>{message.content}</p>
          {message.sources && <div className="snorlax-sources" aria-label="Context used">{message.sources.map(source => <span key={source}>{source}</span>)}</div>}
          {message.truncated && <small>Reply shortened. Ask me to continue for more detail.</small>}
        </article>)}
        {busy && <p className="snorlax-thinking" role="status"><span>•••</span> Snorlax is connecting the dots…</p>}
        {error && <p className="snorlax-error" role="alert">{error}</p>}
      </div>
      <form className="snorlax-compose" onSubmit={event => { event.preventDefault(); void send(draft) }}>
        <label className="sr-only" htmlFor="snorlax-message">Ask Snorlax a question</label>
        <textarea id="snorlax-message" ref={input} rows={2} maxLength={4000} value={draft} disabled={busy} placeholder="Ask about your blast radius…"
          onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void send(draft) } }} />
        <button type="submit" aria-label="Send message" disabled={busy || !draft.trim()}><ArrowUp size={19} /></button>
      </form>
      <p className="snorlax-footnote">Powered by Gemini · Uses chat & workbook context.<br />AI explanations; verify with the simulation evidence.</p>
    </section>}
  </aside>
}
