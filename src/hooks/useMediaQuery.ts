import { useSyncExternalStore } from 'react'
import { isStill, onMotionChange } from '@/lib/motion'

/** Native matchMedia, subscribed the React 18+ way. No resize listeners, no lib. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

/** Below this width the desktop metaphor stops being usable and windows become sheets. */
export const useIsMobile = () => useMediaQuery('(max-width: 860px)')

/** The device's setting, unless the visitor has overruled it here. */
export const useReducedMotion = () => useSyncExternalStore(onMotionChange, isStill, () => false)
