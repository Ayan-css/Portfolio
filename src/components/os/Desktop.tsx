import { useRef } from 'react'
import { AnimatePresence } from 'framer-motion'
import { LogOut } from 'lucide-react'
import { useWindows } from '@/hooks/useWindowManager'
import { useIsMobile } from '@/hooks/useMediaQuery'
import { usePip } from '@/hooks/usePip'
import { Window } from './Window'
import { Dock } from './Dock'
import { DesktopIcons } from './DesktopIcons'
import { WINDOW_CONTENT } from './registry'
import { DesktopGame } from './DesktopGame'
import { Handheld } from './Handheld'
import type { GameId } from '@/lib/arcade'
import { LivePip } from './LivePip'

interface DesktopProps {
  onOpenPalette: () => void
  /** The game gives up the keyboard while the palette has it. */
  paletteOpen: boolean
  gameId: GameId
  onGame: (id: GameId) => void
  /** Clear everything away and go back to the game. */
  onPlay: () => void
  onLeave: () => void
}

/** Transparent on purpose: the drifting pages behind it are the wallpaper. */
export function Desktop({ onOpenPalette, paletteOpen, gameId, onGame, onPlay, onLeave }: DesktopProps) {
  const { windows, topId } = useWindows()
  const { id: running, large } = usePip()
  const surface = useRef<HTMLDivElement>(null)
  const isMobile = useIsMobile()

  // On mobile only the focused window is on screen — stacked sheets would trap scroll.
  const visible = windows.filter((win) => !win.minimized && (!isMobile || win.id === topId))
  // A small player can sit beside the game. A large one covers it.
  const clear = visible.length === 0 && !(running && large)

  return (
    <div className="relative h-full w-full overflow-hidden">
      {isMobile ? (
        <Handheld shown={clear} gameId={gameId} onGame={onGame} onLeave={onLeave} />
      ) : (
        <button type="button" onClick={onLeave} className="desk-leave">
            <LogOut size={17} strokeWidth={1.8} />
            Leave
          </button>
      )}

      <div ref={surface} className={`absolute inset-0 bottom-[84px] ${isMobile ? 'pointer-events-none' : ''}`}>
        {!isMobile && <DesktopIcons />}

        <AnimatePresence>
          {visible.map((win) => {
            const Content = WINDOW_CONTENT[win.id]
            return (
              <Window key={win.id} win={win} bounds={surface}>
                <Content />
              </Window>
            )
          })}
        </AnimatePresence>
      </div>

      {/* Kept mounted: opening something pauses the run rather than ending it. */}
      {!isMobile && <DesktopGame active={clear && !paletteOpen} shown={clear} gameId={gameId} onGame={onGame} />}

      <Dock onOpenPalette={onOpenPalette} onPlay={onPlay} playing={clear} />
      <LivePip />
    </div>
  )
}
