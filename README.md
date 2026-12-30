# ayanansari.vercel.app

Ayan Ansari's portfolio. A handheld console loads the page and you go through its
screen to a desk in 3D, with a printer and a monitor. Scroll and the
printer feeds out a page, the camera passes over it and flies into the screen, and
**AyanOS** opens around you. Its home screen is an arcade where the projects are the
prizes. Reach one and it runs.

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
  three/Console.ts           the loading screen: the console, its cartridge and its display
  three/Stage.ts             the 3D: desk, printer, page, monitor, and the world inside it
  components/landing/        the headline, the one button, the scroll journey
  components/os/             AyanOS: windows, dock, player, desktop game, handheld
  lib/arcade.ts              the games: Bricks, Paper Plane, Paise, and Snake's wrapper
  lib/snake.ts               Snake's rules and drawing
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

Four games, all written for this site: **Snake**, **Bricks**, **Paper Plane** and
**Paise**, where you merge coins and every amount is a whole number of paise. The
console and the handheld are an original design. This is not an emulator and runs no
cartridge files. To add a game, write a `Cabinet` in `lib/arcade.ts` and list it in
`GAMES`.

| | Desktop | Phone |
|---|---|---|
| Move | arrows or WASD | D-pad, or the screen itself |
| Main button | space | A |
| Pause | P | Pause |
| Change game | the tabs above the game | Next game |
| Run the project you reached | runs by itself | B |

In Snake on the desktop, the gap in the arena's left wall leads out. Drive into an icon or a
dock button to open it.

## Shortcuts

`⌘K` command palette, `⌘1` to `⌘4` windows, `Esc` close, `⌘Enter` maximise.
Adding `#os` to the address goes straight inside.

## Settings

The contact form uses [EmailJS](https://www.emailjs.com). Copy `.env.example` to `.env`
and fill in the three values, which are public by design. Without them the form opens
the visitor's own mail app with the message written.

## Motion and 3D

- **A device can ask for less motion.** The page then starts still and shows a
  **Play animations** button. The visitor's choice is remembered (`lib/motion.ts`), and
  can be changed later from the command palette.
- **Where 3D is blocked**, `FlatConsole` builds the console from page elements instead.
  It plays the same loading screen, then sits beside the headline playing snake.
- Everything is reachable by keyboard.
