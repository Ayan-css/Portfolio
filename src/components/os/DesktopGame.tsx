import { asset } from '@/lib/asset'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { projects } from '@/lib/data'
import type { ProjectId } from '@/lib/types'
import type { WindowId } from '@/lib/windowMeta'
import type { Point, Snake } from '@/lib/snake'
import { usePip } from '@/hooks/usePip'
import { useSnake } from '@/hooks/useSnake'
import { useViewport } from '@/hooks/useViewport'
import { useWindows } from '@/hooks/useWindowManager'

const CELL = 18
const DOCK_H = 84

const TURNS: Record<string, Point> = {
  arrowleft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
  arrowright: { x: 1, y: 0 }, d: { x: 1, y: 0 },
  arrowup: { x: 0, y: -1 }, w: { x: 0, y: -1 },
  arrowdown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
}

interface Target {
  id: string
  live: boolean
  box: DOMRect
}

/**
 * The home screen is a game. The pellets are the projects, and eating one runs
 * it. Steer out through the doorway and the whole desktop becomes the board:
 * drive into an icon or a dock button and it opens.
 */
export function DesktopGame({ active, shown }: { active: boolean; shown: boolean }) {
  const { w: vw, h: vh } = useViewport()
  const { open } = useWindows()
  const { play } = usePip()
  const targets = useRef<Target[]>([])
  const lastHit = useRef<string | null>(null)
  const [outside, setOutside] = useState(false)

  const cols = Math.max(24, Math.floor(vw / CELL))
  const rows = Math.max(18, Math.floor(vh / CELL))
  const w = Math.min(32, cols - 12)
  const h = Math.min(22, rows - 14)
  const arena = {
    // Left of centre on wide screens, which leaves the player its four columns.
    x: Math.max(8, vw > 1180 ? Math.floor(cols * 0.36 - w / 2) : Math.floor((cols - w) / 2) + 2),
    y: Math.max(4, Math.floor((Math.floor((vh - DOCK_H) / CELL) - h) / 2)),
    w,
    h,
  }

  // Read from the page, so anything with the attribute is a target by itself.
  const measure = useCallback(() => {
    targets.current = [...document.querySelectorAll<HTMLElement>('[data-window-id], [data-live-id]')].map((el) => ({
      id: (el.dataset.liveId ?? el.dataset.windowId)!,
      live: Boolean(el.dataset.liveId),
      box: el.getBoundingClientRect(),
    }))
  }, [])

  const onStep = useCallback(
    (game: Snake) => {
      if (game.outside && targets.current.length === 0) measure()
      setOutside(game.outside)
      if (!game.outside) {
        targets.current = []
        lastHit.current = null
        return
      }
      const x = (game.body[0].x + 0.5) * CELL
      const y = (game.body[0].y + 0.5) * CELL
      const hit = targets.current.find(({ box }) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)
      // Coming back leaves the head parked on the icon, so wait until it has left.
      if (hit && lastHit.current !== hit.id) {
        lastHit.current = hit.id
        if (hit.live) play(hit.id as ProjectId)
        else open(hit.id as WindowId)
      } else if (!hit) lastHit.current = null
    },
    [measure, open, play],
  )

  const { canvas, game, turn, press, pause, sound, toggleSound } = useSnake({
    cols, rows, arena, door: true, cell: CELL, shown, onFound: play, onStep,
  })

  useEffect(() => {
    if (!active) {
      pause()
      return
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const el = document.activeElement
      if (el?.matches('input, textarea, iframe')) return
      const key = event.key.toLowerCase()
      const to = TURNS[key]
      if (to) {
        event.preventDefault()
        turn(to)
      } else if (key === 'p' || (key === ' ' && !el?.matches('button, a'))) {
        event.preventDefault()
        press()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, turn, press, pause])

  const { status, score, best, found } = game
  const left = arena.x * CELL
  const top = arena.y * CELL
  const width = w * CELL
  const height = h * CELL

  return (
    // Above the dock so the snake can cross it, but it never catches a click.
    <div className="pointer-events-none absolute inset-0 z-[45]" hidden={!shown}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`Snake. Score ${score}, ${found.size} of ${projects.length} projects found.`}
        style={{ width: cols * CELL, height: rows * CELL }}
      />

      <div className="term absolute flex items-center gap-4" style={{ left, top: top - 44, width }}>
        <Found found={found} />
        <span className="ml-auto tabular-nums">
          {score}
          {best > 0 && <span className="text-os-dim"> / best {best}</span>}
        </span>
        <button
          type="button"
          aria-label={sound ? 'Turn sound off' : 'Turn sound on'}
          onClick={toggleSound}
          className="pip-btn pointer-events-auto -mr-2"
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>

      {(status === 'paused' || status === 'over') && (
        <div className="term game-note" style={{ left, top, width, height }}>
          <p className="text-sub font-bold">{status === 'over' ? 'Game over' : 'Paused'}</p>
          <p className="mt-2">Press space to {status === 'over' ? 'play again' : 'carry on'}</p>
        </div>
      )}

      <p className="term absolute text-center" style={{ left, top: top + height + 14, width }}>
        {status === 'demo' ? (
          <span className="game-blink">Press an arrow key to play</span>
        ) : outside ? (
          'Drive into anything to open it'
        ) : found.size < projects.length ? (
          'Eat a project to run it'
        ) : (
          'All found. The gap on the left leads out'
        )}
      </p>
    </div>
  )
}

/** Three slots that fill in as the projects are eaten. */
export function Found({ found }: { found: Set<ProjectId> }) {
  return (
    <span className="flex gap-2" aria-hidden>
      {projects.map(({ id }) => (
        <img key={id} src={asset(`/icons/${id}.svg`)} alt="" width={26} height={26} className={found.has(id) ? '' : 'game-unfound'} />
      ))}
    </span>
  )
}
