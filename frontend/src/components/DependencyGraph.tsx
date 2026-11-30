import { memo, useEffect, useMemo, useRef, useState } from 'react'
import {
  Background, Controls, Handle, MarkerType, MiniMap, Position, ReactFlow,
  type Edge, type Node, type NodeProps, type NodeTypes,
} from '@xyflow/react'
import { Database, Network, Server, Maximize2, X } from 'lucide-react'
import '@xyflow/react/dist/style.css'
import type { Affected, Component, Dependency, Risk } from '../types'

interface DiagramData extends Record<string, unknown> {
  component: Component
  risk?: Risk
  root: boolean
  selected: boolean
  role?: string
  exposure?: string
  cycle: boolean
  onSelect: (id: string) => void
}
type DiagramNode = Node<DiagramData, 'component'>
type DomainNode = Node<{ label: string }, 'domain'>

const GraphNode = memo(function GraphNode({ data }: NodeProps<DiagramNode>) {
  const { component, risk, root, selected, role, exposure, cycle } = data
  const Icon = component.type === 'Database' || component.type === 'Cache' ? Database :
    component.type === 'Gateway' || component.type === 'Queue' ? Network : Server
  const state = root ? 'root' : risk?.toLowerCase() || 'topology'
  return <div className={`graph-node risk-${state} ${selected ? 'node-selected' : ''}`}>
    <Handle type="target" position={Position.Left} isConnectable={false} />
    <button type="button" className="graph-node-action nodrag nopan" aria-pressed={selected}
      onClick={() => data.onSelect(component.component_id)}>
      <Icon size={17} aria-hidden />
      <span className="graph-node-label"><strong>{component.name}</strong><span>{component.component_id} · {root ? 'Root / High' : risk || role || component.type}{exposure ? ` · ${exposure}` : ''}{cycle ? ' · Cycle' : ''}</span></span>
    </button>
    <Handle type="source" position={Position.Right} isConnectable={false} />
  </div>
})

function DomainNodeLabel({ data }: NodeProps<DomainNode>) {
  return <div className="graph-domain">{data.label}</div>
}

const nodeTypes = { component: GraphNode, domain: DomainNodeLabel } satisfies NodeTypes

function groupBy(items: Component[], key: (item: Component) => string) {
  const groups = new Map<string, Component[]>()
  for (const item of items) {
    const group = key(item)
    const previous = groups.get(group) || []
    previous.push(item)
    groups.set(group, previous)
  }
  return groups
}

const stroke = { active: 'var(--graph-active, #087461)', ordinary: 'var(--graph-edge, #81928f)', uncertain: 'var(--graph-uncertain, #75649b)', muted: 'var(--graph-edge, #a7b6b2)' }

export default function DependencyGraph({ components, dependencies, affected, selected, onSelect,
  cycleIds = [], roles = {}, layout = 'domains', showUnexposed = false }: {
  components: Component[]
  dependencies: Dependency[]
  affected?: Affected[]
  selected?: string
  onSelect: (id: string) => void
  cycleIds?: string[]
  roles?: Record<string, string>
  layout?: 'domains' | 'hops' | 'neighborhood'
  showUnexposed?: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const [minimap, setMinimap] = useState(false)
  const [edgeId, setEdgeId] = useState('')
  const modal = useRef<HTMLDialogElement>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  function closeExpanded() {
    setExpanded(false)
    requestAnimationFrame(() => expandButton.current?.focus())
  }
  const edge = dependencies.find(item => item.edge_id === edgeId)
  useEffect(() => { if (expanded) modal.current?.showModal() }, [expanded])
  const { nodes, edges, signature } = useMemo(() => {
    const affectedMap = new Map(affected?.map(item => [item.component_id, item]))
    const shown = affected && !showUnexposed ? components.filter(node => affectedMap.has(node.component_id)) : components
    const groups = groupBy(shown, item => {
      if (layout === 'hops') return String(affectedMap.get(item.component_id)?.minimum_hop_distance ?? 999)
      if (layout === 'neighborhood') return roles[item.component_id] || 'Consumer'
      return item.domain
    })
    const rolesOrder = ['Provider', 'Provider & consumer', 'Selected', 'Consumer']
    const keys = [...groups.keys()].sort((a, b) => layout === 'hops' ? Number(a) - Number(b) :
      layout === 'neighborhood' ? rolesOrder.indexOf(a) - rolesOrder.indexOf(b) : a.localeCompare(b))
    const graphNodes: (DiagramNode | DomainNode)[] = []
    const selectedPath = new Set(affectedMap.get(selected || '')?.strongest_path_edge_ids || [])
    const cycleSet = new Set(cycleIds)
    const width = 223
    const step = 76
    const ms = Math.max(1, ...[...groups.values()].map(group => group.length))
    for (const [col, key] of keys.entries()) {
      const group = groups.get(key) || []
      const x = col * (width + 62)
      const groupLabel = layout === 'hops' ? (key === '0' ? 'Changed root' : key === '999' ? 'Unexposed' : `Hop ${key}`) : key
      graphNodes.push({ id: `group:${key}`, type: 'domain', position: { x: x - 12, y: 0 }, draggable: false,
        data: { label: groupLabel }, selectable: false, focusable: false, zIndex: -1,
        style: { width: width + 24, height: ms * step + 41 } })
      for (const [row, component] of group.entries()) {
        const id = component.component_id
        const impact = affectedMap.get(id)
        graphNodes.push({ id: `component:${id}`, type: 'component', position: { x, y: 42 + row * step }, draggable: false, selectable: false, focusable: false,
          data: { component, root: impact?.is_root || false, risk: impact?.risk || (affected ? 'Unexposed' : undefined),
            role: roles[id], selected: selected === id, cycle: cycleSet.has(id), onSelect,
            exposure: impact?.is_direct ? (impact.is_indirect ? 'Direct + indirect' : 'Direct') : impact?.is_indirect ? 'Indirect' : undefined },
          ariaLabel: `${component.name}, ${id}${impact ? `, ${impact.risk}` : ''}`, width, height: 60 })
      }
    }
    const shownIds = new Set(shown.map(item => item.component_id))
    const graphEdges: Edge[] = dependencies.filter(edge => shownIds.has(edge.provider_id) && shownIds.has(edge.consumer_id)).map(edge => {
      const uncertain = !['Confirmed', 'Observed'].includes(edge.evidence) || !['Hard', 'Soft'].includes(edge.strength)
        || !['API', 'Data', 'Event', 'Auth'].includes(edge.contract_type)
      const highlighted = edge.edge_id === edgeId || selectedPath.has(edge.edge_id) || (!affected && [edge.provider_id, edge.consumer_id].includes(selected || ''))
      const unexposed = affected && (!affectedMap.has(edge.provider_id) || !affectedMap.has(edge.consumer_id))
      const color = highlighted ? stroke.active : uncertain ? stroke.uncertain : unexposed ? stroke.muted : stroke.ordinary
      return { id: edge.edge_id, source: `component:${edge.provider_id}`, target: `component:${edge.consumer_id}`, type: 'smoothstep',
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 15, height: 15 }, zIndex: highlighted ? 3 : 1,
        style: { stroke: color, strokeDasharray: uncertain ? '7 5' : undefined, strokeWidth: highlighted ? 3 : 1.5,
          opacity: unexposed ? 0.45 : 1 },
        interactionWidth: 20, focusable: true,
        ariaLabel: `${edge.edge_id}, ${edge.provider_id} to ${edge.consumer_id}, ${edge.contract_type}, ${edge.strength}, ${edge.evidence}`,
      }
    })
    return { nodes: graphNodes, edges: graphEdges, signature: JSON.stringify([layout, graphNodes.map(node => node.id)]) }
  }, [components, dependencies, affected, selected, showUnexposed, roles, cycleIds, layout, onSelect, edgeId])

  const scene = nodes.length > 0 ? <ReactFlow key={`${signature}-${expanded}`} nodes={nodes} edges={edges} nodeTypes={nodeTypes}
    fitView fitViewOptions={{ padding: 0.14, minZoom: 0.12, maxZoom: 1.1 }} minZoom={0.12} maxZoom={2.5}
    onEdgeClick={(_event, selectedEdge) => setEdgeId(selectedEdge.id)}
    nodesDraggable={false} nodesConnectable={false} elementsSelectable={false} proOptions={{ hideAttribution: true }}>
    <Background gap={19} size={1.25} color="#b9c8c5" />
    <Controls showInteractive={false} />
    {minimap && <MiniMap pannable zoomable nodeColor={node => node.type === 'domain' ? 'transparent' : '#739761'} maskColor="#18221b22" />}
  </ReactFlow> : <div className="empty"><p>No graph nodes match the filters.</p></div>
  const toolbar = <div className="graph-toolbar">
    <label>Inspect edge<select aria-label="Inspect graph connection" value={edge?.edge_id || ''} onChange={event => setEdgeId(event.target.value)}><option value="">Select an edge</option>{dependencies.map(item => <option key={item.edge_id} value={item.edge_id}>{item.edge_id} · {item.provider_id} → {item.consumer_id}</option>)}</select></label>
    <button type="button" className="button secondary small" aria-pressed={minimap} onClick={() => setMinimap(!minimap)}>Minimap</button>
    <button type="button" className="button secondary small" ref={expandButton} aria-label={expanded ? 'Close expanded graph' : 'Expand graph'} onClick={() => expanded ? closeExpanded() : setExpanded(true)}>{expanded ? <X size={16} /> : <Maximize2 size={16} />}{expanded ? 'Close' : 'Expand'}</button>
  </div>
  const details = edge && <div className="graph-edge-detail" role="status"><strong>{edge.edge_id} · {edge.provider_id} → {edge.consumer_id}</strong><span>{edge.contract_type} · {edge.strength} · {edge.evidence}</span><small>Provider → consumer: the consumer depends on the provider. Evidence provenance is not a probability of failure.</small></div>
  return <>
    {!expanded && toolbar}
    <div className="diagram" aria-label="Dependency graph">{expanded ? <p className="empty">Graph is open in the expanded view.</p> : scene}
      <div className="graph-key"><span><i /> Provider → consumer</span><span><i className="dotted" /> Uncertain edge</span></div>
    </div>
    {!expanded && details}
    {expanded && <dialog ref={modal} className="graph-modal" aria-label="Expanded dependency graph" onClose={closeExpanded}>
      {toolbar}<div className="diagram">{scene}</div>{details}<p className="scope-note">Provider → consumer · Dashed edges have uncertain declarations · Escape closes this view.</p>
    </dialog>}
  </>
}
