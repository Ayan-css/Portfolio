import { profile, projects } from './data'
import { GAMES, type GameId } from './arcade'
import type { ProjectId } from './types'
import { isStill, setMotion } from './motion'
import { asset } from './asset'
import { WINDOWS, type WindowId } from './windowMeta'

export interface Command {
  id: string
  label: string
  hint: string
  group: 'Go to' | 'Play' | 'Open' | 'System'
  /** Extra search terms that aren't in the visible label. */
  keywords?: string
  /** Returning a string prints it in the palette instead of closing it. */
  run: () => string | void | Promise<string | void>
}

interface Deps {
  open: (id: WindowId) => void
  closeAll: () => void
  play: (id: ProjectId) => void
  onLeave: () => void
  onGame: (id: GameId) => void
}

/**
 * The resume command should never hand someone a 404 disguised as a download —
 * check the file is actually there first, then click a synthetic link.
 */
async function downloadResume(): Promise<string | void> {
  try {
    const res = await fetch(asset(profile.resume), { method: 'HEAD' })
    if (!res.ok) throw new Error(String(res.status))
  } catch {
    return `The resume isn’t available right now. Email ${profile.email} for a copy.`
  }
  const a = document.createElement('a')
  a.href = asset(profile.resume)
  a.download = 'ansari-mohd-ayan-nasiruddin-resume.pdf'
  a.click()
}

export function buildCommands({ open, closeAll, play, onLeave, onGame }: Deps): Command[] {
  const navigation: Command[] = (Object.keys(WINDOWS) as WindowId[]).map((id) => ({
    id: `open:${id}`,
    label: WINDOWS[id].label,
    hint: WINDOWS[id].title,
    group: WINDOWS[id].dock ? 'Go to' : 'Open',
    keywords: id,
    run: () => open(id),
  }))

  const links: Command[] = [
    ...projects.map((project): Command => ({
      id: `run:${project.id}`,
      label: `Run ${project.name}`,
      hint: 'in the player',
      group: 'Open',
      keywords: 'live demo site project pip',
      run: () => play(project.id),
    })),
    {
      id: 'link:github',
      label: 'GitHub',
      hint: profile.githubHandle,
      group: 'Open',
      keywords: 'github source repo code',
      run: () => {
        window.open(profile.github, '_blank', 'noopener')
      },
    },
    {
      id: 'link:mail',
      label: 'Email Ayan',
      hint: profile.email,
      group: 'Open',
      keywords: 'email contact hire',
      run: () => {
        window.location.href = `mailto:${profile.email}`
      },
    },
  ]

  const system: Command[] = [
    {
      id: 'sys:resume',
      label: 'Download resume',
      hint: 'PDF',
      group: 'System',
      keywords: 'cv download resume',
      run: downloadResume,
    },
    {
      id: 'sys:closeall',
      label: 'Close all windows',
      hint: '',
      group: 'System',
      keywords: 'close clear quit',
      run: () => closeAll(),
    },
    {
      id: 'sys:motion',
      label: isStill() ? 'Turn animations on' : 'Turn animations off',
      hint: '',
      group: 'System',
      keywords: 'motion animation reduce still play stop',
      run: () => setMotion(isStill()),
    },
    {
      id: 'sys:leave',
      label: 'Leave AyanOS',
      hint: 'back to the desk',
      group: 'System',
      keywords: 'exit quit reboot out landing',
      run: onLeave,
    },
    {
      id: 'sys:coffee',
      label: 'sudo make coffee',
      hint: '',
      group: 'System',
      keywords: 'easter egg coffee',
      run: () => 'make: *** No rule to make target `coffee`. Error 418, I am a teapot.',
    },
  ]

  const games: Command[] = GAMES.map(({ id, name }) => ({
    id: `game:${id}`,
    label: `Play ${name}`,
    hint: '',
    group: 'Play',
    keywords: 'game arcade',
    run: () => onGame(id),
  }))

  return [...navigation, ...games, ...links, ...system]
}

/** Substring match across label, hint and keywords. Fuzzy ranking would be a dependency for nothing. */
export function filterCommands(commands: Command[], query: string): Command[] {
  const q = query.trim().toLowerCase()
  if (!q) return commands
  return commands.filter((c) =>
    `${c.label} ${c.hint} ${c.keywords ?? ''}`.toLowerCase().includes(q),
  )
}
