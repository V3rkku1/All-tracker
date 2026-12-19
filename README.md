# All Tracker

iPhone-style stats tracker for CS2, Valorant and Deadlock. One file: `index.html`.

- **CS2**: [Leetify](https://leetify.com/app/developer) public API (free key).
- **Valorant**: [HenrikDev](https://docs.henrikdev.xyz) API (free key). Post-game only.
- **Deadlock**: [deadlock-api.com](https://deadlock-api.com) (no key).

Open `index.html`, tap ⚙︎, add IDs/keys. Page polls every 60s and pops a toast when a new match lands.
On iPhone: host it (e.g. GitHub Pages), open in Safari, Share → Add to Home Screen.

## PC app (Rust)

`desktop/` wraps `index.html` in a native window (wry: WebView2 on Windows) and adds **live CS2** via Game State Integration.

```
cd desktop
cargo build --release
```

Run `desktop/target/release/all-tracker(.exe)`.

Live CS2: copy `desktop/gamestate_integration_alltracker.cfg` to
`Steam\steamapps\common\Counter-Strike Global Offensive\game\csgo\cfg\`, restart CS2.
A LIVE card shows on the CS2 tab during matches (score, K/D/A, HP, money, MVPs).
The app listens on `127.0.0.1:3417`.
