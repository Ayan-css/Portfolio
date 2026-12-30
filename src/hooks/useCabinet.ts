import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { Cabinet } from '@/lib/arcade'
import { beep, loadPellets, type Point } from '@/lib/snake'
import { useReducedMotion } from './useMediaQuery'
import type { ProjectId } from '@/lib/types'

interface Options {
  cabinet: Cabinet
  width: number
  height: number
  /** False while something covers the game. It keeps its place and waits. */
  shown: boolean
  onFound: (id: ProjectId) => void
}

/** Runs any game on a canvas. React re-renders only when the score or state changes. */
export function useCabinet({ cabinet, width, height, shown, onFound }: Options) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const [sound, setSound] = useState(false)
  const latest = useRef({ onFound, sound })
  latest.current = { onFound, sound }

  const still = useReducedMotion()

  useEffect(loadPellets, [])

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext('2d')
    if (!el || !ctx) return
    if (!shown) {
      cabinet.pause()
      redraw()
      return
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    el.width = width * dpr
    el.height = height * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    let raf = 0
    let last = performance.now()
    let was = `${cabinet.status}${cabinet.score}`

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const ms = Math.min(200, now - last)
      last = now
      if (!(still && cabinet.status === 'demo')) {
        const { found, scored, died } = cabinet.tick(ms)
        if (latest.current.sound && (found || scored || died)) beep(died ? 'over' : found ? 'found' : 'eat')
        if (found) latest.current.onFound(found)
      }
      cabinet.draw(ctx, now)
      const is = `${cabinet.status}${cabinet.score}`
      if (is !== was) {
        was = is
        redraw()
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [cabinet, width, height, shown, still])

  const push = useCallback((to: Point) => cabinet.push(to), [cabinet])
  const release = useCallback(() => cabinet.release(), [cabinet])
  const press = useCallback(() => cabinet.press(), [cabinet])
  const pause = useCallback(() => {
    if (cabinet.status === 'paused') cabinet.press()
    else cabinet.pause()
  }, [cabinet])
  const halt = useCallback(() => cabinet.pause(), [cabinet])

  return { canvas, push, release, press, pause, halt, sound, toggleSound: () => setSound((s) => !s) }
}
