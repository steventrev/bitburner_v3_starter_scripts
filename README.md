# Bitburner v3 starter scripts

Automation and utility scripts for [Bitburner v3](https://bitburner-official.github.io/bitburner-src/) (tested on [v3.0.2 on Steam](https://store.steampowered.com/app/1812820/Bitburner/)). See the [official Bitburner docs](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/index.md) for API details.

## Quick start

Paste into your `home` terminal to install all scripts:

```text
wget https://raw.githubusercontent.com/steventrev/bitburner_v3_starter_scripts/main/pull.js pull.js; run pull.js
```

Then start everything:

```text
run start.js
```

Re-run `run pull.js` anytime to update, or `run pull.js --clean` to wipe old `.js` files first.

## Common commands

| Goal | Command |
| :--- | :--- |
| Start or root newly unlocked servers | `run start.js` |
| Target a specific server | `run start.js n00dles` |
| Boost faction rep (`share.js` on `home` + half of `pserv-*`) | `run start.js --share` |
| Start Darknet (v3) automation | `run start.js --darknet` |
| Restart batching on higher-value targets | `run start.js --reset` |
| Check player stats, RAM, and servers | `run status.js` |
| Check time until payouts start | `run eta.js <target>` |
| Get `connect` path to a server | `run path.js <server>` |

## Progression

> [!NOTE]
> Mild spoilers ahead: this table names early-to-late factions, backdoor servers, and BitNode 1 milestones.

| Criteria | Action | Notes |
| :--- | :--- | :--- |
| Fresh start | Read the [getting started guide](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/help/getting_started.md) and run `run start.js n00dles` | Immediate early income. Switch to `run start.js` once hacking grows. |
| `$200k` cash | Buy the TOR router at **Alpha Enterprises** (Sector-12), then `buy -l` and `buy <program>` | Re-run `run start.js` after each port opener (`BruteSSH.exe`, `FTPCrack.exe`, etc.). |
| Spare cash | Upgrade `home` RAM at **Alpha Enterprises** | `home` RAM persists permanently across resets. |
| Darknet (v3) accessible | Run `run start.js --darknet` | Starts `darknet/DarkServer.js` and `darknet/Darkweb.js` to probe Darknet servers, solve puzzles, and open `.cache` files. |
| Hacking `50` + `$1m` | Travel to Chongqing, New Tokyo, or Ishima to join **Tian Di Hui** | Grab **Neuroreceptor Management Implant** (`75k` rep), **Social Negotiation Assistant** (`6.25k` rep), and **ADR-V1 Pheromone Gene** (`3.75k` rep) for faster rep gain. |
| Rooted `CSEC`, `avmnite-02h`, `I.I.I.I` | Use `run path.js <server>`, connect, and run `backdoor` | Unlocks **CyberSec**, **NiteSec**, and **The Black Hand** hacking factions. |
| Grinding faction rep | Focus on Hacking Contracts and run `run start.js --share` | `share.js` uses `home` + half of your `pserv-*` servers to multiply rep gain. |
| `64GB+` `home` RAM | Re-run `run start.js` | Switches from `EHT.js` to `buyservers.js` + multi-target `batch/batch.js`. Buy `Formulas.exe` (`$5b`) later for exact batch math. |
| Ready to reset | Buy faction augs most-expensive-first, spend leftovers on **NeuroFlux Governor**, then **Install Augmentations** | Prestige mechanic. Each aug multiplies remaining prices by `1.9x`. |
| `~462k` faction rep (`150` favor) | Install Augmentations to lock in `150` favor | Unlocks **Donate to Faction** on the next run so you can buy high-tier rep with cash. |
| Hacking `500+` + `run4theh111z` | Backdoor `run4theh111z` to join **BitRunners** | Key late-game hacking augs (`125k`–`1m` rep, including **BitRunners Neurolink** and **DataJack**). |
| `30` augs, `$100b`, Hacking `2500` | Join **Daedalus** and reach `2.5m` rep | Unlocks **The Red Pill** to complete BitNode 1 (backdoor `w0r1d_d43m0n`). |

## Scripts

- `pull.js [--clean]` downloads or self-updates all scripts onto `home`.
- `start.js [target] [--targets=5] [--darknet] [--share] [--reset]` roots servers and launches either `deploy.js` (`< 64GB` `home` RAM) or `buyservers.js` + `batch/batch.js` (`>= 64GB`).
- `deploy.js [target] [--home]` roots servers and spreads `EHT.js`.
- `EHT.js <target>` runs a `2.40GB` weaken, grow, and hack loop.
- `buyservers.js [maxRamExponent] [--eht]` buys and upgrades `pserv-0` through `pserv-24` for batching (or `EHT.js` with `--eht`).
- `batch/batch.js [target] [hackFraction]` runs timed HWGW batches (`batch/h.js`, `batch/w.js`, `batch/g.js`) using `Formulas.exe` when available.
- `share.js` fills free RAM with `ns.share()` threads (`6GB` reserved on `home`).
- `darknet/DarkServer.js`, `darknet/Darkweb.js`, `darknet/setStasisLink.js` automate Darknet (`ns.dnet`) puzzle solving, caches, stasis links, and phishing.
- `status.js [--all]`, `eta.js [target]`, `path.js <server>` print compact network status (or all servers with `--all`), payout ETAs, and server `connect` chains.
