/** The 12 columns that the landing, the windows and the player all sit on. */
export function columns(vw: number) {
  const margin = vw < 861 ? 20 : vw < 1200 ? 32 : 48
  const gap = vw < 861 ? 12 : 24
  const col = (vw - margin * 2 - gap * 11) / 12
  return {
    margin,
    gap,
    /** Left edge of a column, counting from 1. */
    x: (start: number) => margin + (start - 1) * (col + gap),
    /** Width of a run of columns. */
    w: (span: number) => span * col + (span - 1) * gap,
  }
}
