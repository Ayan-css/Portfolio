import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { WindowManagerProvider, useWindows } from '@/hooks/useWindowManager'
import { SkillFilterProvider } from '@/hooks/useSkillFilter'
import { PipProvider, usePip } from '@/hooks/usePip'
import type { GameId } from '@/lib/arcade'
import { useShortcuts } from '@/hooks/useShortcuts'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { Desktop } from '@/components/os/Desktop'
import { CommandPalette } from '@/components/os/CommandPalette'
import { ContextMenu } from '@/components/os/ContextMenu'

interface Props {
  /** True once the visitor has arrived, not while the camera is still moving. */
  inside: boolean
  onLeave: () => void
}

export function AyanOS(props: Props) {
  return (
    <WindowManagerProvider>
      <SkillFilterProvider>
        <PipProvider>
          <Shell {...props} />
        </PipProvider>
      </SkillFilterProvider>
    </WindowManagerProvider>
  )
}

/** Inside the providers, so shortcuts and the palette can drive everything. */
function Shell({ inside, onLeave }: Props) {
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [gameId, setGameId] = useState<GameId>('snake')
  const { closeAll } = useWindows()
  const { play, stop } = usePip()
  const isMobile = useIsMobile()
  const greeted = useRef(false)

  const togglePalette = useCallback(() => setPaletteOpen((v) => !v), [])
  const closePalette = useCallback(() => setPaletteOpen(false), [])
  const openPalette = useCallback(() => setPaletteOpen(true), [])

  // Arrive to a game already playing itself, with PrintOK running beside it.
  useEffect(() => {
    if (!inside || greeted.current || isMobile || window.innerWidth <= 1180) return
    const later = setTimeout(() => {
      greeted.current = true
      play('printok')
    }, 350)
    return () => clearTimeout(later)
  }, [inside, isMobile, play])

  /** Clear the desk and go back to the arcade, changing game if asked. */
  const playGame = useCallback(
    (id?: GameId) => {
      closeAll()
      stop()
      if (id) setGameId(id)
    },
    [closeAll, stop],
  )

  useShortcuts({
    enabled: inside,
    paletteOpen,
    togglePalette,
    closePalette,
  })

  return (
    <>
      <Desktop
        onOpenPalette={openPalette}
        paletteOpen={paletteOpen}
        gameId={gameId}
        onGame={setGameId}
        onPlay={() => playGame()}
        onLeave={onLeave}
      />
      <AnimatePresence>
        {paletteOpen && (
          <CommandPalette onClose={closePalette} onLeave={onLeave} onGame={playGame} />
        )}
      </AnimatePresence>
      {inside && !isMobile && <ContextMenu onOpenPalette={openPalette} />}
    </>
  )
}
