/** The loading console's display, shared by the 3D console and the flat one. */
export const LCD = { w: 144, h: 130 }
export const BOOT = 1.75
export const READY = 3.5

const span = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))
// AYAN in blocks, drawn a column at a time.
const WORD = ['.#..#.#..#..#..#', '#.#.#.#.#.#.##.#', '###..#..###.#.##', '#.#..#..#.#.#..#', '#.#..#..#.#.#..#']

export function drawLcd(c: CanvasRenderingContext2D, t: number) {
  const { w, h } = LCD
  c.fillStyle = t < BOOT ? '#080707' : '#1a1206'
  c.fillRect(0, 0, w, h)
  if (t < BOOT) return
  const on = span(t, BOOT, READY - 0.15)
  const s = 7
  const x0 = Math.round((w - WORD[0].length * s) / 2)
  const shown = Math.floor(span(on, 0, 0.42) * 17)
  WORD.forEach((row, y) =>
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
