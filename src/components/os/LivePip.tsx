import { useEffect, useRef, useState } from 'react'
import { animate, motion, useDragControls, useMotionValue } from 'framer-motion'
import { ArrowUpRight, Maximize2, Minimize2, X } from 'lucide-react'
import { projects } from '@/lib/data'
import { asset } from '@/lib/asset'
import { columns } from '@/lib/grid'
import type { Project } from '@/lib/types'
import { usePip } from '@/hooks/usePip'
import { useViewport } from '@/hooks/useViewport'
import { useIsMobile, useReducedMotion } from '@/hooks/useMediaQuery'

const BAR = 48
const DOCK = 92

/**
 * Picture-in-picture for real projects. The frame holds the running site, laid
 * out at its natural width and scaled down, so the small view is the whole
 * thing in miniature. Enlarging keeps the same frame, so nothing reloads.
 */
export function LivePip() {
  const { id } = usePip()
  const project = projects.find((p) => p.id === id)
  return project ? <Player key={project.id} project={project} /> : null
}

function Player({ project }: { project: Project }) {
  const { large, setLarge, stop, play } = usePip()
  const { w: vw, h: vh } = useViewport()
  const isMobile = useIsMobile()
  const reduced = useReducedMotion()
  const controls = useDragControls()
  const [corner, setCorner] = useState({ right: true, bottom: true })
  const [dragging, setDragging] = useState(false)
  const source = useSource(project)

  const phone = isMobile || project.live.view === 'phone'
  const grid = columns(vw)
  const floor = vh - (isMobile ? 104 : DOCK)

  let w: number
  let h: number
  if (large) {
    w = isMobile ? vw : phone ? 412 : Math.min(grid.w(12), 1320)
    h = isMobile ? floor : Math.min(vh - 48, phone ? 860 : 900)
  } else {
    w = isMobile ? grid.w(6) : phone ? Math.max(grid.w(2), 232) : Math.max(grid.w(4), 340)
    h = BAR + Math.round(w * (phone ? (isMobile ? 1.35 : 1.85) : 0.66))
  }

  const edge = isMobile ? 12 : grid.margin
  const at = large
    ? { x: Math.round((vw - w) / 2), y: isMobile ? 0 : Math.round((vh - h) / 2) }
    : {
        x: corner.right ? vw - w - edge : edge,
        y: corner.bottom ? floor - h : isMobile ? 12 : 24,
      }

  const x = useMotionValue(at.x)
  const y = useMotionValue(at.y)
  useEffect(() => {
    if (dragging) return
    const how = reduced ? { duration: 0 } : { type: 'spring' as const, stiffness: 320, damping: 34 }
    const a = animate(x, at.x, how)
    const b = animate(y, at.y, how)
    return () => {
      a.stop()
      b.stop()
    }
  }, [at.x, at.y, dragging, reduced, x, y])

  // Natural layout width of the site inside. Full size when enlarged.
  const natural = large ? w : phone ? 390 : 1080
  const scale = w / natural

  const label = source.kind === 'still' ? 'Picture of the live site' : project.live.preview ? 'Interactive preview' : 'Live'

  return (
    <motion.section
      aria-label={`${project.name} player`}
      drag={!large}
      dragListener={false}
      dragControls={controls}
      dragMomentum={false}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => {
        setCorner({ right: x.get() + w / 2 > vw / 2, bottom: y.get() + h / 2 > vh / 2 })
        setDragging(false)
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        if (large) setLarge(false)
        else stop()
      }}
      style={{ x, y, zIndex: large ? 60 : 46, '--pip': project.color } as never}
      initial={reduced ? { width: w, height: h } : { width: w, height: h, opacity: 0, scale: 0.86 }}
      animate={{ width: w, height: h, opacity: 1, scale: 1 }}
      transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 34 }}
      className="pip"
    >
      <header
        className="pip-bar"
        style={{ cursor: large ? undefined : dragging ? 'grabbing' : 'grab' }}
        onPointerDown={(event) => !large && controls.start(event)}
      >
        <h2 className="min-w-0 flex-1 truncate font-semibold">
          {project.name}
          {(!isMobile || large) && <span className="text-os-dim ml-2.5 font-normal">{label}</span>}
        </h2>
        {large && !phone && (
          <div className="mr-2 flex">
            {projects
              .filter((p) => p.id !== project.id)
              .map((p) => (
                <button key={p.id} type="button" className="pip-swap" onClick={() => play(p.id, true)}>
                  {p.name}
                </button>
              ))}
          </div>
        )}
        {project.url && (!isMobile || large) && (
          <a
            href={project.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${project.name} in a new tab`}
            title="Open in a new tab"
            className="pip-btn"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <ArrowUpRight size={18} />
          </a>
        )}
        <PipButton label={large ? 'Shrink' : 'Enlarge'} onClick={() => setLarge(!large)}>
          {large ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </PipButton>
        <PipButton label="Close player" onClick={stop}>
          <X size={18} />
        </PipButton>
      </header>

      <div className="pip-view">
        <div
          style={{
            width: natural,
            height: (h - BAR) / scale,
            transform: `scale(${scale})`,
            transformOrigin: '0 0',
            pointerEvents: dragging ? 'none' : undefined,
          }}
        >
          {source.kind === 'frame' && (
            <iframe
              src={asset(project.live.src)}
              title={`${project.name}, running`}
              className="h-full w-full"
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            />
          )}
          {source.kind === 'still' && (
            <div className="os-scroll h-full overflow-y-auto overscroll-contain" tabIndex={0} role="region" aria-label={`Picture of ${project.name}`}>
              <img src={asset(project.live.still!)} alt={project.live.stillAlt} className="block w-full" />
            </div>
          )}
        </div>
        {/* Too small to use by thumb, so on a phone the miniature is one button. */}
        {isMobile && !large && (
          <button type="button" className="absolute inset-0" aria-label={`Enlarge ${project.name}`} onClick={() => setLarge(true)} />
        )}
      </div>
    </motion.section>
  )
}

function PipButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      onPointerDown={(event) => event.stopPropagation()}
      className="pip-btn"
    >
      {children}
    </button>
  )
}

type Source = { kind: 'checking' | 'frame' | 'still' }

/**
 * Most projects can simply be framed. PrintOK decides for itself which sites
 * may show it, so ask first and fall back to a picture instead of a blank box.
 */
function useSource(project: Project): Source {
  const [source, setSource] = useState<Source>({ kind: project.live.still ? 'checking' : 'frame' })
  const asked = useRef(false)

  useEffect(() => {
    if (!project.live.still || asked.current) return
    asked.current = true
    fetch('/api/embeddable')
      .then((res) => (res.ok ? (res.json() as Promise<{ ok: boolean }>) : { ok: false }))
      .catch(() => ({ ok: false }))
      .then(({ ok }) => setSource({ kind: ok ? 'frame' : 'still' }))
  }, [project])

  return source
}
