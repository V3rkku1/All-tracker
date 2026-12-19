# All Tracker

iPhone-style stats tracker for CS2, Valorant and Deadlock. One file: `index.html`.

- **CS2**: [Leetify](https://leetify.com/app/developer) public API (free key).
- **Valorant**: [HenrikDev](https://docs.henrikdev.xyz) API (free key). Post-game only.
- **Deadlock**: [deadlock-api.com](https://deadlock-api.com) (no key).

Open `index.html`, tap ⚙︎, add IDs/keys. Page polls every 60s and pops a toast when a new match lands.
On iPhone: host it (e.g. GitHub Pages), open in Safari, Share → Add to Home Screen.

![UI](docs/ui.png)

## Live tracking

| Game | Live in browser | Live in PC app |
|---|---|---|
| CS2 | no | yes: Game State Integration (map, score, K/D/A, HP, money, MVPs) |
| Valorant | no | yes: Riot Client local API (map, queue, round score; K/D after match) |
| Deadlock | yes, if your match is in the top ~200 live games (API limit) | same |

## PC app (Rust)

`desktop/` wraps `index.html` in a native window (wry: WebView2 on Windows).

```
cd desktop
cargo build --release
```

Run `desktop/target/release/all-tracker(.exe)`. On start it finds every CS2 install through Steam
and writes `gamestate_integration_alltracker.cfg` with a random auth token. Restart CS2 once after first run.
The app listens on `127.0.0.1:3417` and ignores posts without the token.

### Replay manager

Replays tab (PC app only) lists `.dem` files from CS2 (`game/csgo`, `game/csgo/replays`) and Deadlock
(`game/citadel`, `game/citadel/replays`) in every Steam library. Search, filter by game, sort by name/size/date, play, rename, show in folder, delete.
Play launches the game with `+playdemo`; close the game first. Valorant keeps no replay files.

![Replays](docs/replays.png)
