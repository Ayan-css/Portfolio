import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { animate, motion, useMotionValueEvent, useScroll, useTransform } from 'framer-motion'
import type { Stage } from '@/three/Stage'
import { profile } from '@/lib/data'
import { useReducedMotion } from '@/hooks/useMediaQuery'
import { AyanOS } from '@/AyanOS'
import { deviceIsStill, setMotion } from '@/lib/motion'
import { FlatConsole } from './FlatConsole'
import { EnterButton } from './EnterButton'

const DIVE_S = 3.2

const startsInside = () =>
  typeof window !== 'undefined' && window.location.hash.startsWith('#os')

/**
 * One continuous move. Scrolling feeds the page out of the printer, carries the
 * camera over it and into the monitor, and at the end AyanOS is around you.
 */
export function Journey() {
  const reduced = useReducedMotion()
  const track = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Stage | null>(null)
  const [lit, setLit] = useState(false)
  const [inside, setInside] = useState(startsInside)
  const [near, setNear] = useState(startsInside)
  /** The console is on screen and the page waits behind it. */
  const [booting, setBooting] = useState(true)
  /** 3D is blocked in this browser, so the flat console stands in. */
  const [flat, setFlat] = useState(false)
  const skipped = useRef(false)
  const leaving = useRef(false)

  const { scrollYProgress: p } = useScroll({ target: track, offset: ['start start', 'end end'] })

  // Every range runs from 0 to 1. Browsers drive these with a scroll timeline, and
  // one that stops short drifts back to its unstyled value afterwards.
  const heroFade = useTransform(p, [0, 0.03, 0.17, 1], [1, 1, 0, 0])
  const heroShift = useTransform(p, [0, 0.17, 1], [0, -70, -70])
  const beatFade = useTransform(p, [0, 0.32, 0.42, 0.56, 0.65, 1], [0, 0, 1, 1, 0, 0])
  const beatShift = useTransform(p, [0, 0.32, 0.44, 0.56, 0.68, 1], [50, 50, 0, 0, -50, -50])
  const osFade = useTransform(p, [0, 0.93, 0.995, 1], [0, 0, 1, 1])

  // Without 3D, scrolling goes into the console instead of the monitor.
  const flatFade = useTransform(p, [0, 0.6, 0.9, 1], [1, 1, 0, 0])
  const flatScale = useTransform(p, [0, 1], [1, 3.2])

  // Most people never see this: only those whose device asks for stillness.
  const [offersMotion] = useState(deviceIsStill)

  useMotionValueEvent(p, 'change', (v) => {
    stage.current?.setProgress(v)
    if (v > 0.55) setNear(true)
    if (v < 0.9) leaving.current = false
    if (v >= 0.995 && !leaving.current) setInside(true)
  })

  // The 3D arrives after the words, so the headline never waits for it.
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    let gone = false
    let teardown = () => {}
    const boots = !reduced
    skipped.current = false
    setBooting(boots)

    void Promise.all([
      import('@/three/Stage'),
      document.fonts.load('800 100px "Archivo Variable"').catch(() => []),
    ])
      .then(([{ Stage }]) => {
        if (gone) return
        const s = new Stage(el, reduced)
        stage.current = s
        if (boots) s.boot(() => setBooting(false))
        const box = el.parentElement!
        const fit = () => s.resize(box.clientWidth, box.clientHeight)
        const watch = new ResizeObserver(fit)
        watch.observe(box)
        // Position first, so arriving by link starts there instead of flying in.
        s.setProgress(startsInside() ? 1 : p.get())
        fit()
        s.start()
        setLit(true)

        const onMove = (event: PointerEvent) => {
          if (event.pointerType !== 'mouse') return
          s.setPointer((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1)
        }
        const onVisible = () => (document.hidden ? s.stop() : s.start())
        window.addEventListener('pointermove', onMove)
        document.addEventListener('visibilitychange', onVisible)
        teardown = () => {
          watch.disconnect()
          window.removeEventListener('pointermove', onMove)
          document.removeEventListener('visibilitychange', onVisible)
          s.dispose()
          stage.current = null
        }
      })
      // No WebGL: the page still reads and works, on a plain background.
      .catch((error: unknown) => {
        console.warn('3D scene unavailable', error)
        if (gone) return
        if (startsInside()) setBooting(false)
        else setFlat(true)
      })

    return () => {
      gone = true
      teardown()
    }
  }, [reduced, p])

  // Anything at all skips the loading screen, and nothing scrolls until it's done.
  useEffect(() => {
    if (!booting) return
    const root = document.documentElement
    root.classList.add('is-booting')
    const skip = () => {
      skipped.current = true
      stage.current?.skipBoot()
    }
    const events = ['keydown', 'pointerdown', 'wheel'] as const
    events.forEach((name) => window.addEventListener(name, skip, { passive: true }))
    return () => {
      root.classList.remove('is-booting')
      events.forEach((name) => window.removeEventListener(name, skip))
    }
  }, [booting])

  // Inside, the page stops scrolling so a stray swipe can't throw you out.
  useEffect(() => {
    const root = document.documentElement
    if (inside) {
      window.scrollTo({ top: root.scrollHeight, behavior: 'instant' })
      root.classList.add('is-inside')
      if (!window.location.hash.startsWith('#os')) history.replaceState(null, '', '#os')
    } else {
      root.classList.remove('is-inside')
      if (window.location.hash.startsWith('#os')) history.replaceState(null, '', window.location.pathname)
    }
  }, [inside])

  const travel = useCallback(
    (to: number, seconds: number) => {
      if (reduced) {
        window.scrollTo({ top: to, behavior: 'instant' })
        return
      }
      const run = animate(window.scrollY, to, {
        duration: seconds,
        ease: [0.45, 0, 0.2, 1],
        onUpdate: (v) => window.scrollTo({ top: v, behavior: 'instant' }),
      })
      // Whoever touches the wheel takes over.
      const release = () => run.stop()
      window.addEventListener('wheel', release, { once: true, passive: true })
      window.addEventListener('touchstart', release, { once: true, passive: true })
      void run.then(() => {
        window.removeEventListener('wheel', release)
        window.removeEventListener('touchstart', release)
      })
    },
    [reduced],
  )

  const enter = () => {
    setNear(true)
    travel(document.documentElement.scrollHeight - window.innerHeight, DIVE_S)
  }

  const leave = useCallback(() => {
    leaving.current = true
    setInside(false)
    // Let the scroll lock lift before moving.
    requestAnimationFrame(() => travel(0, 2.2))
  }, [travel])

  let letter = 0

  return (
    <div ref={track} className="journey" data-booting={booting || undefined}>
      <div className="journey-view">
        <canvas ref={canvas} aria-hidden className="journey-canvas" data-lit={lit || undefined} />

        {flat && (
          <motion.div className="absolute inset-0" style={{ opacity: booting ? 1 : flatFade, scale: booting ? 1 : flatScale }}>
            <FlatConsole boots={!reduced} still={reduced} skipped={skipped} onBooted={() => setBooting(false)} />
          </motion.div>
        )}

        <motion.main className="hero grid12" style={{ opacity: heroFade, y: heroShift }} inert={inside || booting}>
          <h1 className="hero-name">
            <span className="sr-only">{profile.short}</span>
            {profile.short.split(' ').map((word) => (
              <span key={word} aria-hidden className="hero-word">
                {[...word].map((char) => {
                  const index = letter++
                  return (
                    <span key={index} className="hero-letter" style={{ animationDelay: `${120 + index * 75}ms` }}>
                      {char}
                    </span>
                  )
                })}
              </span>
            ))}
          </h1>
          <div className="hero-side">
            <p className="text-sub leading-snug font-medium text-balance">{profile.lead}</p>
            <EnterButton onEnter={enter} />
            {offersMotion && (
              <button type="button" className="motion-btn" onClick={() => setMotion(reduced)}>
                {reduced ? <Play size={17} fill="currentColor" /> : <Pause size={17} fill="currentColor" />}
                {reduced ? 'Play animations' : 'Stop animations'}
              </button>
            )}
          </div>
        </motion.main>

        {booting && (
          <p className="boot-hint term" role="status">
            {lit || flat ? 'Press anything to skip' : 'Loading'}
          </p>
        )}

        <motion.div className="beat grid12" style={{ opacity: beatFade, y: beatShift }} aria-hidden={inside}>
          <p className="text-sub leading-snug font-medium text-balance">{profile.beat}</p>
        </motion.div>

        {near && (
          <motion.div className="os-layer" style={{ opacity: osFade }} inert={!inside || booting}>
            <AyanOS inside={inside && !booting} onLeave={leave} />
          </motion.div>
        )}
      </div>
    </div>
  )
}
