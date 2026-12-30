import { asset } from '@/lib/asset'
import { useRef, useState } from 'react'
import { LogOut, Volume2, VolumeX } from 'lucide-react'
import { projects } from '@/lib/data'
import type { Project, ProjectId } from '@/lib/types'
import type { Point } from '@/lib/snake'
import { usePip } from '@/hooks/usePip'
import { useSnake } from '@/hooks/useSnake'
import { useViewport } from '@/hooks/useViewport'
import { Found } from './DesktopGame'

const COLS = 18
const PAD: { label: string; to: Point; at: string }[] = [
  { label: 'Up', to: { x: 0, y: -1 }, at: 'up' },
  { label: 'Left', to: { x: -1, y: 0 }, at: 'left' },
  { label: 'Right', to: { x: 1, y: 0 }, at: 'right' },
  { label: 'Down', to: { x: 0, y: 1 }, at: 'down' },
]

/**
 * The phone's home screen is a handheld console, and the projects are its
 * cartridges. Eat one in the game to load it, or just tap it.
 */
export function Handheld({ shown, onLeave }: { shown: boolean; onLeave: () => void }) {
  const { w: vw, h: vh } = useViewport()
  const { play } = usePip()
  const [loaded, setLoaded] = useState<Project | null>(null)
  const pad = useRef<HTMLDivElement>(null)
  const swipe = useRef<Point | null>(null)

  const cell = Math.floor((Math.min(vw, 520) - 24 - 40) / COLS)
  const rows = Math.max(9, Math.min(17, Math.floor((vh - 560) / cell)))

  const { canvas, game, turn, press, sound, toggleSound } = useSnake({
    cols: COLS,
    rows,
    arena: { x: 0, y: 0, w: COLS, h: rows },
    door: false,
    cell,
    shown,
    onFound: (id: ProjectId) => setLoaded(projects.find((p) => p.id === id) ?? null),
  })
  const { status, score, best, found } = game

  /** One thumb can roll around the pad without lifting. */
  const roll = (event: React.PointerEvent) => {
    const box = pad.current!.getBoundingClientRect()
    const dx = event.clientX - box.left - box.width / 2
    const dy = event.clientY - box.top - box.height / 2
    if (Math.hypot(dx, dy) < 14) return
    turn(Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) })
  }

  return (
    <div className="handheld-wrap os-scroll">
      <div className="handheld-top">
        <button type="button" onClick={onLeave} className="flex min-h-11 items-center gap-2 font-semibold">
          <LogOut size={17} strokeWidth={1.8} />
          Leave
        </button>
        <button type="button" aria-label={sound ? 'Turn sound off' : 'Turn sound on'} onClick={toggleSound} className="pip-btn">
          {sound ? <Volume2 size={19} /> : <VolumeX size={19} />}
        </button>
      </div>

      <section className="handheld" aria-label="Snake">
        <div
          className="handheld-screen"
          onPointerDown={(e) => (swipe.current = { x: e.clientX, y: e.clientY })}
          onPointerMove={(e) => {
            if (!swipe.current) return
            const dx = e.clientX - swipe.current.x
            const dy = e.clientY - swipe.current.y
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return
            turn(Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) })
            swipe.current = { x: e.clientX, y: e.clientY }
          }}
          onPointerUp={() => (swipe.current = null)}
          onPointerCancel={() => (swipe.current = null)}
        >
          <div className="term flex h-10 items-center justify-between px-1">
            <Found found={found} />
            <span className="tabular-nums">
              {score}
              {best > 0 && <span className="text-os-dim"> / best {best}</span>}
            </span>
          </div>
          <div className="relative mx-auto" style={{ width: COLS * cell, height: rows * cell }}>
            <canvas
              ref={canvas}
              role="img"
              aria-label={`Score ${score}, ${found.size} of ${projects.length} projects found.`}
              style={{ width: COLS * cell, height: rows * cell }}
            />
            {(status === 'paused' || status === 'over') && (
              <div className="term game-note inset-0">
                <p className="text-sub font-bold">{status === 'over' ? 'Game over' : 'Paused'}</p>
                <p className="mt-1">Press A</p>
              </div>
            )}
          </div>
          <p className="term flex h-9 items-end justify-center" aria-live="polite">
            {status === 'demo' ? (
              <span className="game-blink">Press A to play</span>
            ) : loaded ? (
              `${loaded.name} loaded. Press B`
            ) : (
              'Eat a project to load it'
            )}
          </p>
        </div>

        <div className="handheld-controls">
          <div
            ref={pad}
            className="dpad"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              roll(e)
            }}
            onPointerMove={(e) => e.buttons > 0 && roll(e)}
          >
            {PAD.map(({ label, to, at }) => (
              <button
                key={at}
                type="button"
                aria-label={label}
                className={`dpad-${at}`}
                // Pointers are handled by the pad; this is for keyboards and switches.
                onClick={(e) => e.detail === 0 && turn(to)}
              />
            ))}
          </div>
          <div className="ab">
            <span>
              <button type="button" aria-label="B, run project" disabled={!loaded} onClick={() => loaded && play(loaded.id, true)}>
                B
              </button>
              Run
            </span>
            <span>
              <button type="button" aria-label={status === 'playing' ? 'A, pause' : 'A, play'} onClick={press}>
                A
              </button>
              {status === 'playing' ? 'Pause' : 'Play'}
            </span>
          </div>
        </div>
      </section>

      <ul className="carts" aria-label="Projects">
        {projects.map((project) => (
          <li key={project.id}>
            <button
              type="button"
              onClick={() => play(project.id, true)}
              className="cart"
              data-loaded={loaded?.id === project.id || undefined}
              style={{ '--cart': project.color } as React.CSSProperties}
            >
              <img src={asset(`/icons/${project.id}.svg`)} alt="" width={34} height={34} />
              {project.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
