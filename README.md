# All Tracker

Stats tracker for **CS2**, **Valorant** and **Deadlock**. Windows desktop app.

![Overview](docs/ui.png)

## Download

Get `AllTracker-x.y.z-setup.exe` from [Releases](https://github.com/V3rkku1/All-tracker/releases/latest). No admin rights needed, and it updates itself. There is a portable `.exe` too.

Restart CS2 once after the first start, so live tracking works.

## What it does

- **Stats**: matches, performance charts, maps, agents and heroes, all-time records
- **Live**: score and map while you play, and the full lobby with ranks in Valorant
- **Players**: look up teammates and enemies, compare with yourself, follow friends
- **Phone**: Valorant shop and stats in your phone's browser, no PC needed. Connect the PC app for the live match and all saved data: [setup](GUIDE.md#phone-website)
- **Corsair Xeneon Edge**: live match, ranks and music on the Edge: [setup](GUIDE.md#corsair-xeneon-edge)
- **Goals**: set a target and get a notification when you reach it
- **Replays**: download, sort and launch Deadlock replays
- **Tools**: crosshair studio with pro crosshairs, sensitivity converter

| Game | Data from | Key |
|---|---|---|
| CS2 | [Leetify](https://leetify.com/app/developer) | Free key |
| Valorant | [HenrikDev](https://docs.henrikdev.xyz) | Free key |
| Deadlock | [deadlock-api.com](https://deadlock-api.com) | None |

## Build

Needs [Rust](https://rustup.rs).

```sh
cd desktop
cargo build --release
```

Every feature, the installer and how to release: [GUIDE.md](GUIDE.md)
