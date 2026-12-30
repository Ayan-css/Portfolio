import { projects } from './data'
import {
  burst, draw as drawSnake, pelletColor, projectArt, readBest, Snake, writeBest,
  type Point, type Spark,
} from './snake'
import type { ProjectId } from './types'

export type GameId = 'snake' | 'bricks' | 'plane' | 'paise'
export type Status = 'demo' | 'playing' | 'paused' | 'over'

export const GAMES: { id: GameId; name: string; keys: string; touch: string; action: string }[] = [
  { id: 'snake', name: 'Snake', keys: 'Eat a project to run it', touch: 'Eat a project to load it', action: 'Pause' },
  { id: 'bricks', name: 'Bricks', keys: 'Break a project out of the wall', touch: 'Slide or use the pad', action: 'Launch' },
  { id: 'plane', name: 'Paper Plane', keys: 'Space or up to climb', touch: 'Tap A to climb', action: 'Climb' },
  { id: 'paise', name: 'Paise', keys: 'Push equal coins together', touch: 'Push equal coins together', action: 'Pause' },
]

export interface Tick {
  /** A project was reached. */
  found?: ProjectId
  /** Points, for the sound. */
  scored?: boolean
  died?: boolean
}

/** What every game offers the desktop and the handheld. Nothing here knows about React. */
export interface Cabinet {
  status: Status
  score: number
  best: number
  found: Set<ProjectId>
  /** A direction pressed. Games that care about holding also use release. */
  push(to: Point): void
  release(): void
  /** The main button. */
  press(): void
  pause(): void
  /** Pointing straight at a spot across the screen, 0 to 1. */
  aim?(x: number): void
  tick(ms: number): Tick
  draw(ctx: CanvasRenderingContext2D, now: number): void
}

const AMBER = '#e8a33d'
const LIGHT = '#f4efe8'
const FLOOR = '#0c0b0b'
const MONO = '"JetBrains Mono Variable", monospace'
const IDS = projects.map((p) => p.id)
const rand = (n: number) => Math.floor(Math.random() * n)

/** Shared by the three games that aren't snake: states, scores and sparks. */
abstract class Base implements Cabinet {
  status: Status = 'demo'
  score = 0
  best: number
  found = new Set<ProjectId>()
  protected sparks: Spark[] = []

  constructor(
    protected id: GameId,
    protected w: number,
    protected h: number,
  ) {
    this.best = readBest(id)
  }

  abstract reset(): void
  protected abstract move(dt: number): Tick
  protected abstract paint(ctx: CanvasRenderingContext2D, now: number): void
  abstract push(to: Point): void
  release() {}

  protected begin() {
    this.reset()
    this.status = 'playing'
  }

  press() {
    if (this.status === 'demo' || this.status === 'over') this.begin()
    else this.status = this.status === 'playing' ? 'paused' : 'playing'
  }

  pause() {
    if (this.status === 'playing') this.status = 'paused'
  }

  protected end(): Tick {
    if (this.status === 'demo') {
      this.reset()
      return {}
    }
    this.status = 'over'
    if (this.score > this.best) {
      this.best = this.score
      writeBest(this.id, this.score)
    }
    return { died: true }
  }

  /** Points and finds count only when someone is playing. */
  protected gain(points: number, id?: ProjectId): Tick {
    if (this.status !== 'playing') return {}
    this.score += points
    if (id) this.found.add(id)
    return { scored: true, found: id }
  }

  protected get missing() {
    return IDS.filter((id) => !this.found.has(id))
  }

  tick(ms: number): Tick {
    this.sparks = this.sparks.filter((s) => {
      s.life -= ms / 1000
      s.x += (s.vx * ms) / 1000
      s.y += (s.vy * ms) / 1000
      return s.life > 0
    })
    if (this.status !== 'demo' && this.status !== 'playing') return {}
    // Small steps, so a slow frame can't carry a ball through a wall.
    let out: Tick = {}
    for (let left = Math.min(ms, 120); left > 0 && (this.status === 'demo' || this.status === 'playing'); left -= 8) {
      const t = this.move(Math.min(8, left) / 1000)
      out = { found: t.found ?? out.found, scored: t.scored || out.scored, died: t.died || out.died }
    }
    return out
  }

  draw(ctx: CanvasRenderingContext2D, now: number) {
    ctx.fillStyle = FLOOR
    ctx.fillRect(0, 0, this.w, this.h)
    this.paint(ctx, now)
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life * 2)
      ctx.fillStyle = s.color
      ctx.fillRect(s.x - 2, s.y - 2, 5, 5)
    }
    ctx.globalAlpha = 1
  }

  protected pop(x: number, y: number, color: string) {
    this.sparks.push(...burst({ x: x - 0.5, y: y - 0.5 }, 1, color))
  }
}

function icon(ctx: CanvasRenderingContext2D, id: ProjectId, x: number, y: number, size: number) {
  const img = projectArt(id)
  if (img) ctx.drawImage(img, x - size / 2, y - size / 2, size, size)
  else {
    ctx.fillStyle = pelletColor(id)
    ctx.fillRect(x - size / 2, y - size / 2, size, size)
  }
}

// ── Bricks ──────────────────────────────────────────────────────────────────

interface Brick {
  x: number
  y: number
  id?: ProjectId
  alive: boolean
}

const COLS = 9
const ROWS = 4

export class Bricks extends Base {
  bricks: Brick[] = []
  ball = { x: 0, y: 0, vx: 0, vy: 0 }
  paddle = 0
  lives = 3
  held = true
  private steer = 0
  private wave = 0
  private wait = 0

  constructor(w: number, h: number) {
    super('bricks', w, h)
    this.reset()
  }

  private get pw() { return this.w * 0.2 }
  private get r() { return Math.max(4, this.w * 0.013) }
  private get bw() { return this.w / COLS }
  private get bh() { return Math.min(this.h * 0.085, this.bw * 0.62) }
  private get top() { return this.h * 0.09 }
  private get py() { return this.h - this.h * 0.07 }
  private get speed() { return this.h * 0.78 * (1 + this.wave * 0.12) }

  reset() {
    this.score = 0
    this.lives = 3
    this.wave = 0
    this.paddle = this.w / 2
    this.build()
    this.serve()
  }

  private build() {
    this.bricks = Array.from({ length: COLS * ROWS }, (_, i) => ({
      x: i % COLS, y: Math.floor(i / COLS), alive: true,
    }))
    // Unfound projects are bricked up in the wall, low enough to reach early.
    for (const id of this.missing) {
      const free = this.bricks.filter((b) => !b.id && b.y >= 1)
      free[rand(free.length)].id = id
    }
  }

  private serve() {
    this.held = true
    this.wait = 0
    this.ball = { x: this.paddle, y: this.py - this.r - 1, vx: 0, vy: 0 }
  }

  private launch() {
    if (!this.held) return
    this.held = false
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9
    this.ball.vx = Math.cos(a) * this.speed
    this.ball.vy = Math.sin(a) * this.speed
  }

  press() {
    if (this.status === 'playing' && this.held) this.launch()
    else super.press()
  }

  push(to: Point) {
    if (this.status === 'demo') this.begin()
    if (this.status === 'paused') this.status = 'playing'
    if (to.x) this.steer = to.x
    if (to.y < 0) this.launch()
  }

  release() {
    this.steer = 0
  }

  aim(x: number) {
    if (this.status === 'playing') this.paddle = x * this.w
  }

  protected move(dt: number): Tick {
    const { ball, r, pw, py } = this
    if (this.status === 'demo') {
      const to = this.held ? this.w / 2 : ball.x + Math.sin(ball.y * 0.05) * pw * 0.25
      this.paddle += Math.max(-1, Math.min(1, (to - this.paddle) / 6)) * this.w * 0.95 * dt
      this.wait += dt
      if (this.held && this.wait > 0.6) this.launch()
    } else this.paddle += this.steer * this.w * 0.95 * dt
    this.paddle = Math.max(pw / 2, Math.min(this.w - pw / 2, this.paddle))

    if (this.held) {
      ball.x = this.paddle
      return {}
    }

    ball.x += ball.vx * dt
    ball.y += ball.vy * dt
    if (ball.x < r) ball.vx = Math.abs(ball.vx)
    if (ball.x > this.w - r) ball.vx = -Math.abs(ball.vx)
    if (ball.y < r) ball.vy = Math.abs(ball.vy)

    if (ball.vy > 0 && ball.y > py - r && ball.y < py + r * 2 && Math.abs(ball.x - this.paddle) < pw / 2 + r) {
      // Where it lands on the paddle decides the angle, so it can be aimed.
      const a = -Math.PI / 2 + ((ball.x - this.paddle) / (pw / 2)) * 1.05
      ball.vx = Math.cos(a) * this.speed
      ball.vy = Math.min(-this.speed * 0.35, Math.sin(a) * this.speed)
      ball.y = py - r
    }

    const { bw, bh, top } = this
    for (const b of this.bricks) {
      if (!b.alive) continue
      const cx = (b.x + 0.5) * bw
      const cy = top + (b.y + 0.5) * bh
      const dx = ball.x - cx
      const dy = ball.y - cy
      const ox = bw / 2 + r - Math.abs(dx)
      const oy = bh / 2 + r - Math.abs(dy)
      if (ox <= 0 || oy <= 0) continue
      if (ox < oy) ball.vx = Math.abs(ball.vx) * Math.sign(dx || 1)
      else ball.vy = Math.abs(ball.vy) * Math.sign(dy || 1)
      b.alive = false
      this.pop(cx, cy, b.id ? pelletColor(b.id) : AMBER)
      const got = this.gain(b.id ? 5 : 1, b.id)
      if (this.bricks.every((k) => !k.alive)) {
        this.wave += 1
        this.build()
        this.serve()
      }
      return got
    }

    if (ball.y > this.h + r * 2) {
      this.lives -= 1
      if (this.lives <= 0) return this.end()
      this.serve()
    }
    return {}
  }

  protected paint(ctx: CanvasRenderingContext2D) {
    const { bw, bh, top, pw, py, r } = this
    const rows = ['#ffc466', AMBER, '#c4821f', '#8f5c12']
    for (const b of this.bricks) {
      if (!b.alive) continue
      ctx.fillStyle = b.id ? pelletColor(b.id) : rows[b.y]
      ctx.fillRect(b.x * bw + 1.5, top + b.y * bh + 1.5, bw - 3, bh - 3)
      if (b.id) icon(ctx, b.id, (b.x + 0.5) * bw, top + (b.y + 0.5) * bh, bh * 1.05)
    }
    ctx.fillStyle = LIGHT
    ctx.fillRect(this.paddle - pw / 2, py, pw, Math.max(6, this.h * 0.022))
    ctx.fillRect(this.ball.x - r, this.ball.y - r, r * 2, r * 2)
    ctx.fillStyle = AMBER
    for (let i = 0; i < this.lives; i += 1) ctx.fillRect(8 + i * 13, 8, 9, 5)
  }
}

// ── Paper Plane ─────────────────────────────────────────────────────────────

interface Gate {
  x: number
  gap: number
  id?: ProjectId
  passed: boolean
}

export class Plane extends Base {
  y = 0
  vy = 0
  gates: Gate[] = []
  private made = 0
  private flown = 0

  constructor(w: number, h: number) {
    super('plane', w, h)
    this.reset()
  }

  private get x() { return this.w * 0.24 }
  private get size() { return this.h * 0.075 }
  private get hole() { return this.h * Math.max(0.3, 0.4 - this.score * 0.003) }
  private get gw() { return this.w * 0.1 }
  private get speed() { return this.w * Math.min(0.62, 0.36 + this.score * 0.006) }

  reset() {
    this.score = 0
    this.y = this.h * 0.45
    this.vy = 0
    this.gates = []
    this.made = 0
    this.flown = 0
    this.gate(this.w * 1.15)
  }

  private gate(x: number) {
    const m = this.h * 0.12 + this.hole / 2
    const last = this.gates.at(-1)?.gap ?? this.h / 2
    // Never further away than a plane can climb in time.
    const gap = Math.max(m, Math.min(this.h - m, last + (Math.random() - 0.5) * this.h * 0.62))
    const { missing } = this
    const id = this.status === 'demo' ? (this.made % 2 ? undefined : IDS[(this.made / 2) % IDS.length])
      : this.made % 2 === 1 ? missing[0] : undefined
    this.made += 1
    this.gates.push({ x, gap, id, passed: false })
  }

  private climb() {
    this.vy = -this.h * 0.82
  }

  press() {
    if (this.status === 'playing') this.climb()
    else {
      super.press()
      this.climb()
    }
  }

  push(to: Point) {
    // Any direction starts a flight. After that, only up means anything.
    if (to.y < 0 || this.status === 'demo') this.press()
  }

  protected move(dt: number): Tick {
    this.flown += this.speed * dt
    if (this.status === 'demo') {
      const next = this.gates.find((g) => g.x + this.gw > this.x)
      if (this.y > (next?.gap ?? this.h / 2) + this.hole * 0.12 && this.vy > 0) this.climb()
    }
    this.vy += this.h * 2.35 * dt
    this.y += this.vy * dt

    let out: Tick = {}
    for (const g of this.gates) {
      g.x -= this.speed * dt
      const over = g.x < this.x + this.size * 0.5 && g.x + this.gw > this.x - this.size * 0.5
      if (over && Math.abs(this.y - g.gap) > this.hole / 2 - this.size * 0.36) return this.crash()
      if (g.id && Math.abs(g.x + this.gw / 2 - this.x) < this.size * 0.8) {
        this.pop(this.x, this.y, pelletColor(g.id))
        out = this.gain(5, g.id)
        g.id = undefined
      }
      if (!g.passed && g.x + this.gw < this.x) {
        g.passed = true
        const point = this.gain(1)
        out = { ...point, found: out.found }
      }
    }
    if (this.gates[this.gates.length - 1].x < this.w * 0.52) this.gate(this.w * 1.05)
    this.gates = this.gates.filter((g) => g.x > -this.gw)
    if (this.y > this.h - this.size * 0.4 || this.y < -this.size) return this.crash()
    return out
  }

  private crash(): Tick {
    this.pop(this.x, this.y, LIGHT)
    return this.end()
  }

  protected paint(ctx: CanvasRenderingContext2D) {
    // Ruled lines sliding by, as if over a notebook.
    ctx.fillStyle = '#1a1817'
    for (let y = this.h * 0.1; y < this.h; y += this.h * 0.1) ctx.fillRect(0, y, this.w, 1.5)
    const gap = this.w / 5
    for (let i = 0; i < 7; i += 1) ctx.fillRect(i * gap - ((this.flown * 0.4) % gap), 0, 1.5, this.h)

    for (const g of this.gates) {
      const a = g.gap - this.hole / 2
      const b = g.gap + this.hole / 2
      for (const [from, to] of [[0, a], [b, this.h]]) {
        ctx.fillStyle = '#c4821f'
        ctx.fillRect(g.x, from, this.gw, to - from)
        // Stacks of paper: a line every few pixels.
        ctx.fillStyle = '#8f5c12'
        for (let y = from + 5; y < to - 2; y += 7) ctx.fillRect(g.x, y, this.gw, 2)
      }
      ctx.fillStyle = '#ffc466'
      ctx.fillRect(g.x - 3, a - 7, this.gw + 6, 7)
      ctx.fillRect(g.x - 3, b, this.gw + 6, 7)
      if (g.id) icon(ctx, g.id, g.x + this.gw / 2, g.gap, this.size * 1.5)
    }

    const s = this.size
    ctx.save()
    ctx.translate(this.x, this.y)
    ctx.rotate(Math.max(-0.5, Math.min(0.9, this.vy / (this.h * 1.5))))
    ctx.fillStyle = LIGHT
    ctx.beginPath()
    ctx.moveTo(s * 0.85, 0)
    ctx.lineTo(-s * 0.7, -s * 0.55)
    ctx.lineTo(-s * 0.35, 0)
    ctx.fill()
    ctx.fillStyle = '#bdb4ac'
    ctx.beginPath()
    ctx.moveTo(s * 0.85, 0)
    ctx.lineTo(-s * 0.35, 0)
    ctx.lineTo(-s * 0.6, s * 0.45)
    ctx.fill()
    ctx.restore()
  }
}

// ── Paise ───────────────────────────────────────────────────────────────────

/** Whole paise, always. Past a hundred it reads as rupees, but it is still an integer. */
export const money = (paise: number) => (paise < 100 ? `${paise}p` : `₹${(paise / 100).toFixed(2)}`)

const COINS: Record<number, [string, string]> = {
  1: ['#282525', LIGHT], 2: ['#3a3636', LIGHT], 4: ['#5a5453', LIGHT], 8: ['#6b4a14', LIGHT], 16: ['#8f5c12', LIGHT],
  32: ['#c4821f', '#1d1303'], 64: [AMBER, '#1d1303'], 128: ['#ffc466', '#1d1303'], 256: ['#ffdc9e', '#1d1303'],
}

export class Paise extends Base {
  /** Sixteen cells, row by row. 0 is empty. */
  cells: number[] = []
  private pops = new Map<number, number>()
  private wait = 0

  constructor(w: number, h: number) {
    super('paise', w, h)
    this.reset()
  }

  reset() {
    this.score = 0
    this.cells = Array(16).fill(0)
    this.drop()
    this.drop()
  }

  private drop() {
    const free = this.cells.flatMap((v, i) => (v ? [] : [i]))
    if (!free.length) return
    const at = free[rand(free.length)]
    this.cells[at] = Math.random() < 0.9 ? 1 : 2
    this.pops.set(at, 0.12)
  }

  /** Slide one way. Returns the new board and what the merges were worth. */
  slide(to: Point): { cells: number[]; worth: number; merged: number[]; moved: boolean } {
    const cells = Array<number>(16).fill(0)
    const merged: number[] = []
    let worth = 0
    for (let line = 0; line < 4; line += 1) {
      const at = Array.from({ length: 4 }, (_, i) => {
        const k = to.x > 0 || to.y > 0 ? 3 - i : i
        return to.x ? line * 4 + k : k * 4 + line
      })
      const row = at.map((i) => this.cells[i]).filter(Boolean)
      let put = 0
      for (let i = 0; i < row.length; i += 1) {
        const pair = row[i] === row[i + 1]
        cells[at[put]] = pair ? row[i] * 2 : row[i]
        if (pair) {
          worth += row[i] * 2
          merged.push(at[put])
          i += 1
        }
        put += 1
      }
    }
    return { cells, worth, merged, moved: cells.some((v, i) => v !== this.cells[i]) }
  }

  private event: Tick = {}

  push(to: Point) {
    if (this.status === 'over') return
    if (this.status === 'demo') this.begin()
    if (this.status === 'paused') this.status = 'playing'
    this.play(to)
  }

  private play(to: Point) {
    const next = this.slide(to)
    if (!next.moved) return
    this.cells = next.cells
    for (const i of next.merged) this.pops.set(i, 0.16)
    if (next.worth) this.event = this.gain(next.worth)
    this.drop()
    if (![{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }].some((d) => this.slide(d).moved)) {
      this.event = { ...this.event, ...this.end() }
    }
  }

  protected move(dt: number): Tick {
    for (const [i, t] of this.pops) {
      if (t <= dt) this.pops.delete(i)
      else this.pops.set(i, t - dt)
    }
    if (this.status === 'demo') {
      this.wait += dt
      if (this.wait > 0.42) {
        this.wait = 0
        // Corner play: mostly down and left, and up only when stuck.
        const order = [{ x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: -1 }]
        if (Math.random() < 0.5) [order[0], order[1]] = [order[1], order[0]]
        const way = order.find((d) => this.slide(d).moved)
        if (way) this.play(way)
      }
    }
    return this.take()
  }

  /** Moves happen on key presses, between ticks, so their results wait here. */
  private take(): Tick {
    const e = this.event
    this.event = {}
    return e
  }

  tick(ms: number): Tick {
    const out = super.tick(ms)
    return this.status === 'over' ? { ...out, ...this.take() } : out
  }

  protected paint(ctx: CanvasRenderingContext2D) {
    const size = Math.min(this.w, this.h) * 0.94
    const ox = (this.w - size) / 2
    const oy = (this.h - size) / 2
    const cell = size / 4
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    this.cells.forEach((v, i) => {
      const cx = ox + ((i % 4) + 0.5) * cell
      const cy = oy + (Math.floor(i / 4) + 0.5) * cell
      ctx.fillStyle = '#1a1817'
      ctx.fillRect(cx - cell / 2 + 3, cy - cell / 2 + 3, cell - 6, cell - 6)
      if (!v) return
      const t = this.pops.get(i) ?? 0
      const s = (cell - 6) * (1 + Math.sin((t / 0.16) * Math.PI) * 0.12)
      const [back, ink] = COINS[v] ?? [LIGHT, '#1d1303']
      ctx.fillStyle = back
      ctx.fillRect(cx - s / 2, cy - s / 2, s, s)
      const text = money(v)
      ctx.fillStyle = ink
      ctx.font = `700 ${Math.min(cell * 0.36, (cell * 1.32) / text.length)}px ${MONO}`
      ctx.fillText(text, cx, cy + 1)
    })
    ctx.textAlign = 'start'
    ctx.textBaseline = 'alphabetic'
  }
}

// ── Snake, in the same clothes ──────────────────────────────────────────────

export class SnakeCabinet implements Cabinet {
  readonly game: Snake
  private owed = 0
  private sparks: Spark[] = []

  constructor(
    options: ConstructorParameters<typeof Snake>[0],
    private cell: number,
    private onStep?: (game: Snake) => void,
  ) {
    this.game = new Snake(options)
  }

  get status() { return this.game.status }
  get score() { return this.game.score }
  get best() { return this.game.best }
  get found() { return this.game.found }
  push(to: Point) { this.game.turn(to) }
  release() {}
  press() { this.game.press() }
  pause() { this.game.pause() }

  tick(ms: number): Tick {
    this.sparks = this.sparks.filter((s) => {
      s.life -= ms / 1000
      s.x += (s.vx * ms) / 1000
      s.y += (s.vy * ms) / 1000
      return s.life > 0
    })
    const { game } = this
    const live = () => game.status === 'playing' || game.status === 'demo'
    this.owed = live() ? this.owed + ms : 0
    const out: Tick = {}
    while (this.owed >= game.pace && live()) {
      this.owed -= game.pace
      const { ate, died } = game.step()
      if (ate) {
        this.sparks.push(...burst(game.body[0], this.cell, pelletColor(ate)))
        out.scored = true
        if (ate !== 'page') out.found = ate
      }
      if (died) out.died = true
      this.onStep?.(game)
    }
    return out
  }

  draw(ctx: CanvasRenderingContext2D, now: number) {
    drawSnake(ctx, this.game, this.cell, now, this.sparks)
  }
}
