import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/**
 * The loading screen: a handheld console flies in, a cartridge drops into it,
 * it boots, and the camera goes through its screen. The screen is the same
 * trick as the monitor's: by the time the camera is inside it, what it shows is
 * the desk, drawn live, so there is no cut.
 */

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const smooth = (t: number) => t * t * (3 - 2 * t)
const out = (t: number) => 1 - (1 - t) ** 3
/** Overshoots, then settles: weight without a physics engine. */
const land = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2

const FLY = 1.15
const CLICK = 1.55
const BOOT = 1.75
const READY = 3.5
export const LENGTH = 4.6

const SW = 1.62
const SH = 1.46
const SY = 0.72
const FOV = 30
const PX = { w: 144, h: 130 }

export class Console {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 60)
  time = 0
  private body = new THREE.Group()
  private cart = new THREE.Group()
  private a!: THREE.Mesh
  private junk: { dispose(): void }[] = []
  private lcd = document.createElement('canvas')
  private ctx = this.lcd.getContext('2d')!
  private picture: THREE.CanvasTexture
  private glass: THREE.ShaderMaterial
  private glow: THREE.PointLight
  private aspect = 1
  private painted = -1

  constructor(env: THREE.Texture) {
    this.scene.background = new THREE.Color(0x131212)
    this.scene.environment = env
    this.scene.environmentIntensity = 0.62

    const key = new THREE.SpotLight(0xfff1e0, 150, 0, 0.6, 0.7)
    key.position.set(-3.5, 5, 6)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    key.shadow.bias = -0.0005
    key.shadow.normalBias = 0.02
    const rim = new THREE.DirectionalLight(0xe8a33d, 2.4)
    rim.position.set(4, 2, -4)
    this.glow = new THREE.PointLight(0xffc466, 0, 4)
    this.glow.position.set(0, SY, 0.9)
    this.scene.add(key, rim)
    this.body.add(this.glow)

    this.lcd.width = PX.w
    this.lcd.height = PX.h
    this.picture = new THREE.CanvasTexture(this.lcd)
    this.picture.colorSpace = THREE.SRGBColorSpace
    this.picture.magFilter = THREE.NearestFilter
    this.picture.generateMipmaps = false
    this.picture.minFilter = THREE.LinearFilter
    this.junk.push(this.picture)

    this.glass = new THREE.ShaderMaterial({
      uniforms: {
        lcd: { value: this.picture },
        desk: { value: null },
        through: { value: 0 },
        /** How much of the screen the window will see when the camera arrives. */
        crop: { value: new THREE.Vector2(1, 1) },
        grid: { value: 1 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `
        uniform sampler2D lcd; uniform sampler2D desk; uniform float through; uniform vec2 crop; uniform float grid;
        varying vec2 vUv;
        void main(){
          vec3 c = texture2D(lcd, vUv).rgb;
          vec2 cell = fract(vUv * vec2(${PX.w}.0, ${PX.h}.0));
          c *= mix(1.0, 0.8 + 0.2 * step(0.12, cell.x) * step(0.12, cell.y), grid);
          vec3 d = texture2D(desk, clamp((vUv - 0.5) / crop + 0.5, 0.0, 1.0)).rgb;
          gl_FragColor = vec4(mix(c, d, through), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    this.junk.push(this.glass)

    this.build()
    this.scene.add(this.body)
    this.paint(0)
  }

  private build() {
    const mat = (color: number, roughness: number, more: THREE.MeshPhysicalMaterialParameters = {}) => {
      const m = new THREE.MeshPhysicalMaterial({ color, roughness, ...more })
      this.junk.push(m)
      return m
    }
    const shell = mat(0x3b3635, 0.42, { clearcoat: 0.5, clearcoatRoughness: 0.35 })
    const black = mat(0x0c0b0b, 0.16, { clearcoat: 1 })
    const pad = mat(0x1c1a1a, 0.55)
    const cross = mat(0x57504d, 0.5)
    const amber = mat(0xe8a33d, 0.32, { clearcoat: 0.8 })
    const cream = mat(0xefe6d8, 0.6)

    const box = (g: THREE.Object3D, s: [number, number, number], at: [number, number, number], m: THREE.Material, r: number) => {
      const geo = new RoundedBoxGeometry(...s, 6, Math.min(r, ...s.map((v) => v / 2.02)))
      const mesh = new THREE.Mesh(geo, m)
      mesh.position.set(...at)
      mesh.castShadow = mesh.receiveShadow = true
      g.add(mesh)
      this.junk.push(geo)
      return mesh
    }
    const round = (r: number, d: number, at: [number, number, number], m: THREE.Material) => {
      const geo = new THREE.CylinderGeometry(r, r * 1.03, d, 48)
      const mesh = new THREE.Mesh(geo, m)
      mesh.rotation.x = Math.PI / 2
      mesh.position.set(...at)
      mesh.castShadow = mesh.receiveShadow = true
      this.body.add(mesh)
      this.junk.push(geo)
      return mesh
    }

    // Wide and even, with matching corners all round. The slot is in the top edge.
    box(this.body, [2.3, 3.7, 0.5], [0, 0, 0], shell, 0.24)
    box(this.body, [2.02, 1.92, 0.06], [0, SY + 0.02, 0.245], black, 0.028)
    const plane = new THREE.PlaneGeometry(SW, SH)
    const screen = new THREE.Mesh(plane, this.glass)
    screen.position.set(0, SY, 0.279)
    this.body.add(screen)
    this.junk.push(plane)

    round(0.44, 0.04, [-0.56, -0.86, 0.25], pad)
    box(this.body, [0.72, 0.23, 0.12], [-0.56, -0.86, 0.29], cross, 0.04)
    box(this.body, [0.23, 0.72, 0.12], [-0.56, -0.86, 0.29], cross, 0.04)
    round(0.215, 0.14, [0.34, -0.99, 0.28], amber)
    this.a = round(0.215, 0.14, [0.82, -0.73, 0.28], amber)
    box(this.body, [0.44, 0.13, 0.07], [-0.27, -1.52, 0.26], pad, 0.06)
    box(this.body, [0.44, 0.13, 0.07], [0.27, -1.52, 0.26], pad, 0.06)

    // The cartridge, with a label on the side that faces you.
    box(this.cart, [1.3, 1.15, 0.2], [0, 0, 0], pad, 0.05)
    box(this.cart, [1.06, 0.66, 0.02], [0, 0.12, 0.105], amber, 0.01)
    const label = document.createElement('canvas')
    label.width = 512
    label.height = 300
    const c = label.getContext('2d')!
    c.fillStyle = '#efe6d8'
    c.fillRect(0, 0, 512, 300)
    c.fillStyle = '#1d1303'
    c.fontStretch = 'expanded'
    c.font = '800 128px "Archivo Variable", sans-serif'
    c.textAlign = 'center'
    c.fillText('AyanOS', 256, 176)
    c.fillStyle = '#e8a33d'
    for (let i = 0; i < 7; i += 1) c.fillRect(128 + i * 38, 218, 32, 32)
    const art = new THREE.CanvasTexture(label)
    art.colorSpace = THREE.SRGBColorSpace
    art.anisotropy = 8
    const stick = new THREE.PlaneGeometry(0.98, 0.574)
    const paper = new THREE.MeshStandardMaterial({ map: art, roughness: 0.7 })
    const sticker = new THREE.Mesh(stick, paper)
    sticker.position.set(0, 0.12, 0.117)
    this.cart.add(sticker)
    this.junk.push(art, stick, paper, cream)
    this.body.add(this.cart)
  }

  resize(aspect: number, desk: THREE.Texture) {
    this.aspect = aspect
    this.camera.aspect = aspect
    this.glass.uniforms.desk.value = desk
    // The largest window-shaped piece of the screen, from its middle.
    const s = SW / SH
    this.glass.uniforms.crop.value.set(aspect > s ? 1 : aspect / s, aspect > s ? s / aspect : 1)
  }

  /** Jump to the dive, from wherever it is. */
  skip() {
    if (this.time < READY) this.time = READY
  }

  /** Moves on. Returns true once the camera is through. */
  step(dt: number): boolean {
    this.time += dt
    const t = this.time

    const fly = span(t, 0, FLY)
    const dive = smooth(span(t, READY, LENGTH))
    const turn = land(fly)
    const idle = Math.sin(t * 1.5) * (1 - dive)
    this.body.position.set(0, mix(-6.5, 0, out(fly)) + idle * 0.035 - this.bump(t) * 0.09, mix(-3, 0, out(fly)))
    this.body.rotation.set(
      mix(1.5, 0.1, turn) * (1 - dive),
      (mix(-4.6, -0.36, turn) + idle * 0.05) * (1 - dive),
      mix(0.7, 0.05, turn) * (1 - dive),
    )

    // Hangs above, then drops home and the whole machine takes the knock.
    const drop = span(t, FLY - 0.15, CLICK) ** 3
    this.cart.position.set(0, mix(3.35, 1.52, drop), -0.06)
    this.cart.rotation.y = (1 - drop) * 0.7
    this.cart.visible = t > 0.25
    this.a.position.z = 0.28 - 0.05 * Math.sin(Math.PI * span(t, BOOT - 0.12, BOOT + 0.1))

    this.glow.intensity = t > BOOT ? 1.8 * (1 - dive) : 0
    // Forty milliseconds a frame: it should look like a small machine thinking.
    const frame = Math.floor(t / 0.04)
    if (frame !== this.painted) {
      this.painted = frame
      this.paint(t)
    }
    this.glass.uniforms.through.value = smooth(span(t, READY + 0.55, LENGTH - 0.12))
    this.glass.uniforms.grid.value = 1 - dive

    // Far enough back to see all of it, whatever shape the window is.
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const far = Math.max(2.5 / tan, 1.62 / tan / this.aspect)
    const crop = this.glass.uniforms.crop.value as THREE.Vector2
    const near = (SH * crop.y) / 2 / tan
    const z = mix(far, near + 0.279, dive)
    const y = mix(0.35, SY, dive)
    this.camera.position.set(0, y, z)
    this.camera.lookAt(0, y, 0)
    this.camera.updateProjectionMatrix()
    return t >= LENGTH
  }

  private bump(t: number) {
    const k = span(t, CLICK, CLICK + 0.3)
    return k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0
  }

  /** The console's own screen, drawn at its own low resolution. */
  private paint(t: number) {
    const c = this.ctx
    const { w, h } = PX
    c.fillStyle = t < BOOT ? '#080707' : '#1a1206'
    c.fillRect(0, 0, w, h)
    if (t >= BOOT) {
      const on = span(t, BOOT, READY - 0.15)
      // AYAN in blocks, a column at a time.
      const word = ['.#..#.#..#..#..#', '#.#.#.#.#.#.##.#', '###..#..###.#.##', '#.#..#..#.#.#..#', '#.#..#..#.#.#..#']
      const s = 7
      const x0 = Math.round((w - word[0].length * s) / 2)
      const shown = Math.floor(span(on, 0, 0.42) * 17)
      word.forEach((row, y) =>
        [...row].forEach((dot, x) => {
          if (dot !== '#' || x >= shown) return
          c.fillStyle = x === shown - 1 ? '#fff1d6' : '#e8a33d'
          c.fillRect(x0 + x * s, 30 + y * s, s - 1, s - 1)
        }),
      )
      // The loading bar is a snake with somewhere to be.
      const go = span(on, 0.25, 1)
      const cells = 16
      const full = Math.floor(go * cells)
      for (let i = 0; i < cells; i += 1) {
        c.fillStyle = i < full ? (i === full - 1 ? '#fff1d6' : i % 2 ? '#c4821f' : '#e8a33d') : '#3a2a10'
        c.fillRect(8 + i * 8, 86, 7, 7)
      }
      c.fillStyle = '#e8a33d'
      c.font = '10px "JetBrains Mono Variable", monospace'
      c.textAlign = 'center'
      c.textBaseline = 'top'
      c.fillText(go >= 1 ? 'READY' : `LOADING ${Math.round(go * 100)}%`, w / 2, 102)
    }
    this.picture.needsUpdate = true
  }

  dispose() {
    this.junk.forEach((item) => item.dispose())
  }
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t
}
