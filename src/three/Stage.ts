import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Console } from './Console'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/**
 * Two worlds in one canvas. Outside is a desk with a monitor and a printer.
 * Inside is what the monitor shows: pages drifting in the dark. The inside is
 * rendered to a texture on the monitor, and the monitor is built to the same
 * proportions as the browser window, so when the camera reaches the glass the
 * two pictures line up exactly and the visitor is simply inside.
 */

const BG = 0x131212
const FOV = 30
const PAGE_W = 1.36
const PAGE_L = 1.92
/** Below this shape the desk is stacked, monitor behind printer, with copy underneath. */
const TALL = 1.36

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ease = (t: number) => t * t * (3 - 2 * t)
const mix = THREE.MathUtils.lerp

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

const FACE = '"Archivo Variable", sans-serif'

function drawPage(c: CanvasRenderingContext2D) {
  const { width: w, height: h } = c.canvas
  c.fillStyle = '#f7f3ec'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#1a1717'
  c.fontStretch = 'expanded'
  c.font = `800 ${w * 0.205}px ${FACE}`
  c.letterSpacing = `${-w * 0.007}px`
  c.fillText('PrintOK', w * 0.075, h * 0.2)
  c.fillStyle = '#e5006f'
  c.fillRect(w * 0.08, h * 0.25, w * 0.84, h * 0.012)
  c.fillStyle = '#1a1717'
  c.letterSpacing = '0px'
  c.fontStretch = 'normal'
  c.font = `600 ${w * 0.066}px ${FACE}`
  ;['Paid on a phone.', 'Printed on the PC', 'the shop already had.'].forEach((line, i) =>
    c.fillText(line, w * 0.08, h * (0.345 + i * 0.062)),
  )
  c.fillStyle = '#c9c2b8'
  for (let i = 0; i < 9; i += 1) {
    c.fillRect(w * 0.08, h * (0.57 + i * 0.037), w * (i === 8 ? 0.4 : 0.84 - (i % 3) * 0.05), h * 0.01)
  }
}

function drawSheet(c: CanvasRenderingContext2D) {
  const { width: w, height: h } = c.canvas
  c.fillStyle = '#f7f3ec'
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#a69e94'
  c.fillRect(w * 0.1, h * 0.1, w * 0.5, h * 0.035)
  c.fillStyle = '#cfc8be'
  for (let i = 0; i < 16; i += 1) {
    if (i % 6 === 5) continue
    c.fillRect(w * 0.1, h * (0.2 + i * 0.045), w * (i % 6 === 4 ? 0.45 : 0.8), h * 0.011)
  }
}

export class Stage {
  private renderer: THREE.WebGLRenderer
  private outside = new THREE.Scene()
  private inside = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 60)
  private inner = new THREE.PerspectiveCamera(46, 1, 0.1, 90)
  private target = new THREE.WebGLRenderTarget(16, 16, { samples: 4, type: THREE.HalfFloatType })
  /** What the loading console's screen looks onto. Dropped once it is done. */
  private preview: THREE.WebGLRenderTarget | null = null
  private console: Console | null = null
  private onBooted: (() => void) | null = null
  private monitor = new THREE.Group()
  private printer = new THREE.Group()
  private keyboard = new THREE.Group()
  private page!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>
  private led!: THREE.MeshStandardMaterial
  private pages!: THREE.InstancedMesh
  private snake!: THREE.InstancedMesh
  private path: THREE.Vector2[] = []
  private drift: { p: THREE.Vector3; r: THREE.Euler; v: number; s: number }[] = []
  private junk: { dispose(): void }[] = []
  private screenH = 2.3
  private screenY = 1.95
  private aspect = 1
  private w = 1
  private h = 1
  private progress = 0
  private shown = 0
  private pointer = new THREE.Vector2()
  private look = new THREE.Vector2()
  private raf = 0
  private clock = 0
  private last = 0
  private running = false

  constructor(
    canvas: HTMLCanvasElement,
    private reduced: boolean,
  ) {
    // Some laptops, Linux ones with two graphics chips above all, refuse the first
    // request and accept a plainer one.
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    } catch {
      this.renderer = new THREE.WebGLRenderer({ canvas })
    }
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04)
    pmrem.dispose()
    this.junk.push(env)

    this.outside.background = new THREE.Color(BG)
    this.outside.fog = new THREE.Fog(BG, 9, 19)
    this.outside.environment = env.texture
    this.outside.environmentIntensity = 0.3

    this.lights()
    this.desk()
    this.buildPrinter()
    this.buildKeyboard()
    this.outside.add(this.monitor, this.printer, this.keyboard)
    this.buildInside()
    this.feed(0)
  }

  // ── building ─────────────────────────────────────────────────────────────
  private mat(color: number, roughness: number, metalness = 0, more = {}) {
    const m = new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...more })
    this.junk.push(m)
    return m
  }

  private box(
    group: THREE.Object3D,
    size: [number, number, number],
    at: [number, number, number],
    material: THREE.Material,
    radius = 0.04,
  ) {
    const g = new RoundedBoxGeometry(...size, 4, Math.min(radius, ...size.map((s) => s / 2.05)))
    const mesh = new THREE.Mesh(g, material)
    mesh.position.set(...at)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    this.junk.push(g)
    return mesh
  }

  private lights() {
    const key = new THREE.SpotLight(0xfff1e0, 190, 0, 0.62, 0.8)
    key.position.set(-4.4, 7.6, 4.8)
    key.target.position.set(-0.1, 0.3, 0)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    key.shadow.radius = 7
    key.shadow.bias = -0.0004
    key.shadow.normalBias = 0.02
    const rim = new THREE.DirectionalLight(0xdfe6ff, 0.9)
    rim.position.set(5, 4, -5)
    const glow = new THREE.PointLight(0xfff4e6, 3.2, 5)
    glow.position.set(0, 1.5, 1)
    this.monitor.add(glow)
    this.outside.add(key, key.target, rim)
  }

  private desk() {
    // Fine grain in the roughness, so the light rakes across a surface, not a colour.
    const grain = canvasTexture(1024, 1024, (c) => {
      c.fillStyle = '#9a9a9a'
      c.fillRect(0, 0, 1024, 1024)
      for (let i = 0; i < 2600; i += 1) {
        const v = 110 + Math.random() * 90
        c.fillStyle = `rgba(${v},${v},${v},0.22)`
        c.fillRect(Math.random() * 1024 - 200, Math.random() * 1024, 120 + Math.random() * 600, 1 + Math.random() * 1.6)
      }
    })
    grain.colorSpace = THREE.NoColorSpace
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping
    grain.repeat.set(3, 6)
    const g = new THREE.PlaneGeometry(40, 30)
    const desk = new THREE.Mesh(g, this.mat(0x211e1d, 0.62, 0, { roughnessMap: grain, bumpMap: grain, bumpScale: 0.35 }))
    desk.rotation.x = -Math.PI / 2
    desk.receiveShadow = true
    this.junk.push(g, grain)
    this.outside.add(desk)
  }

  private buildMonitor() {
    for (const child of [...this.monitor.children]) {
      if (!(child instanceof THREE.PointLight)) this.monitor.remove(child)
    }
    const H = this.screenH
    const W = H * this.aspect
    const y = this.screenY
    const shell = this.mat(0x1d1b1b, 0.42, 0.35)
    const alu = this.mat(0x8d8883, 0.34, 0.95)

    this.box(this.monitor, [W + 0.13, H + 0.13, 0.09], [0, y, -0.056], shell, 0.045)
    this.box(this.monitor, [W * 0.62, H * 0.5, 0.16], [0, y - 0.1, -0.15], shell, 0.07)
    this.box(this.monitor, [0.34, y - 0.2, 0.09], [0, (y - 0.2) / 2, -0.24], alu, 0.03)
    this.box(this.monitor, [Math.min(1.5, W * 0.72), 0.035, 0.86], [0, 0.018, -0.12], alu, 0.017)

    const glass = new THREE.PlaneGeometry(W, H)
    const picture = new THREE.MeshBasicMaterial({ map: this.target.texture })
    const screen = new THREE.Mesh(glass, picture)
    screen.position.set(0, y, 0)
    this.monitor.add(screen)
    this.junk.push(glass, picture)
  }

  private buildPrinter() {
    const p = this.printer
    const body = this.mat(0xdad4cb, 0.48, 0, { clearcoat: 0.25, clearcoatRoughness: 0.5 })
    const dark = this.mat(0x232020, 0.5)
    const black = this.mat(0x080707, 0.9)
    const paper = this.mat(0xf4f0e8, 0.92)
    const glossy = this.mat(0x0a0909, 0.08, 0, { clearcoat: 1 })

    // Lower and upper shells with a shadow gap between them.
    this.box(p, [2.2, 0.36, 1.7], [0, 0.2, 0], body, 0.07)
    this.box(p, [2.12, 0.05, 1.62], [0, 0.395, 0], black, 0.01)
    this.box(p, [2.2, 0.42, 1.52], [0, 0.63, -0.09], body, 0.09)
    this.box(p, [2.02, 0.03, 1.2], [0, 0.85, -0.18], dark, 0.014)
    // Output mouth.
    this.box(p, [1.62, 0.17, 0.1], [0, 0.42, 0.79], black, 0.02)
    this.box(p, [1.66, 0.035, 0.12], [0, 0.525, 0.79], dark, 0.015)
    // Tray, reaching out to catch the page.
    const tray = this.box(p, [1.6, 0.035, 1.55], [0, 0.17, 1.5], dark, 0.016)
    tray.rotation.x = 0.045
    this.box(p, [1.6, 0.13, 0.04], [0, 0.17, 2.27], dark, 0.018)
    // Paper waiting at the back.
    const feeder = new THREE.Group()
    this.box(feeder, [1.62, 0.86, 0.05], [0, 0.38, -0.05], dark, 0.02)
    this.box(feeder, [1.38, 1.0, 0.09], [0, 0.46, 0.03], paper, 0.006)
    this.box(feeder, [1.37, 1.0, 0.02], [0.012, 0.475, 0.09], paper, 0.004)
    feeder.position.set(0, 0.62, -0.7)
    feeder.rotation.x = -0.36
    p.add(feeder)
    // Panel.
    this.box(p, [0.46, 0.18, 0.03], [0.74, 0.67, 0.672], glossy, 0.014)
    this.led = new THREE.MeshStandardMaterial({ color: 0x3a2a10, emissive: 0xe8a33d, emissiveIntensity: 2.5 })
    this.junk.push(this.led)
    this.box(p, [0.1, 0.022, 0.012], [0.86, 0.67, 0.69], this.led, 0.006)
    this.box(p, [0.17, 0.05, 0.012], [0.65, 0.67, 0.69], dark, 0.006)

    // The page itself: rows of vertices that ride a path out of the mouth.
    const g = new THREE.PlaneGeometry(PAGE_W, PAGE_L, 1, 56)
    const map = canvasTexture(1024, Math.round((1024 * PAGE_L) / PAGE_W), drawPage)
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.94, side: THREE.DoubleSide })
    this.page = new THREE.Mesh(g, m)
    this.page.castShadow = this.page.receiveShadow = true
    this.page.frustumCulled = false
    p.add(this.page)
    this.junk.push(g, map, m)
  }

  private buildKeyboard() {
    const alu = this.mat(0x2b2827, 0.4, 0.7)
    const key = this.mat(0x171515, 0.6)
    const hot = this.mat(0xe8a33d, 0.5)
    this.box(this.keyboard, [2.0, 0.07, 0.72], [0, 0.045, 0], alu, 0.03)
    const g = new RoundedBoxGeometry(0.116, 0.05, 0.112, 3, 0.018)
    this.junk.push(g)
    const count = 14 * 4 + 8
    const keys = new THREE.InstancedMesh(g, key, count)
    const o = new THREE.Object3D()
    let i = 0
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 14; c += 1) {
        o.position.set(-0.884 + c * 0.136, 0.095, -0.262 + r * 0.131)
        o.updateMatrix()
        keys.setMatrixAt(i++, o.matrix)
      }
    }
    for (let c = 0; c < 8; c += 1) {
      const x = c < 4 ? -0.884 + c * 0.136 : 0.476 + (c - 4) * 0.136
      o.position.set(x, 0.095, 0.262)
      o.updateMatrix()
      keys.setMatrixAt(i++, o.matrix)
    }
    keys.castShadow = keys.receiveShadow = true
    this.keyboard.add(keys)
    this.box(this.keyboard, [0.79, 0.05, 0.112], [-0.0, 0.095, 0.262], key, 0.018)
    this.box(this.keyboard, [0.116, 0.052, 0.112], [-0.884, 0.0965, -0.262], hot, 0.018)
  }

  private buildInside() {
    // A shell rather than scene.background, which skips tone mapping and would
    // change brightness at the moment the camera arrives.
    const shell = new THREE.SphereGeometry(40, 24, 12)
    const dark = new THREE.MeshBasicMaterial({ color: 0x272323, side: THREE.BackSide, fog: false })
    this.inside.add(new THREE.Mesh(shell, dark))
    this.junk.push(shell, dark)
    this.inside.fog = new THREE.Fog(0x272323, 6, 24)
    const key = new THREE.DirectionalLight(0xfff1e0, 1.5)
    key.position.set(-3, 5, 6)
    const back = new THREE.DirectionalLight(0xcfd8ff, 0.55)
    back.position.set(5, -2, -4)
    this.inside.add(key, back, new THREE.AmbientLight(0xffffff, 0.12))

    const g = new THREE.PlaneGeometry(1.4, 1.98, 1, 14)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i) / 0.99
      pos.setZ(i, Math.sin(y * 1.9) * 0.17 + y * y * 0.12)
    }
    g.computeVertexNormals()
    const map = canvasTexture(512, 724, drawSheet)
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide })
    this.junk.push(g, map, m)
    const count = 64
    this.pages = new THREE.InstancedMesh(g, m, count)
    this.pages.frustumCulled = false
    // Deterministic scatter, so the composition is the same on every visit.
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    for (let i = 0; i < count; i += 1) {
      const z = -5 - rnd() * 17
      const spread = 1 + -z * 0.42
      this.drift.push({
        p: new THREE.Vector3((rnd() * 2 - 1) * spread * 1.5, (rnd() * 2 - 1) * spread, z),
        r: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6),
        v: 0.05 + rnd() * 0.12,
        s: 0.55 + rnd() * 0.7,
      })
    }
    this.inside.add(this.pages)

    // The home screen is a game of snake, so the monitor is already playing it.
    const cube = new RoundedBoxGeometry(0.44, 0.44, 0.44, 3, 0.05)
    this.snake = new THREE.InstancedMesh(cube, this.mat(0xe8a33d, 0.45, 0, { emissive: 0xe8a33d, emissiveIntensity: 0.22 }), 15)
    this.snake.frustumCulled = false
    this.junk.push(cube)
    this.inside.add(this.snake)
  }

  /** Lay the page along its path. 0 is hidden in the printer, 1 is resting on the tray. */
  private feed(t: number) {
    const pos = this.page.geometry.attributes.position
    const lead = t * (PAGE_L - 0.06)
    const rows = pos.count / 2
    for (let r = 0; r < rows; r += 1) {
      const s = lead - (1 - r / (rows - 1)) * PAGE_L
      // Out of the mouth it springs up a little, then its own weight takes it down.
      const y = s > 0 ? 0.43 + 0.2 * s - 0.155 * s * s : 0.43
      const z = s > 0 ? 0.82 + s * 0.955 : 0.82 + Math.max(s, -1.35)
      for (const c of [0, 1]) {
        const i = r * 2 + c
        pos.setXYZ(i, (c - 0.5) * PAGE_W, y, z)
      }
    }
    pos.needsUpdate = true
    this.page.geometry.computeVertexNormals()
  }

  // ── framing ──────────────────────────────────────────────────────────────
  resize(w: number, h: number) {
    if (!w || !h || (w === this.w && h === this.h)) return
    this.w = w
    this.h = h
    this.aspect = w / h
    const tall = this.aspect < TALL
    const dpr = Math.min(window.devicePixelRatio || 1, tall ? 2 : 1.75)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    this.screenH = tall ? 2.7 : 2.3
    this.screenY = this.screenH / 2 + (tall ? 0.42 : 0.62)
    const tw = Math.min(1600, Math.round(w * dpr))
    this.target.setSize(tw, Math.round(tw / this.aspect))

    this.monitor.position.set(tall ? 0.3 : 1.3, 0, -0.7)
    this.printer.position.set(tall ? -0.3 : -1.85, 0, tall ? 1.5 : 0.85)
    this.printer.rotation.y = tall ? 0.16 : 0.3
    this.printer.scale.setScalar(tall ? 0.6 : 1)
    this.keyboard.visible = !tall
    this.keyboard.position.set(1.5, 0, 1.2)
    if (this.console && this.preview) {
      this.preview.setSize(Math.round(w * dpr), Math.round(h * dpr))
      this.console.resize(this.aspect, this.preview.texture)
    }
    this.camera.aspect = this.inner.aspect = this.aspect
    this.inner.updateProjectionMatrix()
    const fog = this.outside.fog as THREE.Fog
    fog.near = tall ? 15 : 9
    fog.far = tall ? 27 : 19
    this.buildMonitor()
    this.plotSnake()
    this.place(0)
    this.kick()
  }

  /** A closed walk on a half-unit grid, sized to the screen it is seen through. */
  private plotSnake() {
    const wide = Math.max(2, Math.round(Math.min(5, 2.7 * this.aspect) / 0.5) - 1)
    const high = 4
    const turns = [
      [-wide, -high], [wide, -high], [wide, -1], [0, -1], [0, 2], [wide, 2], [wide, high], [-wide, high],
      [-wide, 1], [-wide + 2, 1], [-wide + 2, -2], [-wide, -2],
    ]
    this.path = []
    turns.forEach(([x, y], i) => {
      const [tx, ty] = turns[(i + 1) % turns.length]
      const n = Math.abs(tx - x) + Math.abs(ty - y)
      for (let k = 0; k < n; k += 1) this.path.push(new THREE.Vector2(x + Math.sign(tx - x) * k, y + Math.sign(ty - y) * k))
    })
  }

  /** Play the loading screen over the desk. Call before the first resize. */
  boot(done: () => void) {
    this.preview = new THREE.WebGLRenderTarget(16, 16, { samples: 4, type: THREE.HalfFloatType })
    this.console = new Console(this.outside.environment!)
    this.onBooted = done
  }

  skipBoot() {
    this.console?.skip()
    this.kick()
  }

  private endBoot() {
    this.console?.dispose()
    this.preview?.dispose()
    this.console = this.preview = null
    this.onBooted?.()
    this.onBooted = null
  }

  /** 0 is the desk, 1 is inside the screen. */
  setProgress(p: number) {
    this.progress = clamp(p)
    this.kick()
  }

  setPointer(x: number, y: number) {
    if (this.reduced) return
    this.pointer.set(x, y)
    this.kick()
  }

  private place(dt: number) {
    const k = this.reduced ? 1 : 1 - Math.exp(-dt * 9)
    this.shown = dt === 0 ? this.progress : mix(this.shown, this.progress, k)
    if (Math.abs(this.shown - this.progress) < 0.0004) this.shown = this.progress
    this.look.lerp(this.pointer, dt === 0 ? 1 : 1 - Math.exp(-dt * 4))

    const p = this.shown
    const tall = this.aspect < TALL
    // A short phone leaves a thinner band between the name and the button.
    const short = tall && this.h < 720
    this.feed(this.reduced ? 1 : mix(0.16, 1, clamp(p / 0.5)))

    const m = this.monitor.position
    const glass = new THREE.Vector3(m.x, this.screenY, m.z)
    const dist = this.screenH / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))

    // Desk, then a pass over the fresh page, then straight into the glass.
    const eye = [
      new THREE.Vector3(tall ? 0.7 : 0.4, tall ? 4.2 : 2.9, short ? 19.5 : tall ? 15.4 : 10.8),
      new THREE.Vector3(tall ? 0 : -1.1, tall ? 4.2 : 4.1, tall ? 7.4 : 6.6),
      new THREE.Vector3(glass.x, glass.y, glass.z + dist),
    ]
    const aim = [
      new THREE.Vector3(tall ? 0.1 : -0.35, tall ? 1.6 : 1.1, 0),
      new THREE.Vector3(tall ? -0.25 : -1.35, tall ? 0.5 : 0.5, tall ? 2.0 : 1.5),
      glass,
    ]
    const HALF = 0.5
    const seg = p < HALF ? 0 : 1
    const t = ease(seg === 0 ? p / HALF : (p - HALF) / (1 - HALF))
    this.camera.position.lerpVectors(eye[seg], eye[seg + 1], t)
    const at = new THREE.Vector3().lerpVectors(aim[seg], aim[seg + 1], t)

    // The pointer leans the desk a little, and has let go by the time we arrive.
    const free = 1 - ease(clamp((p - 0.55) / 0.4))
    this.camera.position.x += this.look.x * 0.35 * free
    this.camera.position.y += -this.look.y * 0.18 * free
    this.camera.lookAt(at)

    // Slide the picture so the copy has clear space, then centre it for the glass.
    const shiftY = seg === 0 ? mix(short ? 0.13 : tall ? 0.075 : -0.17, tall ? 0.14 : 0, t) : mix(tall ? 0.14 : 0, 0, t)
    const shiftX = seg === 0 ? mix(tall ? 0 : -0.115, tall ? 0 : 0.17, t) : mix(tall ? 0 : 0.17, 0, t)
    this.camera.setViewOffset(this.w, this.h, shiftX * this.w, shiftY * this.h, this.w, this.h)
    this.camera.updateProjectionMatrix()
  }

  // ── running ──────────────────────────────────────────────────────────────
  start() {
    this.running = true
    this.last = performance.now()
    this.kick()
  }

  stop() {
    this.running = false
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  private kick() {
    if (this.running && !this.raf) this.raf = requestAnimationFrame(this.frame)
  }

  private frame = (now: number) => {
    this.raf = 0
    if (!this.running) return
    const dt = Math.min(0.2, (now - this.last) / 1000)
    this.last = now
    this.place(dt)
    if (!this.reduced) this.clock += dt

    const o = new THREE.Object3D()
    this.drift.forEach((d, i) => {
      const span = 2 + -d.p.z * 0.9
      const y = ((((d.p.y + this.clock * d.v + span / 2) % span) + span) % span) - span / 2
      o.position.set(d.p.x + Math.sin(this.clock * d.v + i) * 0.3, y, d.p.z)
      o.rotation.set(d.r.x + this.clock * d.v * 0.9, d.r.y + this.clock * d.v * 0.6, d.r.z)
      o.scale.setScalar(d.s)
      o.updateMatrix()
      this.pages.setMatrixAt(i, o.matrix)
    })
    this.pages.instanceMatrix.needsUpdate = true
    // Square steps, never a glide: it has to move like the game does. It has
    // slipped away by the time the real one takes over.
    const size = 1 - ease(clamp((this.shown - 0.86) / 0.12))
    const step = this.reduced ? 20 : Math.floor(this.clock / 0.14)
    this.snake.visible = size > 0.01
    for (let i = 0; i < 15; i += 1) {
      const at = this.path[(((step - i) % this.path.length) + this.path.length) % this.path.length]
      o.position.set(at.x * 0.5, at.y * 0.5, -7)
      o.rotation.set(0, 0, 0)
      o.scale.setScalar(size * (i === 0 ? 1.12 : 1))
      o.updateMatrix()
      this.snake.setMatrixAt(i, o.matrix)
    }
    this.snake.instanceMatrix.needsUpdate = true

    const arrived = ease(clamp((this.shown - 0.6) / 0.4))
    this.inner.position.set(this.look.x * 0.7 * arrived, -this.look.y * 0.45 * arrived, 0)
    this.inner.lookAt(0, 0, -10)
    this.led.emissiveIntensity = this.shown < 0.5 && !this.reduced ? 2.2 + Math.sin(this.clock * 5) * 1.4 : 2.5

    const { console, preview } = this
    const arrivedInside = this.shown >= 1
    const world = () => {
      if (arrivedInside) this.renderer.render(this.inside, this.inner)
      else this.renderer.render(this.outside, this.camera)
    }
    if (!arrivedInside) {
      this.renderer.setRenderTarget(this.target)
      this.renderer.render(this.inside, this.inner)
      this.renderer.setRenderTarget(null)
    }
    if (console && preview) {
      const through = console.step(Math.min(dt, 0.1))
      // What lies beyond is only drawn once it can be seen.
      if (console.time > 3.4) {
        this.renderer.setRenderTarget(preview)
        world()
        this.renderer.setRenderTarget(null)
      }
      if (through) {
        world()
        this.endBoot()
      } else this.renderer.render(console.scene, console.camera)
    } else world()
    if (!this.reduced || this.console || this.shown !== this.progress) this.kick()
  }

  dispose() {
    this.stop()
    this.console?.dispose()
    this.preview?.dispose()
    this.junk.forEach((item) => item.dispose())
    this.target.dispose()
    this.pages.dispose()
    this.snake.dispose()
    this.renderer.dispose()
  }
}
