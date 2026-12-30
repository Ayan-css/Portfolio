import { useEffect, useRef } from 'react'
import { profile } from '@/lib/data'
import { draw, loadPellets, Snake } from '@/lib/snake'
import { drawLcd, LCD } from '@/lib/lcd'

const FLY = 1.15
const CLICK = 1.55
const DONE = 3.9
const LAYERS = 12

const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const land = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2

/**
 * The console again, built from stacked page elements for browsers where 3D is
 * blocked. Same entrance; then, with no desk to fly over, it stays beside the
 * headline and plays snake.
 */
export function FlatConsole({
  boots,
  still,
  skipped,
  onBooted,
}: {
  boots: boolean
  still: boolean
  skipped: React.RefObject<boolean>
  onBooted: () => void
}) {
  const place = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const cart = useRef<HTMLDivElement>(null)
  const lcd = useRef<HTMLCanvasElement>(null)
  const done = useRef(onBooted)
  done.current = onBooted

  useEffect(() => {
    const ctx = lcd.current?.getContext('2d')
    if (!ctx || !place.current || !body.current || !cart.current) return
    loadPellets()
    const game = new Snake({ cols: 18, rows: 16, arena: { x: 0, y: 0, w: 18, h: 16 }, door: false })
    const spot = place.current
    const box = body.current
    const chip = cart.current
    let raf = 0
    let t = boots && !still ? 0 : DONE
    let last = performance.now()
    let owed = 0
    let told = false

    const frame = (now: number) => {
      const ms = Math.min(100, now - last)
      last = now
      t += ms / 1000
      if (skipped.current && t < DONE) t = DONE
      const turn = land(span(t, 0, FLY))
      const rise = 1 - (1 - span(t, 0, FLY)) ** 3
      const drop = span(t, FLY - 0.15, CLICK) ** 3
      const knock = Math.sin(span(t, CLICK, CLICK + 0.3) * Math.PI) * 14
      const sway = still ? 0 : Math.sin(t * 1.5)
      box.style.transform = `translate3d(0, ${mix(900, 0, rise) + knock + sway * 5}px, 0) rotateX(${mix(-70, -5, turn)}deg) rotateY(${mix(-260, -22, turn) + sway * 4}deg) rotateZ(${mix(-30, -3, turn)}deg)`
      chip.style.transform = `translate3d(-50%, ${mix(-260, 0, drop)}px, 0) rotateY(${(1 - drop) * 40}deg)`

      if (t < DONE) drawLcd(ctx, t)
      else {
        if (!told) {
          told = true
          spot.dataset.parked = ''
          done.current()
        }
        owed += ms
        while (owed > game.pace && !still) {
          owed -= game.pace
          game.step()
        }
        draw(ctx, game, 8, now, [])
      }
      if (!still || t < DONE + 0.5) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      delete spot.dataset.parked
    }
  }, [boots, still, skipped])

  return (
    <div ref={place} className="flat" aria-hidden>
      <div ref={body} className="flat-body">
        <div ref={cart} className="flat-cart">
          <span>{profile.short.split(' ')[0]}OS</span>
        </div>
        {/* Thickness: a stack of the same outline, a few pixels apart. */}
        {Array.from({ length: LAYERS }, (_, i) => (
          <i key={i} style={{ transform: `translateZ(${(i - LAYERS) * 4}px)` }} />
        ))}
        <div className="flat-face">
          <div className="flat-glass">
            <canvas ref={lcd} width={LCD.w} height={LCD.h} />
          </div>
          <b className="flat-pad" />
          <b className="flat-b" />
          <b className="flat-a" />
        </div>
      </div>
    </div>
  )
}
