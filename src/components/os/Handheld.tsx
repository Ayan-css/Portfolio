import { asset } from '@/lib/asset'
import { useMemo, useRef, useState } from 'react'
import { LogOut, Volume2, VolumeX } from 'lucide-react'
import { projects } from '@/lib/data'
import type { Project, ProjectId } from '@/lib/types'
import type { Point } from '@/lib/snake'
import { Bricks, GAMES, Paise, Plane, SnakeCabinet, type Cabinet, type GameId } from '@/lib/arcade'
import { usePip } from '@/hooks/usePip'
import { useCabinet } from '@/hooks/useCabinet'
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
 * cartridges. Reach one in a game to load it, or just tap it.
 */
interface Props {
  shown: boolean
  gameId: GameId
  onGame: (id: GameId) => void
  onLeave: () => void
}

export function Handheld({ shown, gameId, onGame, onLeave }: Props) {
  const { w: vw, h: vh } = useViewport()
  const { play } = usePip()
  const [loaded, setLoaded] = useState<Project | null>(null)
  const pad = useRef<HTMLDivElement>(null)
  const swipe = useRef<Point | null>(null)

  const cell = Math.floor((Math.min(vw, 520) - 24 - 40) / COLS)
  const rows = Math.max(9, Math.min(17, Math.floor((vh - 604) / cell)))

  const width = COLS * cell
  const height = rows * cell

  const cabinet = useMemo<Cabinet>(() => {
    if (gameId === 'bricks') return new Bricks(width, height)
    if (gameId === 'plane') return new Plane(width, height)
    if (gameId === 'paise') return new Paise(width, height)
    return new SnakeCabinet({ cols: COLS, rows, arena: { x: 0, y: 0, w: COLS, h: rows }, door: false }, cell)
  }, [gameId, width, height, rows, cell])

  const { canvas, push, release, press, pause, sound, toggleSound } = useCabinet({
    cabinet,
    width,
    height,
    shown,
    onFound: (id: ProjectId) => setLoaded(projects.find((p) => p.id === id) ?? null),
  })
  const { status, score, best, found } = cabinet
  const info = GAMES.find((g) => g.id === gameId)!
  const nextGame = () => onGame(GAMES[(GAMES.indexOf(info) + 1) % GAMES.length].id)
  const held = useRef('')

  /** Rolling across the pad counts once per direction, not once per pixel. */
  const turn = (to: Point) => {
    const key = `${to.x},${to.y}`
    if (held.current === key) return
    held.current = key
    push(to)
  }
  const letGo = () => {
    held.current = ''
    release()
  }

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

      <section className="handheld" aria-label={info.name}>
        <div
          className="handheld-screen"
          onPointerDown={(e) => {
            swipe.current = { x: e.clientX, y: e.clientY }
            if (gameId === 'plane') press()
            // A tap starts Bricks and serves the ball.
            if (gameId === 'bricks') push({ x: 0, y: -1 })
          }}
          onPointerMove={(e) => {
            if (!swipe.current) return
            if (cabinet.aim) {
              const box = canvas.current!.getBoundingClientRect()
              cabinet.aim((e.clientX - box.left) / box.width)
              return
            }
            const dx = e.clientX - swipe.current.x
            const dy = e.clientY - swipe.current.y
            if (gameId === 'plane' || Math.max(Math.abs(dx), Math.abs(dy)) < 22) return
            push(Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) })
            // One swipe is one move in Paise. Snake can keep turning.
            swipe.current = gameId === 'paise' ? null : { x: e.clientX, y: e.clientY }
          }}
          onPointerUp={() => (swipe.current = null)}
          onPointerCancel={() => (swipe.current = null)}
        >
          <div className="term flex h-10 items-center justify-between px-1">
            {gameId === 'paise' ? <span>{info.name}</span> : <Found found={found} />}
            <span className="tabular-nums">
              {score}
              {best > 0 && <span className="text-os-dim"> / best {best}</span>}
            </span>
          </div>
          <div className="relative mx-auto" style={{ width, height }}>
            <canvas
              ref={canvas}
              role="img"
              aria-label={`${info.name}. Score ${score}, ${found.size} of ${projects.length} projects found.`}
              style={{ width, height }}
            />
            {(status === 'paused' || status === 'over') && (
              <div className="term game-note inset-0">
                <p className="text-sub font-bold">{status === 'over' ? 'Game over' : 'Paused'}</p>
                <p className="mt-1">Press {status === 'paused' && gameId !== 'snake' && gameId !== 'paise' ? 'Pause' : 'A'}</p>
              </div>
            )}
          </div>
          <p className="term flex h-9 items-end justify-center" aria-live="polite">
            {status === 'demo' ? (
              <span className="game-blink">{info.name}: press A</span>
            ) : loaded ? (
              `${loaded.name} loaded. Press B`
            ) : (
              info.touch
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
            onPointerUp={letGo}
            onPointerCancel={letGo}
          >
            {PAD.map(({ label, to, at }) => (
              <button
                key={at}
                type="button"
                aria-label={label}
                className={`dpad-${at}`}
                // Pointers are handled by the pad; this is for keyboards and switches.
                onClick={(e) => {
                  if (e.detail !== 0) return
                  push(to)
                  release()
                }}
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
              <button type="button" aria-label={`A, ${status === 'playing' ? info.action.toLowerCase() : 'play'}`} onPointerDown={press} onClick={(e) => e.detail === 0 && press()}>
                A
              </button>
              {status === 'playing' ? info.action : 'Play'}
            </span>
          </div>
        </div>
        <div className="pills">
          <button type="button" onClick={nextGame}>
            Next game
          </button>
          <button type="button" onClick={pause} disabled={status !== 'playing' && status !== 'paused'}>
            Pause
          </button>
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
