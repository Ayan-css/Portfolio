/**
 * Smoke test: server-render the shell and every window's content, then assert
 * the things that must be true are on the page. Catches import cycles, bad
 * exports and render-time crashes without needing a browser.
 * Run with: node smoke.mjs
 */
import { createElement as h } from 'react'
import { renderToString } from 'react-dom/server'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
let failures = 0

const check = async (name, fn) => {
  try {
    await fn()
    console.log(`  ok   ${name}`)
  } catch (error) {
    failures += 1
    console.error(`  FAIL ${name}\n       ${error.message}`)
  }
}

try {
  const load = (path) => vite.ssrLoadModule(path)
  const { default: App } = await load('/src/App.tsx')
  const { AyanOS } = await load('/src/AyanOS.tsx')
  const { WindowManagerProvider } = await load('/src/hooks/useWindowManager.tsx')
  const { SkillFilterProvider } = await load('/src/hooks/useSkillFilter.tsx')
  const { PipProvider } = await load('/src/hooks/usePip.tsx')
  const { WINDOW_CONTENT } = await load('/src/components/os/registry.tsx')
  const { projects } = await load('/src/lib/data.ts')
  const { Snake } = await load('/src/lib/snake.ts')
  const { allowsFrame } = await import('./api/embeddable.js')

  await check('the landing has one headline and one button', () => {
    const html = renderToString(h(App))
    assert.equal(html.match(/<h1/g).length, 1)
    assert.equal(html.match(/<button/g).length, 1)
    assert.match(html, /Ayan Ansari/)
  })

  await check('the visitor can overrule a device that asks for stillness, and it is remembered', async () => {
    const store = new Map()
    globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
    globalThis.document = { documentElement: { toggleAttribute: (_, on) => (globalThis.still = on) } }
    globalThis.window = { matchMedia: () => ({ matches: true, addEventListener() {} }) }
    try {
      const m = await load('/src/lib/motion.ts?fresh')
      assert.equal(m.isStill(), true)
      m.setMotion(true)
      assert.equal(m.isStill(), false)
      assert.equal(globalThis.still, false)
      assert.equal(store.get('ayanos:motion'), 'on')
    } finally {
      for (const k of ['window', 'document', 'localStorage']) delete globalThis[k]
    }
  })

  await check('the headline finishes arriving within 1.5 seconds', () => {
    const delays = [...renderToString(h(App)).matchAll(/animation-delay:(\d+)ms/g)].map((m) => Number(m[1]))
    assert.equal(delays.length, 10)
    assert.ok(Math.max(...delays) + 550 <= 1500)
  })

  await check('AyanOS renders the dock, the projects and the game', () => {
    const html = renderToString(h(AyanOS, { inside: true, onLeave: () => {} }))
    assert.match(html, /AyanOS taskbar/)
    assert.match(html, /Press an arrow key to play/)
    for (const { name } of projects) assert.ok(html.includes(name), `missing: ${name}`)
  })

  const renderWindow = (id) =>
    renderToString(
      h(WindowManagerProvider, null, h(SkillFilterProvider, null, h(PipProvider, null, h(WINDOW_CONTENT[id])))),
    )

  const expectations = {
    about: [/ayan48311@gmail\.com/, /linkedin\.com\/in\/ayan-ansari/, /9\.65/, /Simplilearn/],
    stack: [/TypeScript/, /PostgreSQL/, /C \(basics\)/],
    projects: [/PrintOK/, /Stacky/, /Jamaat Saathi/, /made-up names/],
    printok: [/printok\.store/, /signed message/, /whole paise/],
    contact: [/github\.com\/Ayan-css/, /ayan48311@gmail\.com/],
  }
  for (const [id, patterns] of Object.entries(expectations)) {
    await check(`window "${id}" renders its content`, () => {
      const html = renderWindow(id)
      for (const pattern of patterns) assert.match(html, pattern)
    })
  }

  await check('nothing claims a skill Ayan has said he does not have', () => {
    const skills = renderWindow('stack') + renderWindow('about')
    for (const banned of [/C#/, /\.NET/, /Angular/, /WebSocket/, /Docker/, /Jest/, /AWS/, /Cursor/, /Antigravity/, /Rise Club/]) {
      assert.doesNotMatch(skills, banned)
    }
  })

  await check('only hosted projects are listed, and private ones give no address', () => {
    assert.equal(projects.length, 3)
    for (const p of projects) assert.ok(p.url.startsWith('https://') || p.live.preview, p.id)
    assert.ok(!JSON.stringify(projects).includes('workers.dev'))
  })

  // ── the game ──
  const phone = () => new Snake({ cols: 18, rows: 14, arena: { x: 0, y: 0, w: 18, h: 14 }, door: false })
  const desk = () => new Snake({ cols: 60, rows: 40, arena: { x: 14, y: 8, w: 30, h: 20 }, door: true })

  await check('snake: the demo plays itself for ages without ever ending', () => {
    for (const game of [phone(), desk()]) {
      for (let i = 0; i < 5000; i += 1) game.step()
      assert.equal(game.status, 'demo')
      assert.equal(game.score, 0)
    }
  })

  await check('snake: eating a project reports it, scores five and marks it found', () => {
    const game = phone()
    game.press()
    const [head] = game.body
    game.pellet = { x: head.x + 1, y: head.y, kind: 'printok' }
    assert.deepEqual(game.step(), { ate: 'printok' })
    assert.equal(game.score, 5)
    assert.equal(game.body.length, 5)
    assert.ok(game.found.has('printok'))
  })

  await check('snake: all three projects turn up in a normal run', () => {
    const game = phone()
    game.press()
    for (let i = 0; i < 6; i += 1) {
      const [head] = game.body
      game.pellet = { ...game.pellet, x: (head.x + 1) % 18, y: head.y }
      game.step()
    }
    assert.equal(game.found.size, 3)
  })

  await check('snake: the arena wall kills, and the doorway lets you out', () => {
    const wall = desk()
    wall.press()
    for (let i = 0; i < 40; i += 1) if (wall.status === 'playing') wall.step()
    assert.equal(wall.status, 'over')

    const out = desk()
    out.press()
    out.body = [0, 1, 2, 3].map((d) => ({ x: 16 + d, y: out.doorY + 1 }))
    out.dir = { x: -1, y: 0 }
    for (let i = 0; i < 6; i += 1) out.step()
    assert.equal(out.status, 'playing')
    assert.ok(out.outside)
  })

  await check('snake: a quick reverse can not fold it into itself', () => {
    const game = phone()
    game.press()
    game.turn({ x: 0, y: -1 })
    game.turn({ x: 0, y: 1 })
    game.step()
    game.step()
    assert.equal(game.status, 'playing')
  })

  // ── the rest of the arcade ──
  const { Bricks, Plane, Paise, money, GAMES } = await load('/src/lib/arcade.ts')
  const run = (game, seconds) => {
    const seen = {}
    for (let i = 0; i < seconds * 60; i += 1) seen.found = game.tick(1000 / 60).found ?? seen.found
    return seen
  }

  await check('arcade: every demo plays for ten minutes without ending or scoring', () => {
    assert.equal(GAMES.length, 4)
    for (const Game of [Bricks, Plane, Paise]) {
      const game = new Game(324, 234)
      run(game, 600)
      assert.equal(game.status, 'demo', Game.name)
      assert.equal(game.score, 0, Game.name)
    }
  })

  await check('bricks: all three projects are in the wall, and breaking one finds it', () => {
    const game = new Bricks(576, 396)
    game.press()
    assert.equal(game.bricks.filter((b) => b.id).length, 3)
    const goal = game.bricks.find((b) => b.id === 'stacky')
    for (const b of game.bricks) if (b !== goal) b.alive = b.y === 0
    game.press()
    Object.assign(game.ball, { x: ((goal.x + 0.5) * 576) / 9, y: 200, vx: 0, vy: -300 })
    assert.equal(run(game, 1).found, 'stacky')
    assert.ok(game.score >= 5)
  })

  await check('bricks: the ball never escapes, and three misses end it', () => {
    const game = new Bricks(576, 396)
    game.press()
    for (let i = 0; i < 3; i += 1) {
      game.press()
      Object.assign(game.ball, { x: 5, y: 390, vx: 0, vy: 300 })
      game.paddle = 500
      run(game, 1)
    }
    assert.equal(game.status, 'over')
  })

  await check('plane: doing nothing crashes, and a project in a gap is collected', () => {
    const idle = new Plane(576, 396)
    idle.press()
    run(idle, 4)
    assert.equal(idle.status, 'over')

    const game = new Plane(576, 396)
    game.press()
    game.gates = [{ x: 576 * 0.24 - 20, gap: game.y, id: 'printok', passed: false }, { x: 900, gap: 200, passed: false }]
    assert.equal(run(game, 0.1).found, 'printok')
  })

  await check('paise: coins merge once per move, and money stays whole', () => {
    const game = new Paise(300, 300)
    game.cells = [1, 1, 2, 0, 2, 2, 2, 2, 0, 0, 0, 0, 64, 0, 0, 64]
    const { cells, worth } = game.slide({ x: -1, y: 0 })
    assert.deepEqual(cells.slice(0, 8), [2, 2, 0, 0, 4, 4, 0, 0])
    assert.equal(cells[12], 128)
    assert.equal(worth, 2 + 8 + 128)
    assert.equal(money(64), '64p')
    assert.equal(money(128), '₹1.28')
  })

  await check('PrintOK is framed only when its own headers allow this site', () => {
    const me = 'https://ayanansari.vercel.app'
    const head = (o) => new Headers(o)
    assert.equal(allowsFrame(head({ 'x-frame-options': 'SAMEORIGIN' }), me), false)
    assert.equal(allowsFrame(head({ 'content-security-policy': "frame-ancestors 'self'" }), me), false)
    assert.equal(allowsFrame(head({ 'content-security-policy': `frame-ancestors 'self' ${me}` }), me), true)
    assert.equal(allowsFrame(head({ 'content-security-policy': `frame-ancestors ${me}` }), 'https://evil.example'), false)
  })

  // The honesty constraint, enforced: no invented traction anywhere in the UI.
  await check('no fabricated metrics in any window', () => {
    const all = Object.keys(WINDOW_CONTENT).map(renderWindow).join(' ')
    for (const banned of [/\d+\s*(k|K)?\+?\s*users/, /\d+%\s*(proficien|skill)/i, /customers served/i]) {
      assert.doesNotMatch(all, banned)
    }
  })
} finally {
  await vite.close()
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`)
  process.exit(1)
}
console.log('\nall checks passed')
