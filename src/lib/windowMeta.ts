/**
 * Every window in AyanOS, declared once. Holds no components, so both the
 * window manager and the content registry can import it without a cycle.
 */
export const WINDOWS = {
  // col and span place each window on the 12-column grid. Column 1 is the icons',
  // and 9 to 12 are left for the player, so the two never fight.
  about: { label: 'About', title: 'About', col: 2, span: 6, h: 640, dock: true },
  projects: { label: 'Projects', title: 'Projects', col: 2, span: 7, h: 640, dock: true },
  stack: { label: 'Stack', title: 'Stack', col: 2, span: 7, h: 600, dock: true },
  contact: { label: 'Contact', title: 'Contact', col: 2, span: 6, h: 620, dock: true },
  printok: { label: 'How PrintOK works', title: 'How PrintOK works', col: 2, span: 7, h: 700, dock: false },
} as const

export type WindowId = keyof typeof WINDOWS

export const DOCK_ITEMS = (Object.keys(WINDOWS) as WindowId[]).filter((id) => WINDOWS[id].dock)
