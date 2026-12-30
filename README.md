# ayanansari.vercel.app

Ayan Ansari's portfolio. A desk in 3D, with a printer and a monitor. Scroll and the
printer feeds out a page, the camera passes over it and flies into the screen, and
**AyanOS** opens around you. Its home screen is a game of Snake where the pellets are
the projects. Eat one and it runs.

```
npm install
npm run dev        # http://localhost:5173
npm run verify     # typecheck, production build and tests
```

## The projects run for real

Nothing is rebuilt or recorded. `LivePip` is a picture-in-picture player holding the
actual site, which you can drag, enlarge and use.

| Project | What the player shows |
|---|---|
| PrintOK | `printok.store`, once PrintOK allows it (see below). Until then, a picture of it |
| Stacky | `stackynotes.vercel.app` |
| Jamaat Saathi | Its own interactive preview with made-up names, in `public/live/`. The real app is private and refuses to be framed, and should stay that way |

**PrintOK and framing.** PrintOK tells browsers that no other site may show it in a
frame. To make an exception for this site on its home page only, add this to
`apps/customer-web/public/_headers` in the PrintOK repository:

```
/
  ! X-Frame-Options
  Content-Security-Policy: frame-ancestors 'self' https://ayanansari.vercel.app
```

`api/embeddable.js` checks for it, and the player switches to the live site by itself.
Payment, dashboard and admin pages stay blocked.

## Where things are

```
api/embeddable.js            asks PrintOK's headers whether it can be framed
src/
  three/Stage.ts             the 3D: desk, printer, page, monitor, and the world inside it
  components/landing/        the headline, the one button, the scroll journey
  components/os/             AyanOS: windows, dock, player, desktop game, handheld
  lib/snake.ts               the game's rules and drawing, shared by desktop and phone
  lib/grid.ts                the 12 columns everything sits on
  data/*.json                all the copy
```

- **Three text sizes, one accent.** `--text-head`, `--text-sub` and `--text-body` in
  `index.css` are the only sizes. Amber is the only accent. Projects keep their own
  colours, on their own icons, cartridges and players.
- **The monitor has the browser window's proportions.** What it shows is rendered to a
  texture, so when the camera reaches the glass the two pictures line up exactly.
- **On a phone** the desktop becomes a handheld console. The projects are cartridges.

## Playing

| | Desktop | Phone |
|---|---|---|
| Steer | arrows or WASD | D-pad, or swipe the screen |
| Pause | space | A |
| Run the project you ate | runs by itself | B |

On the desktop, the gap in the arena's left wall leads out. Drive into an icon or a
dock button to open it.

## Shortcuts

`⌘K` command palette, `⌘1` to `⌘4` windows, `Esc` close, `⌘Enter` maximise.
Adding `#os` to the address goes straight inside.

## Settings

The contact form uses [EmailJS](https://www.emailjs.com). Copy `.env.example` to `.env`
and fill in the three values, which are public by design. Without them the form opens
the visitor's own mail app with the message written.

## Accessibility

`prefers-reduced-motion` stops the drift, the letter animation and the self-playing
game, and the button goes straight in. Without WebGL the page works on a plain
background. Everything is reachable by keyboard.
