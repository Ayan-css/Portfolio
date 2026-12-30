import { motion } from 'framer-motion'
import { useReducedMotion } from '@/hooks/useMediaQuery'

type NodeId = 'phone' | 'api' | 'pay' | 'store' | 'db' | 'agent' | 'printer'

interface Node {
  id: NodeId
  x: number
  y: number
  w: number
  h: number
  title: string
  sub: string
  color: string
}

const NODES: Node[] = [
  { id: 'phone', x: 8, y: 112, w: 118, h: 58, title: 'Phone', sub: 'browser, no app', color: '#bdb4ac' },
  { id: 'pay', x: 178, y: 14, w: 142, h: 52, title: 'Razorpay', sub: 'confirms payment', color: '#bdb4ac' },
  { id: 'api', x: 178, y: 112, w: 142, h: 58, title: 'Express API', sub: 'on Cloudflare Workers', color: '#bdb4ac' },
  { id: 'store', x: 178, y: 216, w: 142, h: 52, title: 'Cloudflare R2', sub: 'uploaded files', color: '#bdb4ac' },
  { id: 'db', x: 372, y: 112, w: 138, h: 58, title: 'Cloudflare D1', sub: 'orders, via Prisma', color: '#bdb4ac' },
  { id: 'agent', x: 560, y: 112, w: 150, h: 58, title: 'Print agent', sub: 'C# on the shop’s PC', color: '#bdb4ac' },
  { id: 'printer', x: 560, y: 216, w: 150, h: 52, title: 'Existing printer', sub: 'no new hardware', color: '#bdb4ac' },
]

interface Edge {
  d: string
  label: string
  lx: number
  ly: number
  dashed?: boolean
  /** Which state machine this edge belongs to — drives the decoupling highlight. */
  lane?: 'payment' | 'print'
}

const EDGES: Edge[] = [
  { d: 'M126 141 H178', label: '', lx: 152, ly: 133 },
  { d: 'M249 66 V112', label: 'paid', lx: 253, ly: 92, lane: 'payment' },
  { d: 'M249 216 V170', label: 'file', lx: 253, ly: 196 },
  { d: 'M320 141 H372', label: '', lx: 346, ly: 133 },
  { d: 'M510 141 H560', label: 'job', lx: 535, ly: 133, dashed: true, lane: 'print' },
  { d: 'M635 170 V216', label: 'print', lx: 641, ly: 196, lane: 'print' },
]

/** Which parts of the picture each decision is actually about. */
const FOCUS: Record<string, { nodes: NodeId[]; lanes: ('payment' | 'print')[] }> = {
  'decoupled-state': { nodes: ['pay', 'api', 'agent'], lanes: ['payment', 'print'] },
  'integer-paise': { nodes: ['db', 'api'], lanes: [] },
  'frozen-rate-card': { nodes: ['api', 'db'], lanes: [] },
}

export function ArchitectureDiagram({ selected }: { selected: string }) {
  const reduced = useReducedMotion()

  const focus = selected ? FOCUS[selected] : null
  const dim = (id: NodeId) => (focus ? (focus.nodes.includes(id) ? 1 : 0.4) : 1)
  const dimEdge = (edge: Edge) =>
    focus ? (edge.lane && focus.lanes.includes(edge.lane) ? 1 : 0.35) : 0.75


  return (
    <div>
      <div className="border-os-line bg-os-void/60 os-scroll overflow-x-auto rounded-lg border p-3">
        <svg viewBox="0 0 720 282" className="h-auto w-full min-w-[640px]" role="img"
          aria-label="PrintOK architecture: customer phone to Express API, with Razorpay webhooks driving payment state and a C# agent on the shop's PC driving print state.">
          <defs>
            <marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0 0 L8 4 L0 8 z" fill="#6b6462" />
            </marker>
          </defs>

          {EDGES.map((edge) => (
            <motion.g key={edge.d} animate={{ opacity: dimEdge(edge) }} transition={{ duration: reduced ? 0 : 0.18 }}>
              <path
                d={edge.d}
                fill="none"
                stroke={edge.lane === 'payment' ? '#bdb4ac' : edge.lane === 'print' ? '#bdb4ac' : '#6b6462'}
                strokeWidth="1.5"
                strokeDasharray={edge.dashed ? '4 4' : undefined}
                markerEnd="url(#arrow)"
              />
              <text x={edge.lx} y={edge.ly} className="chrome" fontSize="12" fill="#988f89">
                {edge.label}
              </text>
            </motion.g>
          ))}

          {NODES.map((node) => {
            const lit = focus?.nodes.includes(node.id) ?? false
            return (
              <motion.g key={node.id} animate={{ opacity: dim(node.id) }} transition={{ duration: reduced ? 0 : 0.18 }}>
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  rx="6"
                  fill="#1c1a1a"
                  stroke={lit ? '#e8a33d' : node.color}
                  strokeWidth={lit ? 1.8 : 1.1}
                  strokeOpacity={lit ? 1 : 0.55}
                />
                <text x={node.x + 11} y={node.y + 23} className="chrome" fontSize="14" fill="#f4efe8">
                  {node.title}
                </text>
                <text x={node.x + 11} y={node.y + 39} className="chrome" fontSize="12" fill={node.color}>
                  {node.sub}
                </text>
              </motion.g>
            )
          })}

          {/* Lane labels: the two state machines that must never merge. */}
          <text x="330" y="30" className="chrome" fontSize="12" fill="#bdb4ac" opacity={focus?.lanes.includes('payment') ? 1 : 0.5}>
            payment state
          </text>
          <text x="460" y="262" className="chrome" fontSize="12" fill="#bdb4ac" opacity={focus?.lanes.includes('print') ? 1 : 0.5}>
            print state
          </text>
        </svg>
      </div>
    </div>
  )
}
