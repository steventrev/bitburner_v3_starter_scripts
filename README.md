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

| Milestone | What to do |
| :--- | :--- |
| Fresh start | Read the [getting started guide](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/help/getting_started.md) and run `run start.js n00dles`. Switch to `run start.js` once your hacking level grows. |
| `$200k` cash | Buy the TOR router at **Alpha Enterprises** (Sector-12), then `buy -l` and `buy <program>` for port openers. Re-run `run start.js` after each purchase. |
| Spare cash | Upgrade `home` RAM and CPU Cores at **Alpha Enterprises** (both persist permanently across resets). |
| Darknet (v3) accessible | Run `run start.js --darknet` to probe Darknet servers, solve puzzles, and open `.cache` files. |
| Hacking `50` + `$1m` | Travel to an Asian city to join an early reputation faction and grab its rep-boosting augmentations. |
| Early hacking servers rooted | Use `run path.js <server>` to connect and `backdoor` faction servers (check `run status.js` for servers ready to backdoor). |
| Grinding faction rep | Focus on Hacking Contracts and run `run start.js --share` (`home` + half of your `pserv-*` servers). |
| `64GB+` `home` RAM | Re-run `run start.js` to switch from `EHT.js` to `buyservers.js` + multi-target `batch/batch.js`. Buy `Formulas.exe` (`$5b`) when you can for exact batch math. |
| Ready to prestige | Buy faction augs most-expensive-first (each multiplies remaining prices by `1.9x`), dump leftovers into **NeuroFlux Governor**, then **Install Augmentations**. |
| `~462k` faction rep (`150` favor) | Install Augmentations to lock in `150` favor, unlocking **Donate to Faction** so you can buy high-tier rep with cash on the next run. |
| Excess cash | Max `home` RAM and CPU Cores, optionally unlock Stock Market APIs (`4S TIX API` at `$25b`), train Charisma/combat stats at universities/gyms to unlock extra factions, and stack **NeuroFlux Governor** before resets. |
| Late-game (`30+` augs, high Hacking) | Watch for the final faction invite, reach its top rep tier via donations or contracts, and install its unique augmentation to finish the BitNode. |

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
