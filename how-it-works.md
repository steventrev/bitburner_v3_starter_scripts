# How bitburner_v3_starter_scripts works

## Overview

The `bitburner_v3_starter_scripts` repository automates early-game hacking, personal server growth, and timed Hack, Weaken, Grow, Weaken (HWGW) batching in Bitburner v3, plus optional modules for Stocks, Darknet, and BitNode 2 Gangs. You download all 20 scripts onto `home` with `pull.js`. You then run `start.js` to root reachable servers and launch workloads matched to your current `home` RAM.

The repository separates a one-shot orchestrator from small worker scripts because Bitburner calculates script RAM statically from referenced NetScript APIs. Keeping orchestration logic out of `batch/h.js`, `batch/w.js`, and `batch/g.js` lets those minimal workers pack into small public servers.

## Key concepts

- **One-shot orchestration.** `start.js` and `core/deploy.js` scan the network, launch workloads, and exit right away so they free their own RAM. Rebalancing targets or moving services onto new cloud servers requires running `start.js` again.
- **Static RAM isolation.** Bitburner charges RAM for every `ns` call and certain matching identifier names present in a file. Small worker scripts import only one or two APIs so thousands of threads fit across fragmented server RAM.
- **Two-stage hacking progression.** Setups under 64GB of `home` RAM deploy independent `core/EHT.js` loops. Once `home` reaches 64GB, the suite replaces `core/EHT.js` with timed HWGW batches managed by `batch/batch.js`.

## How it works

### Bootstrapping and progression scale with home RAM

You install or update the codebase by running `pull.js` on `home`. It fetches all 20 scripts listed in `FILES` from the `main` branch on GitHub via `ns.wget` and appends a timestamp query string to bypass caching. If you pass `--clean`, `pull.js` removes every `.js` file on `home` except itself before downloading.

`start.js` handles network setup and workload selection in one pass. It parses optional flags (`--reset`, `--gang`, `--no-share`, `--no-xp`, `--targets=N`) plus an optional positional target server. First, `scanAll` walks the network with breadth-first `ns.scan` calls. Next, `rootServers` checks which port openers exist on `home` among `BruteSSH.exe`, `FTPCrack.exe`, `relaySMTP.exe`, `HTTPWorm.exe`, and `SQLInject.exe`, opens ports on reachable hosts, and calls `ns.nuke`.

If you pass `--reset`, `start.js` calls `stopManagedScripts` to stop `core/EHT.js`, `batch/batch.js`, `batch/h.js`, `batch/w.js`, `batch/g.js`, `core/share.js`, and `core/xp.js` across all rooted hosts. It leaves `core/buyservers.js` and `bn2/gang.js` running so personal server upgrades and gang management continue without interruption.

After rooting, `start.js` branches on `BATCH_MIN_HOME_RAM`, which is 64GB. Both modes pick targets the same way when you do not pass a server name: they take rooted public servers whose `requiredHackingLevel` is at most half your hacking level, then rank them by `maxMoney` divided by `minSecurity`.

If `home` max RAM is below 64GB, `start.js` runs one thread of `core/deploy.js` without `--home` and exits. `core/deploy.js` scans and roots servers, kills running `core/EHT.js` processes, and fills every rooted public host with `core/EHT.js` against the top target (using a hacking-level floor of 1 and falling back to `n00dles` if none qualify). Each `core/EHT.js` worker costs 2.40GB and runs an infinite loop that weakens above `minSecurity + 5`, grows below 75 percent of `maxMoney`, and hacks otherwise.

When `home` max RAM is 64GB or more, `start.js` kills leftover `core/EHT.js` threads everywhere and launches the full suite. It starts `core/buyservers.js` on `home` (and `bn2/gang.js` first if `--gang` is passed) and starts one `batch/batch.js` process per target. By default, `selectTargetCount` picks 5 targets with fewer than 4 `pserv-*` servers, and scales from 10 to 30 targets as total cloud RAM grows (10 under 1TB, 15 at 1TB, 20 at 64TB, 25 at 1PB, and 30 at 8PB or more). You can override that count with `--targets=N` or specify one explicit positional target.

```mermaid
flowchart TD
    Start["start.js on home"] --> Scan["Scan network and nuke openable servers"]
    Scan --> ResetCheck{"--reset flag passed?"}
    ResetCheck -->|Yes| Kill["Kill managed scripts except core/buyservers.js and bn2/gang.js"]
    ResetCheck -->|No| RamCheck{"home max RAM >= 64GB?"}
    Kill --> RamCheck
    RamCheck -->|No| Deploy["Run core/deploy.js and fill rooted hosts with core/EHT.js"]
    RamCheck -->|Yes| Buy["Start core/buyservers.js on home"]
    Buy --> CloudCheck{"4 or more pserv hosts?"}
    CloudCheck -->|Yes| PoolSplit["Reserve core/share.js and core/xp.js pserv hosts: 50/25/25 under 1PB, 35/20/45 at 1PB+, or 2 batch / 20% share / rest XP at 4PB+"]
    PoolSplit --> Batch["Launch batch/batch.js for top 5 to 30 targets"]
    CloudCheck -->|No| Batch
    Batch --> HomeCheck{"Fewer than 4 pserv hosts?"}
    HomeCheck -->|Yes| HomeShare["Run core/share.js on home with 16GB (128GB+) or 8GB (64GB) reserved"]
    HomeCheck -->|No, cloud batch RAM >= home RAM| HomeXp["Run core/xp.js on home with 64GB reserved"]
```

`core/buyservers.js` prepares existing `pserv-*` servers right away by killing `core/EHT.js` and copying `batch/h.js`, `batch/w.js`, and `batch/g.js`. When run manually with `--eht`, it fills each server with `core/EHT.js` instead. It polls every 10 seconds without spending money until all 5 port openers exist on `home` so cloud upgrades never starve TOR purchases. It then polls every 5 seconds to purchase `pserv-0` through `pserv-24` at 8GB and sequentially double each host's RAM up to `ns.cloud.getRamLimit` or `2` raised to an optional exponent argument.

Once 4 or more `pserv-*` servers exist, `start.js` allocates dedicated `core/share.js` and `core/xp.js` servers at full threads with `--worker` before launching `batch/batch.js` so batchers cannot race for their RAM. Under 1PB of total cloud RAM, `start.js` splits the fleet 50 percent for batching, 25 percent for `core/share.js`, and 25 percent for `core/xp.js`. At 1PB to 4PB, it shifts to 35 percent for batching, 20 percent for `core/share.js`, and 45 percent for `core/xp.js` because `core/share.js` has logarithmic diminishing returns while `core/xp.js` scales linearly. At 4PB or more, it caps batching at 2 cloud servers (`pserv-0` and `pserv-1`), keeps 20 percent on `core/share.js`, and puts the remaining fleet on `core/xp.js`. When fewer than 4 `pserv-*` servers exist and `--no-share` is absent, `start.js` runs `core/share.js` on `home` after starting the other controllers (reserving 16GB at 128GB+ or 8GB at 64GB, and skipping `core/share.js` on 64GB `home` when `bn2/gang.js` is running). When 4 or more `pserv-*` servers exist, the batching cloud slice has at least as much RAM as `home`, and `--no-xp` is absent, `start.js` fills `home`'s remaining RAM (reserving 64GB) with `core/xp.js --worker` so `home`'s CPU cores farm Hacking XP without starving early-game batchers. Both `core/share.js` and `core/xp.js` reserve 6GB on `home` and 0GB elsewhere, and use `spawnDelay: 0` when run manually.

### HWGW batching staggers worker waves across all rooted RAM

`batch/batch.js` runs as one controller process per target server and steals a configurable fraction per cycle, with a default of `0.25`. On startup, it kills any `core/EHT.js` instances across all rooted hosts so stray threads cannot shift target security or cash during timed waves.

Before launching batches, `prepTarget` stabilizes the target to within `0.05` of `minSecurity` and at least 99 percent of `maxMoney`. It first dispatches weaken-only waves of `batch/w.js` until security reaches `minSecurity` and sleeps `weakenTime + 40ms` after each wave. Once security is minimal, it pairs `batch/g.js` and `batch/w.js` so grow lands 40ms before the compensating weaken, and sleeps `Math.max(weakenTime, growTime) + 80ms` until cash reaches 99 percent.

In the main loop, `batch/batch.js` enforces a desync guard. If security exceeds `minSecurity + 5` or cash drops below 50 percent of `maxMoney`, the controller re-runs `prepTarget` before scheduling new batches.

For each batch, `calculateBatch` computes thread counts and delays. When `Formulas.exe` is on `home`, it simulates a server at `minDifficulty` and `moneyMax` and calls `ns.formulas.hacking` functions so math stays accurate while earlier batches are in flight. Without `Formulas.exe`, it falls back to `ns.getHackTime`, `ns.getGrowTime`, `ns.getWeakenTime`, `ns.hackAnalyze`, and `ns.growthAnalyze` on live server state.

Every batch schedules four waves spaced by `SPACER_MS`, which is 40ms:

1. `batch/h.js` steals the target fraction and lands at `weakenTime - 40ms`.
2. The first `batch/w.js` wave clears hack security and lands at `weakenTime` with a delay of 0.
3. `batch/g.js` restores the stolen cash and lands at `weakenTime + 40ms`.
4. The second `batch/w.js` wave clears grow security and lands at `weakenTime + 80ms`.

`getRunnableHosts` gathers all rooted servers, subtracts `HOME_RESERVE_GB` of 32GB on `home`, filters for hosts with more than 1.75GB free, and sorts descending by free RAM. `launchBatch` sums free RAM across those hosts and aborts without launching any threads if the batch does not fit, sleeping 200ms before retrying. When enough RAM is available, `dispatchThreads` allocates threads greedily across hosts, lazily copies `batch/h.js`, `batch/w.js`, and `batch/g.js` once per host via `copiedHosts`, and executes each worker with a `Math.random()` argument so Bitburner allows concurrent instances of the same script on one host. After a successful launch, the controller sleeps 160ms before queuing the next overlapping batch.

### Monitoring utilities read live server state without modifying processes

Three read-only scripts inspect the live network from `home` and print results to the terminal without altering running tasks.

`status.js` walks the network with breadth-first search and prints a compact JSON summary by default, or readable text with `--text`. Adding `--all` includes per-target batch totals and every non-home server. It reports BitNode/run durations, owned Source-Files, player stats, multipliers, city/jobs, TOR access, installed augmentations, owned EXEs, network RAM, thread counts, and active workloads. It also emits five alerts when action is needed: `readyToRoot` for unrooted hosts you can nuke now, `pendingBackdoors` for rooted faction servers you can backdoor now, `prepping` for active batch targets still weakening/growing (`h === 0`) with weaken-cycle ETAs, `desynced` for actively hacking batch targets (`h > 0`) above `minDifficulty + 5`, and `rebalance` when at least 8 targets are active and an idle eligible server outscores the weakest active target.

`eta.js` checks a single target, which defaults to `phantasy`, and counts active `core/EHT.js`, `batch/w.js`, and `batch/g.js` threads targeting it across the network. It classifies the target as `WEAKENING`, `GROWING`, or `HACKING READY` and estimates remaining weaken and grow cycles against EHT thresholds.

`path.js` builds a breadth-first parent map from `home`. Given a server name, it prints the `connect` chain from `home` to that host. With no arguments, it prints copyable `connect` and `backdoor` command chains for any server in `CSEC`, `avmnite-02h`, `I.I.I.I`, `run4theh111z`, and `w0r1d_d43m0n` that is rooted, un-backdoored, and within your hacking level.

## Where things live

| Path | Role |
| :--- | :--- |
| `pull.js` | Downloads all 20 scripts onto `home` from GitHub with cache-busting and optional `--clean` wipe. |
| `start.js` | One-shot orchestrator that roots servers, runs `--reset` cleanup, and picks EHT or batch mode. |
| `status.js` | Read-only terminal snapshot of stats, workloads, RAM, targets, and alerts in JSON or `--text`. |
| `eta.js` | Read-only readiness and cycle estimator for one target server. |
| `path.js` | Read-only BFS pathfinder for `connect` chains and ready faction backdoors. |
| `core/deploy.js` | Roots reachable servers and fills public hosts with `core/EHT.js` when `home` has under 64GB RAM. |
| `core/EHT.js` | Early-game 2.40GB weaken, grow, and hack worker loop. |
| `core/buyservers.js` | Waits for 5 port openers, buys `pserv-0` through `pserv-24` at 8GB, and doubles RAM up to cap. |
| `core/share.js` | Self-spawns across free RAM with 6GB reserved on `home` to boost faction reputation gain. |
| `core/xp.js` | Self-spawns across free RAM with 6GB reserved on `home` to farm hacking XP via `ns.weaken`. |
| `batch/batch.js` | Preps one target and launches staggered HWGW batches across all rooted RAM. |
| `batch/h.js`, `batch/w.js`, `batch/g.js` | Minimal one-shot hack, weaken, and grow workers. |
| `stocks/` | Standalone 4S TIX trader & pipelined pumper — see [stocks/README.md](stocks/README.md). |
| `darknet/` | Standalone v3 Darknet automation — see [darknet/README.md](darknet/README.md). |
| `bn2/gang.js` | BitNode 2 / SF2 automated Combat or Hacking gang manager. |

## Gotchas

- **Re-run `start.js --reset` after leveling up.** Because `start.js` exits after launching tasks, higher hacking levels and newly bought cloud servers never move `core/share.js` off `home` or switch `batch/batch.js` to richer targets automatically. Re-run `start.js --reset` when `status.js` raises a `rebalance` alert.
- **`home` worker RAM starvation before 4 cloud servers exist.** When `home` reaches 64GB with fewer than 4 `pserv-*` servers, `start.js` runs `core/share.js` on `home`, which leaves only 8GB free (16GB at 128GB+). Because `batch/batch.js` reserves `HOME_RESERVE_GB` of 32GB on `home`, `home` contributes zero batch worker threads until you pass `--no-share` or buy a fourth cloud server and re-run `start.js`.
- **Shared RAM contention across parallel `batch/batch.js` controllers.** Each `batch/batch.js` instance reads `getRunnableHosts` independently and does not reserve RAM ahead of sibling batchers. Up to 30 concurrent batchers can race for the same free RAM, delaying batch launches or starving prep cycles on smaller fleets.
- **`eta.js` threshold mismatch.** `eta.js` measures readiness against EHT thresholds of 75 percent money and `minSec + 5`, whereas `batch/batch.js` preps to 99 percent money and `minSec + 0.05`, so `eta.js` can report `HACKING READY` while a batcher is still prepping.
