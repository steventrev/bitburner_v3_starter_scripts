# Bitburner v3 Starter Scripts

Automation and utility scripts for [Bitburner v3](https://bitburner-official.github.io/bitburner-src/), tested on [v3.0.2 on Steam](https://store.steampowered.com/app/1812820/Bitburner/).

See the [official Bitburner documentation](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/index.md) for API details.

## Quick start

1. Paste this command into your `home` terminal to download all scripts:

```text
wget https://raw.githubusercontent.com/steventrev/bitburner_v3_starter_scripts/main/pull.js pull.js; run pull.js
```

`pull.js` prints the count of downloaded scripts when it finishes. Re-run `run pull.js` later to update your copy, or `run pull.js --clean` to delete old `.js` files on `home` before downloading.

2. Start the scripts:

```text
run start.js
```

`start.js` roots every server you can open, prints the rooted count, and picks a mode based on your `home` RAM. Below `64GB`, it runs `deploy.js` to spread `EHT.js`. At `64GB` or higher, it clears `EHT.js` and starts `buyservers.js` and `batch/batch.js`.

## What to run when

Use `start.js` as your main command. Re-running it leaves running scripts alone unless you pass `--reset`.

| Situation | Command | What happens |
| :--- | :--- | :--- |
| Fresh start (`< 64GB` `home` RAM) | `run start.js` | Roots reachable servers and deploys `EHT.js`. |
| Bought a new port opener (`BruteSSH.exe`, etc.) | `run start.js` | Roots newly reachable servers. |
| Reached `64GB` `home` RAM, or after a reset | `run start.js` | Starts `buyservers.js` and `batch/batch.js` on the top 5 targets. |
| Farming faction reputation | `run start.js --share` | Runs `share.js` on `home` and the second half of your purchased servers. |
| Unlocked Darknet (v3) | `run start.js --darknet` | Starts `darknet/DarkServer.js` and `darknet/Darkweb.js`. |
| Want higher-value batch targets after leveling up | `run start.js --reset` | Stops active hacking scripts and restarts on the current top targets. |

## First-run walkthrough

Follow these steps in order if you are new to Bitburner.

1. Read the [Bitburner getting started guide](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/help/getting_started.md) to learn the terminal commands and basic terms.
2. Start early income. Run `run start.js n00dles` for immediate payouts. Once your hacking level grows, run `run start.js` with no target so it picks a stronger server. Run `run eta.js <target>` to see how long until payouts start.
3. Buy port openers. Purchase the TOR router for `$200k` at **Alpha Enterprises** in Sector-12. Use `buy -l` and `buy <program>` in the terminal to buy `BruteSSH.exe`, `FTPCrack.exe`, `relaySMTP.exe`, `HTTPWorm.exe`, and `SQLInject.exe` as you afford them. Re-run `run start.js` after each purchase to root higher-RAM servers.
4. Upgrade `home` RAM at **Alpha Enterprises**. Unlike money and hacking level, `home` RAM stays after you install augmentations.
5. Join hacking factions. Run `run path.js <server>` to get the `connect` chain, then connect and run `backdoor` on `CSEC` (CyberSec), `avmnite-02h` (NiteSec), and `I.I.I.I` (The Black Hand).
6. Farm faction reputation. Run `run share.js` on `home`, or `run start.js --share`, while focusing on faction Hacking Contracts.
7. Install augmentations (prestige). Buy faction augmentations from most expensive to least expensive, because each purchase multiplies remaining prices by `1.9x`. Spend leftover money and reputation on **NeuroFlux Governor** last, then select **Install Augmentations**. Installing resets money, hacking level, and rooted servers while keeping `home` RAM, scripts, and augmentation multipliers.
8. Scale with purchased servers and HWGW batching. Once `home` has at least `64GB` of RAM, re-run `run start.js`. It starts `buyservers.js` to buy and upgrade personal servers (`pserv-0` through `pserv-24`) and switches from `EHT.js` to multi-target `batch/batch.js`. Batching gets even more accurate after you buy `Formulas.exe`.
9. Automate the Darknet. When you unlock Bitburner v3's Darknet, run `run start.js --darknet` to start `darknet/DarkServer.js` and `darknet/Darkweb.js`.

## Script reference

### Core scripts

- `pull.js` downloads or updates all 16 repository scripts onto `home`.
- `start.js [target] [--targets=5] [--darknet] [--share] [--reset]` roots all reachable servers and launches either `deploy.js` (under `64GB` `home` RAM) or `buyservers.js` and `batch/batch.js` (`64GB` or higher).
- `deploy.js [target] [--home]` scans the network, opens ports, nukes reachable servers, and runs `EHT.js` on every rooted server. It skips `home` unless you pass `--home`.
- `EHT.js <target>` runs a `2.40GB` weaken, grow, and hack loop against `<target>`.

### Mid-game scaling

- `buyservers.js [maxRamExponent] [--eht]` buys and upgrades personal servers (`pserv-0` through `pserv-24`) and copies `batch/h.js`, `batch/w.js`, and `batch/g.js` onto them. Pass `--eht` to deploy `EHT.js` instead.
- `batch/batch.js [target] [hackFraction]` prepares `<target>` to minimum security and maximum money, then launches timed `batch/h.js`, `batch/w.js`, and `batch/g.js` batches across `home`, rooted public servers, and purchased servers. It uses `Formulas.exe` when present and falls back to standard NS estimates otherwise.
- `share.js` fills available RAM on the current server (reserving `6GB` on `home`) with `ns.share()` threads to boost faction reputation gain.

### Darknet (v3)

- `darknet/DarkServer.js` runs on `home`, listens on port `1`, replies on port `2`, saves discovered passwords to `DarkServer.txt`, prints cracked counts by `modelId`, and frees stasis links on servers at depth `24` or less.
- `darknet/Darkweb.js` probes nearby Darknet servers, solves authentication puzzles, spreads itself and `darknet/setStasisLink.js`, opens `.cache` files, frees blocked RAM, sets stasis links on deep servers with over `18GB` RAM, and runs `ns.dnet.phishingAttack()`.
- `darknet/setStasisLink.js` toggles `ns.dnet.setStasisLink(true)` or `false` on the server where it runs.

### Utilities

- `status.js` prints player stats, script income and XP, `home` RAM, owned `.exe` programs, factions, purchased servers, and every reachable server.
- `eta.js [target]` estimates remaining weaken and grow cycles until `<target>` reaches its hacking thresholds.
- `path.js <server>` prints a copy-pasteable `home; connect ...` command to reach `<server>`.
- `checkservers.js` prints a table of cloud server RAM sizes and costs.
