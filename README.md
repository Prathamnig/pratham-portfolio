# Pratham's portfolio

A showroom-style portfolio for a Roblox developer. Plain HTML, CSS and JavaScript modules, with Three.js for the 3D. There is nothing to install or build.

## Run it on your computer

Double-click `start.bat`. It opens the site in your browser (it needs Python or Node.js installed). Opening `index.html` directly will not work, because browsers block JavaScript modules on `file://` pages.

Or from a terminal in this folder: `python -m http.server 5178`, then visit http://localhost:5178.

## Put it online

- **Netlify:** go to app.netlify.com/drop and drag this whole folder onto the page.
- **GitHub Pages:** create a repository, upload everything in this folder (including `.nojekyll`), then Settings > Pages > Deploy from a branch > `main` and `/ (root)`.

All paths are relative, so it works in a subfolder too.

## Placeholders to replace

All of them are in `scripts/content.js`. Anything written in `[square brackets]` shows on the site with a dashed outline until you replace it.

| What | Where in `content.js` |
|---|---|
| About me, three paragraphs | `about.story` |
| "Best at" and "Based in" facts | `about.facts` |
| Any game description or journey text still in `[brackets]` | `games`, `journey` |
| What people should write to you about | `contact.intro` |
| Discord and YouTube links | `contact.links` |
| Email address | `contact.email` |
| Contact form delivery (optional) | `contact.formEndpoint`, e.g. a Formspree form URL. With only an email set, the form opens the visitor's mail app |

Visit and like counts are typed in, not live. Update the numbers and `statsDate` together.

## Swap in your own things

| Asset | Where |
|---|---|
| Game pictures (16:9) | Put them in `assets/games/`, then set `thumb` on the game. No picture: the card shows initials |
| Which games are large | `featured: true` in `content.js` |
| Avatar (square, transparent) | `assets/avatars/prathamnig.webp` |
| Colours | `styles/tokens.css`, and `FINISHES` in `scripts/scene/scene.js` for the car paint and lamps |
| The car | `scripts/scene/car.js` |
| Sounds | `scripts/sound.js` (all generated in the browser, no audio files) |
| Fonts | `assets/fonts/`. The 3D name uses `mona-expanded.typeface.json` |

## Where each feature lives

| # | Component | File | Main function | Sound |
|---|---|---|---|---|
| 1 | Toggle Squash | `components/toggle-squash.js` | `initToggle` | `squash`, `toggle` |
| 2 | Hold to Confirm | `components/hold-to-confirm.js` | `initHold` | starter motor, then engine |
| 3 | Magnetic Button | `components/magnetic.js` | `initMagnetic` | `magnet` |
| 4 | Tab Pill Glide | `components/tab-pill.js` | `initTabs` | `glide` |
| 5 | Skeleton Handoff | `components/skeleton-handoff.js` | `initSkeletons` | `handoff` |
| 6 | Button to Progress | `components/button-progress.js` | `runProgress` | `start`, `done` |
| 7 | Origin-Aware Menu | `components/origin-menu.js` | `openMenu` | `open`, `close` |
| 8 | Search Expand | `components/search-expand.js` | `initSearch` | `expand` |
| 9 | Velocity Tilt | `components/velocity-tilt.js` | `initTilt` | `tilt` |
| 10 | Liquid Heart | `components/liquid-heart.js` | `initHearts` | `heart` |

| Scroll and 3D | Where |
|---|---|
| Smooth scrolling | `scroll.js`, `initScroll` |
| Sections move toward you going down, away going up | `scroll.js`, `applyDepth` |
| Reveals that undo when you scroll back up | `scroll.js`, `watchReveals` |
| Camera path through the hall of light | `scene/scene.js`, `layoutKeys` and `sample` |
| Pinned year | `scroll.js`, `setYear` |
| Lights up for Journey | `scroll.js` sets `is-day`; colours in `tokens.css` |
| Car paint and page theme | `main.js`, finish picker; `scene.js`, `setFinish` |
| Drag to turn the car | `scene/scene.js` |
| Reduced motion | follows the system setting, or the Motion switch in settings; the scene becomes still images |

Files under "Component" are inside `scripts/`.

## Credits

Three.js (MIT, licence in `scripts/vendor/`). Mona Sans by GitHub (SIL Open Font License 1.1). Not affiliated with Roblox Corporation.
