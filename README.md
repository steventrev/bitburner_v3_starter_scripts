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

## Progression checklist

1. Read the [Bitburner getting started guide](https://github.com/bitburner-official/bitburner-src/blob/stable/src/Documentation/doc/en/help/getting_started.md).
2. Run `run start.js n00dles` for early cash, then `run start.js` to auto-pick stronger targets.
3. Buy the TOR router (`$200k`) at **Alpha Enterprises** (Sector-12), then buy port openers (`buy -l`, `buy <program>`). Re-run `run start.js` after each purchase.
4. Upgrade `home` RAM at **Alpha Enterprises**. It persists across resets.
5. Join hacking factions: use `run path.js <server>` to connect and `backdoor` `CSEC`, `avmnite-02h`, and `I.I.I.I`.
6. Focus on faction Hacking Contracts and run `run start.js --share` for faster rep.
7. Buy faction augmentations most-expensive-first, spend leftover cash on **NeuroFlux Governor**, then **Install Augmentations** (prestige).
8. Once `home` reaches `64GB` RAM, re-run `run start.js` to switch from `EHT.js` to `buyservers.js` + multi-target `batch/batch.js`.
9. When you unlock Darknet, run `run start.js --darknet`.

## Scripts

- `pull.js [--clean]` downloads or self-updates all scripts onto `home`.
- `start.js [target] [--targets=5] [--darknet] [--share] [--reset]` roots servers and launches either `deploy.js` (`< 64GB` `home` RAM) or `buyservers.js` + `batch/batch.js` (`>= 64GB`).
- `deploy.js [target] [--home]` roots servers and spreads `EHT.js`.
- `EHT.js <target>` runs a `2.40GB` weaken, grow, and hack loop.
- `buyservers.js [maxRamExponent] [--eht]` buys and upgrades `pserv-0` through `pserv-24` for batching (or `EHT.js` with `--eht`).
- `batch/batch.js [target] [hackFraction]` runs timed HWGW batches (`batch/h.js`, `batch/w.js`, `batch/g.js`) using `Formulas.exe` when available.
- `share.js` fills free RAM with `ns.share()` threads (`6GB` reserved on `home`).
- `darknet/DarkServer.js`, `darknet/Darkweb.js`, `darknet/setStasisLink.js` automate Darknet (`ns.dnet`) puzzle solving, caches, stasis links, and phishing.
- `status.js`, `eta.js [target]`, `path.js <server>` print network status, payout ETAs, and server `connect` chains.
