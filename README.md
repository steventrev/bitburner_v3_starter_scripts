# Bitburner Starter Scripts

Early-game automation and utility scripts, built with Gemini 4 Hydrogen, for [Bitburner v3](https://bitburner-official.github.io/bitburner-src/) ( tested on [v3.0.2 on Steam](https://store.steampowered.com/app/1812820/Bitburner/), Dec 2026).  

This free and well-designed terminal programming game (with a hacking / cyberpunk theme) is an excellent candidate for applying & witnessing AI advancements in programming.
  
See the [official Bitburner documentation](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/index.md) for API details.


## Scripts

- **`deploy.js [target] [--home]`** — Scans the entire network, opens ports, nukes any reachable server, and deploys `EHT.js` to all rooted servers.
  - With no target argument, auto-selects the best rooted server (`maxMoney / minSecurity`) at or below half your hacking level.
  - Skips `home` by default so `home` RAM stays free for `share.js` and utility scripts (pass `--home` to include it).
  - Example: `run deploy.js` or `run deploy.js phantasy`
- **`EHT.js <target>`** — Lightweight (`2.40GB`) weaken / grow / hack loop targeting `<target>`.
- **`share.js`** — Auto-scales to all available RAM on the current host (reserving `6GB` on `home`) to boost faction reputation gain via `ns.share()`.
- **`eta.js [target]`** — Estimates remaining weaken/grow cycles and time until `<target>` reaches its hacking thresholds.
- **`status.js`** — Prints a snapshot of player stats, script income/XP, `home` RAM, `.exe` programs, factions, and all reachable servers.
- **`path.js <server>`** — Prints the copy-pasteable `home; connect ...` chain to reach `<server>`.
- **`checkservers.js`** — Prints a table of cloud server RAM costs.

## Starter Guide / Tips

1. **Review the [Bitburner starter guide](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/help/getting_started.md)** to understand terminology and basics.
2. **Bootstrap income:** Run `run deploy.js n00dles` for instant early cash, then step up to `joesguns` and `phantasy` (or let `run deploy.js` auto-select). Use `run eta.js <target>` to check how long until payouts start.
3. **Unlock the network:** Buy the TOR router (`$200k`) at **Alpha Enterprises** in Sector-12, then use `buy -l` and `buy <program>` in the terminal to purchase port openers (`BruteSSH.exe`, `FTPCrack.exe`, `relaySMTP.exe`, `HTTPWorm.exe`, `SQLInject.exe`) as you can afford them. Re-run `deploy.js` after each purchase to claim higher-RAM public servers.
4. **Upgrade `home` RAM:** Dump spare cash into `home` RAM at **Alpha Enterprises**—`home` RAM persists permanently across Augmentation installs.
5. **Join hacking factions:** Use `run path.js <server>` to connect and `backdoor` `CSEC` (CyberSec), `avmnite-02h` (NiteSec), and `I.I.I.I` (The Black Hand).
6. **Farm faction rep:** Run `run share.js` on `home` while **Focusing** on faction Hacking Contracts.
7. **Install Augmentations:** Buy faction-specific augmentations most-expensive-first (each purchase multiplies remaining prices by 1.9x), spend leftover cash/rep on **NeuroFlux Governor** last, then **Install Augmentations**.
