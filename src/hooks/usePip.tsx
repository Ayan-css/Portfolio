import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { ProjectId } from '@/lib/types'

interface PipApi {
  id: ProjectId | null
  large: boolean
  /** Start a project running in the floating player. */
  play: (id: ProjectId, large?: boolean) => void
  setLarge: (large: boolean) => void
  stop: () => void
}

const PipContext = createContext<PipApi | null>(null)

export function PipProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ id: ProjectId | null; large: boolean }>({ id: null, large: false })
  const play = useCallback((id: ProjectId, large = false) => setState({ id, large }), [])
  const setLarge = useCallback((large: boolean) => setState((s) => ({ ...s, large })), [])
  const stop = useCallback(() => setState({ id: null, large: false }), [])
  const value = useMemo(() => ({ ...state, play, setLarge, stop }), [state, play, setLarge, stop])
  return <PipContext value={value}>{children}</PipContext>
}

export function usePip(): PipApi {
  const ctx = useContext(PipContext)
  if (!ctx) throw new Error('usePip must be used inside <PipProvider>')
  return ctx
}
