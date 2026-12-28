# All Tracker: full guide

Stats tracker for CS2, Valorant and Deadlock. Windows desktop app (Rust) with an Apple-style HTML/JS UI in `web/` (dark, light or match system).

- **CS2**: [Leetify](https://leetify.com/app/developer) public API (free key). Links to Leetify, csstats.gg, tracker.gg.
- **Valorant**: [HenrikDev](https://docs.henrikdev.xyz) API (free key). Links to tracker.gg, op.gg.
- **Deadlock**: [deadlock-api.com](https://deadlock-api.com) (no key). Links to Statlocker, deadlocktracker.gg, tracklock.gg.

![UI](docs/ui.png)

## Features

- Game pages split into tabs (Overview with your last 5 matches, Matches, Stats, All-time).
- Overview dashboard and session tracker (resets at a chosen hour), with a tilt warning after 3 losses in a row and a hot-streak note after 3 wins. "This week" recap per game (matches, win rate, K/D vs the week before). Welcome screen on first start.
- Performance chart (metric tabs, hover), skills panel (Leetify rings + 14 skill gauges, Valorant hit zones, Deadlock farming), streaks.
- Valorant round stats from every round: KAST, first bloods/deaths, clutches, multi-kills, plants/defuses, win rate by buy (pistol, eco, half, full); round-by-round timeline on each match. Match scoreboard shows agent icon, level, premade party, current and peak rank with rank icons, KAST and first kills for every player.
- Deadlock match deep dive: souls-over-time graph for all 12 players, damage and healing, your item build with buy/sell times; usual build per hero on your profile.
- Activity heatmap for the last year (won/lost most per day) and best time to play (win rate by weekday and time of day), on the All-time tab.
- Match history saved on your PC: all-time records (best game, most kills, longest win streak), longer performance charts, all-time map stats. Included in backup export.
- Valorant agents (win rate, K/D, ACS, KAST, first bloods per agent) and kills by weapon.
- Goals: set a target for any stat tile (or a Valorant rank), see progress bars, get a notification when you reach it.
- Map / agent / hero breakdown with insights (best and weakest map, streaks).
- Steam avatars, names and VAC flags on profiles and scoreboards (PC app, no key).
- Player lookup for teammates and enemies: click any name on a scoreboard, or search in Players. Compare with yourself.
- Friends list: star players to follow their rank and form on the Overview; one-click compare.
- Share: copy a stat card image (rank, key stats, form) for Discord.
- Live tracking: CS2 via Game State Integration, Valorant via the Riot Client local API (map, score, and a live lobby: your team in agent select, all 10 players in game with agent, level, current and peak rank; streamer-mode names stay hidden), Deadlock via the active-matches API.
- Phone view (off by default): scan a QR code to open a page on your home Wi-Fi with the live card, your Valorant shop and night market, stats, last match and music controls. The PC must be on.
- Phone website (optional): the Valorant shop and all stats anywhere, with the PC off. Runs on your own free Cloudflare account, see [Phone website](#phone-website).
- Replay manager: download Deadlock replays by match ID or any `replay*.valve.net` link (CS2 share links from Leetify/Steam), list, launch, copy the `playdemo` console command, rename, delete, star, auto-delete old replays.
- Tools: crosshair studio (CS2 `CS…` and legacy `CSGO-…` codes, Valorant `0;P;…` codes, live preview, saved library, pro crosshairs with source and date) and a sensitivity converter (cm/360, eDPI).
- Customisable layout: reorder (drag or arrows) and hide sections, hide stat tiles, per page. Accent colour, compact density, square corners, icon-only sidebar.
- Settings, data export/import, auto updater.
- Keyboard: `Ctrl+K` or `/` command palette, `1`–`8` pages, `R` refresh.

![Crosshair](docs/crosshair.png)

## Install

Download `AllTracker-x.y.z-setup.exe` from Releases. Per-user install, no admin. The app checks for updates and installs them silently.
On first start it finds every CS2 install through Steam and writes `gamestate_integration_alltracker.cfg`. Restart CS2 once.

## Phone website

`site/worker.js` is a small Cloudflare Worker that serves `web/` and answers the shop. One deployment is for one person.

1. Fork this repo (skip if it is yours). On [dash.cloudflare.com](https://dash.cloudflare.com) open Workers & Pages, Create application, GitHub, and pick the repo. Keep the name `all-tracker`, then Save and Deploy. Cloudflare creates the storage itself.
2. Copy the address it shows, like `https://all-tracker.yourname.workers.dev`.
3. In the PC app open Settings, Phone & Discord, Phone website. Paste the address, press Connect and sign in to Riot.
4. Scan the QR code with your phone and add that first page to your home screen.

What is stored: Riot's sign-in cookie and your stats settings, encrypted with a key that only the PC app and the phone link hold. The server uses that key while it checks the shop, so whoever controls the Cloudflare account could change the code and take the cookie. Anyone with the phone link sees your shop and stats API keys. Riot does not support this and may block it. When the sign-in expires, press Sign in again in the PC app; the phone link stays the same.

Test: `node site/worker.test.mjs`.

## Build

```
cd desktop
cargo build --release
```

The `web/` files are embedded into the exe at compile time. The app serves them on `127.0.0.1:3417`.
`/api/*` needs an `X-AT` header and the right Host; GSI posts need the token.

Installer (needs NSIS): `makensis /DVERSION=0.2.0 installer/setup.nsi`.

## Release

1. Bump `version` in `desktop/Cargo.toml` and commit.
2. `git tag v0.2.0 && git push origin v0.2.0`.

`.github/workflows/release.yml` checks the tag matches the Cargo version, builds on Windows, makes the setup and publishes the GitHub release.
The updater reads `releases/latest` of this repo, so the repo must be public for updates to work.

![Replays](docs/replays.png)
