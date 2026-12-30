import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { beep, burst, draw, loadPellets, pelletColor, Snake, type Point, type Spark } from '@/lib/snake'
import type { ProjectId } from '@/lib/types'

interface Options {
  cols: number
  rows: number
  arena: { x: number; y: number; w: number; h: number }
  door: boolean
  cell: number
  /** False while something covers the game. It keeps its place and waits. */
  shown: boolean
  onFound: (id: ProjectId) => void
  /** Runs after every step, for the desktop's drive-into-an-icon trick. */
  onStep?: (game: Snake) => void
}

/** Runs a game on a canvas. React re-renders only when the score or state changes. */
export function useSnake({ cols, rows, arena, door, cell, shown, onFound, onStep }: Options) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const [sound, setSound] = useState(false)
  const latest = useRef({ onFound, onStep, sound })
  latest.current = { onFound, onStep, sound }

  const { x, y, w, h } = arena
  const game = useMemo(
    () => new Snake({ cols, rows, arena: { x, y, w, h }, door }),
    [cols, rows, x, y, w, h, door],
  )

  useEffect(loadPellets, [])

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    if (!shown) {
      game.pause()
      redraw()
      return
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    el.width = cols * cell * dpr
    el.height = rows * cell * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let sparks: Spark[] = []
    let raf = 0
    let last = performance.now()
    let owed = 0

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(200, now - last)
      last = now
      const moving = game.status === 'playing' || (game.status === 'demo' && !still)
      owed = moving ? owed + dt : 0
      while (owed >= game.pace && (game.status === 'playing' || game.status === 'demo')) {
        owed -= game.pace
        const { ate, died } = game.step()
        if (ate) {
          if (!still) sparks = sparks.concat(burst(game.body[0], cell, pelletColor(ate)))
          if (latest.current.sound) beep(ate === 'page' ? 'eat' : 'found')
          if (ate !== 'page') latest.current.onFound(ate)
        }
        if (died && latest.current.sound) beep('over')
        if (ate || died) redraw()
        latest.current.onStep?.(game)
      }
      sparks = sparks.filter((s) => {
        s.life -= dt / 1000
        s.x += (s.vx * dt) / 1000
        s.y += (s.vy * dt) / 1000
        return s.life > 0
      })
      draw(ctx, game, cell, now, sparks)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [game, cols, rows, cell, shown])

  const turn = useCallback(
    (to: Point) => {
      const was = game.status
      game.turn(to)
      if (was !== game.status) redraw()
    },
    [game],
  )
  const press = useCallback(() => {
    game.press()
    redraw()
  }, [game])
  const pause = useCallback(() => {
    game.pause()
    redraw()
  }, [game])

  return { canvas, game, turn, press, pause, sound, toggleSound: () => setSound((s) => !s), refresh: redraw }
}
