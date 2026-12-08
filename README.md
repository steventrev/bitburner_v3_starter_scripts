# Bitburner v3 Starter Scripts

Automation and utility scripts for [Bitburner v3](https://bitburner-official.github.io/bitburner-src/) (tested on [v3.0.2 on Steam](https://store.steampowered.com/app/1812820/Bitburner/)). Built with Gemini 4 Hydrogen & Neon.

Want to see what happens under the hood? Read [how-it-works.md](how-it-works.md). For game API details, check the [official Bitburner docs](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/index.md).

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
| Start everything (auto-scales with your RAM) | `run start.js` |
| Target a specific server | `run start.js n00dles` |
| Rebalance targets, share, and XP after leveling up | `run start.js --reset` |
| Skip a side task (`--no-share`, `--no-xp`, `--no-darknet`) | `run start.js --no-darknet` |
| Check player stats, RAM, workloads, and alerts (JSON; add `--text` for readable) | `run status.js` |
| Check time until payouts start | `run eta.js <target>` |
| Get `connect` / backdoor commands | `run path.js [server]` |

## Progression

| Milestone | What to do |
| :--- | :--- |
| Fresh start | Read the [getting started guide](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/help/getting_started.md) and run `run start.js n00dles`. Switch to `run start.js` once your hacking level grows. |
| `$200k` cash | Buy the TOR router at **Alpha Enterprises** (Sector-12), then `buy -l` and `buy <program>` for port openers. Re-run `run start.js` after each purchase. |
| Spare cash | Upgrade `home` RAM and CPU Cores at **Alpha Enterprises** (both persist permanently across resets). |
| Darknet (v3) accessible | At `64GB+` `home` RAM, `run start.js` starts Darknet automatically (or run `darknet/DarkServer.js` and `darknet/Darkweb.js` manually). |
| Hacking `50` + `$1m` | Travel to an Asian city to join an early reputation faction and grab its rep-boosting augmentations. |
| Early hacking servers rooted | Run `run path.js` to print copy/paste `connect ...; backdoor; home` commands for ready faction servers. |
| Grinding faction rep | Focus on Hacking Contracts. Run `run share.js` early; at `64GB+` `home` RAM, `run start.js` runs `share.js` automatically. |
| `64GB+` `home` RAM | Re-run `run start.js` to switch from `EHT.js` to `buyservers.js` + multi-target `batch/batch.js`. Buy `Formulas.exe` (`$5b`) when you can for exact batch math. |
| Ready to prestige | Buy faction augs most-expensive-first (each multiplies remaining prices by `1.9x`), dump leftovers into **NeuroFlux Governor**, then **Install Augmentations**. |
| `~462k` faction rep (`150` favor) | Install Augmentations to lock in `150` favor, unlocking **Donate to Faction** so you can buy high-tier rep with cash on the next run. |
| Excess cash | Max `home` RAM and CPU Cores, optionally unlock Stock Market APIs (`4S TIX API` at `$25b`), train Charisma/combat stats at universities/gyms to unlock extra factions, and stack **NeuroFlux Governor** before resets. |
| Late-game (`30+` augs, high Hacking) | Watch for the final faction invite, reach its top rep tier via donations or contracts, and install its unique augmentation to finish the BitNode. |

## Stock Market (4S + Pumper)

Requires **TIX API** + **4S Market Data TIX API** (`$25b` at World Stock Exchange in Sector-12).

| Goal | Command |
| :--- | :--- |
| Start 4S trader (standalone) | `run stock.js` |
| Start trader with a cash reserve (e.g. `$1t`) | `run stock.js --reserve=1e12` |
| Start pipelined pumper (uses spare RAM) | `run stock-pump.js` |
| Aggressive pumper (free `xp.js` RAM first) | `run start.js --reset --no-xp; run stock-pump.js --pipe=1000 --targets=8` |
| Monitor trader / pumper logs | `tail stock.js` / `tail stock-pump.js` *(include exact flags if passed)* |
| Stop pumper & cash out all shares | `kill stock-pump.js; run stock.js --liquidate` |

For **Wolf of wall street.** (`$1q` Stock Market profit), watch `Equity + Stats(stock)` in `tail stock.js` and liquidate once it exceeds `$1.05q` (or let it run in BN8 with shorting).

## Scripts

- `pull.js [--clean]` downloads or updates all scripts onto `home`.
- `start.js [target] [--targets=N] [--reset] [--no-share] [--no-xp] [--no-darknet] [--verbose-darknet]` roots servers and launches the right suite for your current `home` RAM (runs Darknet with `--quiet` by default).
- `deploy.js [target] [--home]` roots servers and fills public hosts with `EHT.js`.
- `EHT.js <target>` runs a `2.40GB` weaken, grow, and hack loop.
- `buyservers.js [maxRamExponent] [--eht]` buys and upgrades `pserv-0` through `pserv-24` once you own all 5 port openers.
- `batch/batch.js [target] [hackFraction]` runs timed HWGW batches (`batch/h.js`, `batch/w.js`, `batch/g.js`).
- `share.js` fills free RAM with `ns.share()` threads for faction rep.
- `xp.js [target]` fills free RAM with `ns.weaken()` threads for Hacking XP.
- `darknet/DarkServer.js [--quiet]`, `darknet/Darkweb.js [--quiet]`, `darknet/setStasisLink.js` automate Darknet puzzle solving, caches (toast popups suppressed with `--quiet`), stasis links, and phishing.
- `stock.js [--reserve=N] [--liquidate]` trades stocks using the 4S TIX API (buys at forecast `>= 0.60`, sells `< 0.50`; standalone, separate from `start.js` so it never locks up cash unexpectedly).
- `stock-pump.js [--targets=N] [--pipe=ms] [--sym=SYM]` companion to `stock.js` that pipelines `H(stock:false) -> W -> G(stock:true) -> W` cycles across spare RAM to push owned stock forecasts and prices up.
- `status.js [--all] [--text]`, `eta.js [target]`, `path.js [server]` print network status, payout ETAs, and `connect` / backdoor chains.
