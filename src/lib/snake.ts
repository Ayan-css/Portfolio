import { asset } from './asset'
import { projects } from './data'
import type { ProjectId } from './types'

export interface Point {
  x: number
  y: number
}
/** What the next pellet is: one of the projects, or a plain page for points. */
export type Pellet = ProjectId | 'page'
export type Status = 'demo' | 'playing' | 'paused' | 'over'
export interface Step {
  ate?: Pellet
  died?: boolean
}

interface Options {
  cols: number
  rows: number
  arena: { x: number; y: number; w: number; h: number }
  /** Cut a doorway in the left wall, so the snake can leave and roam the desktop. */
  door: boolean
}

const START_MS = 132
const FLOOR_MS = 70
export const DOOR = 3
const BEST_KEY = 'ayanos:snake-best'
const ORDER = projects.map((p) => p.id)
const DIRS: Point[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
]
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y

const keyFor = (game: string) => (game === 'snake' ? BEST_KEY : `ayanos:best-${game}`)

export function readBest(game: string): number {
  try {
    return Number(localStorage.getItem(keyFor(game))) || 0
  } catch {
    return 0
  }
}

export function writeBest(game: string, score: number) {
  try {
    localStorage.setItem(keyFor(game), String(score))
  } catch {
    /* private browsing loses the record, not the run */
  }
}

/**
 * The rules, with no drawing and no React. The desktop and the handheld both
 * run this. Until someone plays, it plays itself, like a machine in an arcade.
 */
export class Snake {
  status: Status = 'demo'
  body: Point[] = []
  dir: Point = { x: 1, y: 0 }
  pellet: Point & { kind: Pellet } = { x: 0, y: 0, kind: 'page' }
  score = 0
  best = readBest('snake')
  found = new Set<ProjectId>()
  outside = false
  private turns: Point[] = []
  private eaten = 0

  constructor(readonly o: Options) {
    this.reset()
  }

  get doorY() {
    return this.o.arena.y + Math.floor(this.o.arena.h / 2) - 1
  }

  /** Milliseconds per step. A longer snake is a faster one. */
  get pace() {
    return this.status === 'demo' ? 150 : Math.max(FLOOR_MS, START_MS - (this.body.length - 4) * 2.5)
  }

  reset() {
    const { x, y, w, h } = this.o.arena
    const cx = x + Math.floor(w / 2)
    const cy = y + Math.floor(h / 2)
    this.body = [1, 0, -1, -2].map((d) => ({ x: cx + d, y: cy }))
    this.dir = { x: 1, y: 0 }
    this.turns = []
    this.score = 0
    this.eaten = 0
    this.outside = false
    this.drop()
  }

  turn(to: Point) {
    if (this.status === 'over') return
    if (this.status === 'demo') {
      // Taking over from the demo starts a real run.
      this.reset()
      this.status = 'playing'
    }
    const last = this.turns.at(-1) ?? this.dir
    // Queue rather than apply, so a quick double tap can't fold it into itself.
    if ((to.x !== -last.x || to.y !== -last.y) && this.turns.length < 3) this.turns.push(to)
    if (this.status === 'paused') this.status = 'playing'
  }

  press() {
    if (this.status === 'over' || this.status === 'demo') {
      this.reset()
      this.status = 'playing'
    } else {
      this.status = this.status === 'playing' ? 'paused' : 'playing'
    }
  }

  pause() {
    if (this.status === 'playing') this.status = 'paused'
  }

  inside(p: Point) {
    const { x, y, w, h } = this.o.arena
    return p.x >= x && p.x < x + w && p.y >= y && p.y < y + h
  }

  private next(from: Point, dir: Point): Point {
    // The edge of the screen wraps. Only the arena wall and the snake are solid.
    return {
      x: (from.x + dir.x + this.o.cols) % this.o.cols,
      y: (from.y + dir.y + this.o.rows) % this.o.rows,
    }
  }

  private blocked(from: Point, to: Point, dir: Point) {
    const wrapped = Math.abs(to.x - from.x) > 1 || Math.abs(to.y - from.y) > 1
    if ((!wrapped || !this.o.door) && this.inside(from) !== this.inside(to)) {
      const edge = this.o.arena.x
      const throughDoor =
        this.o.door &&
        dir.y === 0 &&
        (from.x === edge || to.x === edge) &&
        to.y >= this.doorY &&
        to.y < this.doorY + DOOR
      if (!throughDoor) return true
    }
    return this.body.some((p, i) => i < this.body.length - 1 && same(p, to))
  }

  /** Good enough to look alive: head for the pellet, never into a wall. */
  private pilot() {
    const head = this.body[0]
    const { arena } = this.o
    const safe = DIRS.filter((d) => {
      if (d.x === -this.dir.x && d.y === -this.dir.y) return false
      const to = this.next(head, d)
      return this.inside(to) && !this.blocked(head, to, d)
    })
    const away = (d: Point) =>
      Math.abs(head.x + d.x - this.pellet.x) + Math.abs(head.y + d.y - this.pellet.y)
    const best = safe.sort((a, b) => away(a) - away(b))[0]
    if (best) this.dir = best
    if (!best || this.body.length > arena.w) this.reset()
  }

  step(): Step {
    if (this.status === 'demo') this.pilot()
    else {
      const turn = this.turns.shift()
      if (turn && (turn.x !== -this.dir.x || turn.y !== -this.dir.y)) this.dir = turn
    }

    const head = this.body[0]
    const to = this.next(head, this.dir)
    if (this.blocked(head, to, this.dir)) {
      if (this.status === 'demo') {
        this.reset()
        return {}
      }
      this.status = 'over'
      if (this.score > this.best) {
        this.best = this.score
        writeBest('snake', this.score)
      }
      return { died: true }
    }

    this.outside = !this.inside(to)
    this.body.unshift(to)
    if (!same(to, this.pellet)) {
      this.body.pop()
      return {}
    }

    const ate = this.pellet.kind
    if (this.status === 'playing') {
      this.score += ate === 'page' ? 1 : 5
      if (ate !== 'page') this.found.add(ate)
    }
    this.eaten += 1
    this.drop()
    return this.status === 'playing' ? { ate } : {}
  }

  /** Projects you haven't found come first, one after every plain page. */
  private drop() {
    const { x, y, w, h } = this.o.arena
    const free: Point[] = []
    for (let i = x + 1; i < x + w - 1; i += 1) {
      for (let j = y + 1; j < y + h - 1; j += 1) {
        const p = { x: i, y: j }
        if (!this.body.some((b) => same(b, p))) free.push(p)
      }
    }
    const spot = free[Math.floor(Math.random() * free.length)] ?? { x: x + 1, y: y + 1 }
    const missing = ORDER.filter((id) => !this.found.has(id))
    let kind: Pellet = 'page'
    if (this.status === 'demo') kind = ORDER[this.eaten % ORDER.length]
    else if (missing.length > 0 && this.eaten % 2 === 0) kind = missing[0]
    this.pellet = { ...spot, kind }
  }
}

// ── drawing ─────────────────────────────────────────────────────────────────

const art = new Map<ProjectId, HTMLImageElement>()
/** The project icons, loaded once. */
export function loadPellets() {
  for (const { id } of projects) {
    if (art.has(id)) continue
    const img = new Image()
    img.src = asset(`/icons/${id}.svg`)
    art.set(id, img)
  }
}

/** An icon once it has loaded. */
export function projectArt(id: ProjectId) {
  const img = art.get(id)
  return img?.complete && img.naturalWidth ? img : null
}

export interface Spark extends Point {
  vx: number
  vy: number
  life: number
  color: string
}

export function burst(at: Point, cell: number, color: string): Spark[] {
  return Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2
    const v = 60 + Math.random() * 110
    return { x: (at.x + 0.5) * cell, y: (at.y + 0.5) * cell, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5, color }
  })
}

export function pelletColor(kind: Pellet) {
  return projects.find((p) => p.id === kind)?.color ?? '#f4efe8'
}

export function draw(
  ctx: CanvasRenderingContext2D,
  game: Snake,
  cell: number,
  now: number,
  sparks: Spark[],
) {
  const { arena, cols, rows, door } = game.o
  ctx.clearRect(0, 0, cols * cell, rows * cell)

  const l = arena.x * cell
  const t = arena.y * cell
  const w = arena.w * cell
  const h = arena.h * cell

  // The floor: a checkerboard you can count squares on.
  ctx.fillStyle = '#0c0b0bf2'
  ctx.fillRect(l, t, w, h)
  ctx.fillStyle = '#1a1817'
  for (let i = 0; i < arena.w; i += 1) {
    for (let j = i % 2; j < arena.h; j += 2) {
      ctx.fillRect(l + i * cell, t + j * cell, cell, cell)
    }
  }

  if (door) {
    const top = game.doorY * cell
    const bottom = top + DOOR * cell
    ctx.strokeStyle = '#5a5453'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(l, top)
    ctx.lineTo(l, t)
    ctx.lineTo(l + w, t)
    ctx.lineTo(l + w, t + h)
    ctx.lineTo(l, t + h)
    ctx.lineTo(l, bottom)
    ctx.stroke()
    ctx.fillStyle = '#e8a33d'
    ctx.fillRect(l - 5, top - 2, 10, 4)
    ctx.fillRect(l - 5, bottom - 2, 10, 4)
  }

  const { x, y, kind } = game.pellet
  const cx = (x + 0.5) * cell
  const cy = (y + 0.5) * cell
  if (kind === 'page') {
    ctx.fillStyle = '#f4efe8'
    ctx.fillRect(cx - cell * 0.28, cy - cell * 0.36, cell * 0.56, cell * 0.72)
    ctx.fillStyle = '#8b837d'
    for (const k of [-0.18, 0, 0.18]) ctx.fillRect(cx - cell * 0.17, cy + cell * k - 1, cell * 0.34, 1.5)
  } else {
    const size = cell * (1.75 + Math.sin(now / 190) * 0.14)
    const img = art.get(kind)
    if (img?.complete && img.naturalWidth) ctx.drawImage(img, cx - size / 2, cy - size / 2, size, size)
    else {
      ctx.fillStyle = pelletColor(kind)
      ctx.fillRect(cx - cell / 2, cy - cell / 2, cell, cell)
    }
  }

  const dead = game.status === 'over'
  game.body.forEach((p, i) => {
    ctx.fillStyle = dead ? (i ? '#5a5453' : '#988f89') : i === 0 ? '#ffc466' : i % 2 ? '#c4821f' : '#e8a33d'
    const inset = i === 0 ? 0 : 1
    ctx.fillRect(p.x * cell + inset, p.y * cell + inset, cell - inset * 2, cell - inset * 2)
  })

  for (const s of sparks) {
    ctx.globalAlpha = Math.max(0, s.life * 2)
    ctx.fillStyle = s.color
    ctx.fillRect(s.x - 2, s.y - 2, 5, 5)
  }
  ctx.globalAlpha = 1
}

// ── sound ───────────────────────────────────────────────────────────────────

let audio: AudioContext | null = null
/** Two square-wave notes. Called only from play, so a gesture has always come first. */
export function beep(kind: 'eat' | 'found' | 'over') {
  audio ??= new AudioContext()
  const notes = { eat: [520, 780], found: [523, 659, 784, 1047], over: [330, 220, 147] }[kind]
  notes.forEach((hz, i) => {
    const at = audio!.currentTime + i * 0.075
    const osc = audio!.createOscillator()
    const gain = audio!.createGain()
    osc.type = 'square'
    osc.frequency.value = hz
    gain.gain.setValueAtTime(0.04, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.11)
    osc.connect(gain).connect(audio!.destination)
    osc.start(at)
    osc.stop(at + 0.12)
  })
}
