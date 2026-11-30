import { ArrowUpRight, GitBranch } from 'lucide-react'
export function Brand() {
  return <a className="product-brand" href="#home" aria-label="BlastRadius home"><span className="product-symbol" aria-hidden="true"><GitBranch size={23} strokeWidth={2.3} /></span>BlastRadius</a>
}
export function NetworkArt({ compact = false }: { compact?: boolean }) {
  const nodes = compact ? [[80, 145], [320, 60], [320, 230], [560, 60], [560, 230]] : [[80, 150], [310, 65], [310, 235], [540, 150], [770, 65], [770, 235], [1000, 65], [1000, 235]]
  const links = compact ? [[0, 1], [0, 2], [1, 3], [2, 4]] : [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5], [4, 6], [5, 7]]
  return <div className={`network-art ${compact ? 'compact' : ''}`} aria-hidden="true"><svg viewBox={`0 0 ${compact ? 640 : 1080} 300`} fill="none">
    {links.map(([a, b], i) => <path key={i} d={`M${nodes[a][0]} ${nodes[a][1]} C${(nodes[a][0] + nodes[b][0]) / 2} ${nodes[a][1]}, ${(nodes[a][0] + nodes[b][0]) / 2} ${nodes[b][1]}, ${nodes[b][0]} ${nodes[b][1]}`} stroke="currentColor" strokeWidth="1.4" />)}
    {nodes.map(([x, y], i) => <g key={i} className="network-point"><rect x={x - 39} y={y - 20} width="78" height="40" rx="5" fill={i === 0 || i === 3 ? 'var(--lime)' : 'var(--paper)'} stroke="currentColor" strokeWidth="1.2" /><circle cx={x} cy={y} r="4" fill="currentColor" /></g>)}
  </svg></div>
}
export function SiteFooter() { return <footer className="product-footer"><Brand /><p>Built for understanding change.</p><a href="#home">Home</a><a href="#login">Log in <ArrowUpRight size={14} /></a></footer> }
