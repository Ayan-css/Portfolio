import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { projects } from '@/lib/data'
import { asset } from '@/lib/asset'
import { Bricks, GAMES, Paise, Plane, SnakeCabinet, type Cabinet, type GameId } from '@/lib/arcade'
import type { ProjectId } from '@/lib/types'
import type { WindowId } from '@/lib/windowMeta'
import type { Point, Snake } from '@/lib/snake'
import { usePip } from '@/hooks/usePip'
import { useCabinet } from '@/hooks/useCabinet'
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

interface Props {
  active: boolean
  shown: boolean
  gameId: GameId
  onGame: (id: GameId) => void
}

/**
 * The home screen is an arcade. In every game the projects are the prizes, and
 * reaching one runs it. Snake goes further: steer out through the doorway and
 * the whole desktop becomes the board.
 */
export function DesktopGame({ active, shown, gameId, onGame }: Props) {
  const { w: vw, h: vh } = useViewport()
  const { open } = useWindows()
  const { play } = usePip()
  const targets = useRef<Target[]>([])
  const lastHit = useRef<string | null>(null)
  const [outside, setOutside] = useState(false)

  const cols = Math.max(24, Math.floor(vw / CELL))
  const rows = Math.max(18, Math.floor(vh / CELL))
  const w = Math.min(32, cols - 12)
  const h = Math.min(22, rows - 15)
  // Left of centre on wide screens, which leaves the player its four columns.
  const x = Math.max(8, vw > 1180 ? Math.floor(cols * 0.36 - w / 2) : Math.floor((cols - w) / 2) + 2)
  const y = Math.max(5, Math.floor((Math.floor((vh - DOCK_H) / CELL) - h) / 2))
  const width = w * CELL
  const height = h * CELL
  const left = x * CELL
  const top = y * CELL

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
      const px = (game.body[0].x + 0.5) * CELL
      const py = (game.body[0].y + 0.5) * CELL
      const hit = targets.current.find(({ box }) => px >= box.left && px <= box.right && py >= box.top && py <= box.bottom)
      // Coming back leaves the head parked on the icon, so wait until it has left.
      if (hit && lastHit.current !== hit.id) {
        lastHit.current = hit.id
        if (hit.live) play(hit.id as ProjectId)
        else open(hit.id as WindowId)
      } else if (!hit) lastHit.current = null
    },
    [measure, open, play],
  )

  const cabinet = useMemo<Cabinet>(() => {
    if (gameId === 'bricks') return new Bricks(width, height)
    if (gameId === 'plane') return new Plane(width, height)
    if (gameId === 'paise') return new Paise(width, height)
    return new SnakeCabinet({ cols, rows, arena: { x, y, w, h }, door: true }, CELL, onStep)
  }, [gameId, cols, rows, x, y, w, h, width, height, onStep])

  const roams = gameId === 'snake'
  const { canvas, push, release, press, pause, halt, sound, toggleSound } = useCabinet({
    cabinet,
    width: roams ? cols * CELL : width,
    height: roams ? rows * CELL : height,
    shown,
    onFound: play,
  })

  useEffect(() => {
    if (!active) {
      halt()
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
        if (!event.repeat) push(to)
      } else if (key === 'p') {
        event.preventDefault()
        pause()
      } else if (key === ' ' && !el?.matches('button, a')) {
        event.preventDefault()
        if (!event.repeat) press()
      }
    }
    const onUp = (event: KeyboardEvent) => {
      if (TURNS[event.key.toLowerCase()]) release()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onUp)
    }
  }, [active, push, release, press, pause, halt])

  const { status, score, best, found } = cabinet
  const info = GAMES.find((g) => g.id === gameId)!

  return (
    // Above the dock so the snake can cross it, but it never catches a click.
    <div className="pointer-events-none absolute inset-0 z-[45]" hidden={!shown}>
      <canvas
        key={roams ? 'desktop' : 'arena'}
        ref={canvas}
        role="img"
        aria-label={`${info.name}. Score ${score}, ${found.size} of ${projects.length} projects found.`}
        className={roams ? '' : 'game-frame'}
        style={roams ? { width: cols * CELL, height: rows * CELL } : { position: 'absolute', left, top, width, height }}
      />

      <div className="absolute flex items-end" style={{ left, top: top - 52, width }}>
        <div className="game-tabs pointer-events-auto" role="group" aria-label="Choose a game">
          {GAMES.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={g.id === gameId}
              // Give the keys back to the game straight away.
              onClick={(event) => {
                event.currentTarget.blur()
                onGame(g.id)
              }}
            >
              {g.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-label={sound ? 'Turn sound off' : 'Turn sound on'}
          onClick={(event) => {
            event.currentTarget.blur()
            toggleSound()
          }}
          className="pip-btn pointer-events-auto -mr-2 mb-1 ml-auto"
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>

      {(status === 'paused' || status === 'over') && (
        <div className="term game-note" style={{ left, top, width, height }}>
          <p className="text-sub font-bold">{status === 'over' ? 'Game over' : 'Paused'}</p>
          <p className="mt-2">
            Press {status === 'paused' && gameId !== 'snake' && gameId !== 'paise' ? 'P' : 'space'} to{' '}
            {status === 'over' ? 'play again' : 'carry on'}
          </p>
        </div>
      )}

      <div className="term absolute flex items-center gap-4" style={{ left, top: top + height + 12, width }}>
        {gameId !== 'paise' && <Found found={found} />}
        <p className="min-w-0 flex-1 truncate">
          {status === 'demo' ? (
            <span className="game-blink">Press an arrow key to play</span>
          ) : roams && outside ? (
            'Drive into anything to open it'
          ) : roams && found.size === projects.length ? (
            'The gap on the left leads out'
          ) : (
            info.keys
          )}
        </p>
        <span className="tabular-nums">
          {score}
          {best > 0 && <span className="text-os-dim"> / best {best}</span>}
        </span>
      </div>
    </div>
  )
}

/** Three slots that fill in as the projects are reached. */
export function Found({ found }: { found: Set<ProjectId> }) {
  return (
    <span className="flex shrink-0 gap-2" aria-hidden>
      {projects.map(({ id }) => (
        <img key={id} src={asset(`/icons/${id}.svg`)} alt="" width={26} height={26} className={found.has(id) ? '' : 'game-unfound'} />
      ))}
    </span>
  )
}
