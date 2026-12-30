/**
 * Whether things move. A device can ask for less motion, and that is the
 * starting point, but many laptops ask without their owner ever choosing it, so
 * the visitor can overrule it here and the choice is remembered.
 */
const KEY = 'ayanos:motion'
const QUERY = '(prefers-reduced-motion: reduce)'
const listeners = new Set<() => void>()

let choice: 'on' | 'off' | null = null
try {
  const saved = localStorage.getItem(KEY)
  if (saved === 'on' || saved === 'off') choice = saved
} catch {
  /* storage can be blocked; the device's own setting still applies */
}

/** What the device asks for, whatever has been chosen here. */
export const deviceIsStill = () => typeof window !== 'undefined' && window.matchMedia(QUERY).matches
export const isStill = () => (choice ? choice === 'off' : deviceIsStill())

function apply() {
  document.documentElement.toggleAttribute('data-still', isStill())
  listeners.forEach((listener) => listener())
}

export function setMotion(on: boolean) {
  choice = on ? 'on' : 'off'
  try {
    localStorage.setItem(KEY, choice)
  } catch {
    /* it still applies until the page is closed */
  }
  apply()
}

export function onMotionChange(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

if (typeof window !== 'undefined') {
  window.matchMedia(QUERY).addEventListener('change', apply)
  apply()
}
