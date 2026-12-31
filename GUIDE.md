# All Tracker: full guide

Stats tracker for CS2, Valorant and Deadlock. Windows desktop app (Rust) with an Apple-style HTML/JS UI in `web/` (dark, light or match system).

- **CS2**: [Leetify](https://leetify.com/app/developer) public API (free key). Links to Leetify, csstats.gg, tracker.gg.
- **Valorant**: [HenrikDev](https://docs.henrikdev.xyz) API (free key). Links to tracker.gg, op.gg.
- **Deadlock**: [deadlock-api.com](https://deadlock-api.com) (no key). Links to Statlocker, deadlocktracker.gg, tracklock.gg.

![UI](docs/ui.png)

## Features

- Game pages split into tabs (Overview with your last 5 matches, Matches, Stats, All-time).
- Overview dashboard and session tracker (resets at a chosen hour), with a tilt warning after 3 losses in a row and a hot-streak note after 3 wins. "This week" recap per game, with a picture to share (matches, win rate, K/D vs the week before). Welcome screen on first start.
- Performance chart (metric tabs, hover), skills panel (Leetify rings + 14 skill gauges, Valorant hit zones, Deadlock farming), streaks.
- Valorant round stats from every round: KAST, first bloods/deaths, clutches, multi-kills, plants/defuses, win rate by buy (pistol, eco, half, full); round-by-round timeline on each match. Match scoreboard shows agent icon, level, premade party, current and peak rank with rank icons, KAST and first kills for every player.
- Deadlock match deep dive: souls-over-time graph for all 12 players, damage and healing, your item build with buy/sell times; usual build per hero on your profile.
- Activity heatmap for the last year (won/lost most per day) and best time to play (win rate by weekday and time of day), on the All-time tab.
- Matches tab lists every saved match, grouped by day with wins, losses and RR. Filters cover the whole list. Valorant: "Load older matches" adds every competitive match HenrikDev has stored for you (their list can have gaps). Deadlock and CS2 fill in by themselves, as far back as deadlock-api and Leetify send.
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
- Phone website (optional): the Valorant shop and all stats in any phone browser, no PC needed and no login stored, see [Phone website](#phone-website).
- Replay manager: download Deadlock replays by match ID or any `replay*.valve.net` link (CS2 share links from Leetify/Steam), list, launch, copy the `playdemo` console command, rename, delete, star, auto-delete old replays.
- Tools: crosshair studio (CS2 `CS…` and legacy `CSGO-…` codes, Valorant `0;P;…` codes, live preview, saved library, pro crosshairs with source and date) and a sensitivity converter (cm/360, eDPI).
- Customisable layout: reorder (drag or arrows) and hide sections, hide stat tiles, per page. Accent colour, compact density, square corners, icon-only sidebar.
- Settings, data export/import, auto updater.
- Keyboard: `Ctrl+K` or `/` command palette, `1`–`8` pages, `R` refresh.

![Crosshair](docs/crosshair.png)

## Install

Download `AllTracker-x.y.z-setup.exe` from Releases. Per-user install, no admin. The app checks for updates and installs them silently.
On first start it finds every CS2 install through Steam and writes `gamestate_integration_alltracker.cfg`. Restart CS2 once.

## Corsair Xeneon Edge

Its own dashboard: big score over the map picture, both teams with ranks, today's record and music controls. Between matches it shows your rank, stats and last matches. Every widget size gets its own layout, and tapping the icons opens shop, stats, music and the last match.

1. In All Tracker open Settings, Phone live view (or Tools, Phone) and turn on sharing.
2. Under Corsair Xeneon Edge press Copy iFrame code.
3. In iCUE add an iFrame widget to the Edge, paste the code and pick the largest size you have room for.

- All Tracker must be running (the tray is enough). The code stays the same after restarts and updates. If the widget looks wrong after an update, remove it and add it again.
- Want less on it? In Tools, Phone view, Look: set Device to Xeneon Edge and turn on Only live data. Score, players and round info stay; menu, picture, music, today and profile go, and the Edge stops loading them. You can also switch single parts and text size there, or tap the gear on the Edge.
- Not using iCUE widgets? The Edge is also a normal Windows monitor: open the link from the code in a browser window there.

## Phone website

The web version in `web/` runs in any browser, so stats and the Valorant shop work with no PC. No login is stored.

Put it online once, from a phone or any browser:

1. Fork this repo (skip if it is yours). On [dash.cloudflare.com](https://dash.cloudflare.com) (free) open Workers & Pages, Create application, GitHub, and pick the repo. Keep the name `all-tracker`, then Save and Deploy.
2. Open the address it shows, like `https://all-tracker.yourname.workers.dev`, and add it to your home screen.

Check the shop: open Valorant shop, press Sign in with Riot, copy the address of the page you land on and paste it. It works for 1 hour, in that tab only. The address is a login while it lasts: never send it to anyone. Riot does not support this and may block it.

Stats: enter your Riot ID, Steam ID and API keys once in Settings. They stay in that browser.

Connect the PC app (optional): in the app open Settings, Website on your phone, enter your website address and press Connect. Scan the code with your phone. The site then gets your settings, API keys, matches, wishlist, today's shop and the live match, on any network.

- Added the site to an iPhone home screen? It keeps its own data: open it there, go to Settings, PC app, Paste PC link.
- The PC app must be running (the tray is enough). With the PC off, the phone shows the last data it got.
- Wishlist alerts: on the phone open Settings, Phone & Discord, and press Alert me about wishlist skins. You get a notification when a skin from the wishlist in your PC app is in your shop or night market. The PC app must be running after the shop changes (midnight UTC). iPhone: works only when the site is opened from the Home Screen.
- It goes one way. Changes on the phone don't go back to the PC.
- Everything is encrypted on the PC. The key is only in the app and in the link, so Cloudflare can't read the data. The link is a password: anyone who has it sees your data and API keys. Your Riot login is never sent. New link cuts off the old one.
- The live match is sent only while a phone has the site open. Alerts carry no content: Google, Apple or Mozilla deliver them and see only that one was sent. The stored copy is deleted when you disconnect, or 30 days after the last change once the PC app stops connecting.

`site/worker.js` passes on one Riot call that browsers may not make themselves, and moves the encrypted data (a Durable Object, included in Cloudflare's free plan). Tests: `node site/riot.test.mjs`, `node site/sync.test.mjs`.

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
