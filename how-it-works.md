# How bitburner_v3_starter_scripts works

## Overview

The `bitburner_v3_starter_scripts` repository automates early-game hacking, personal server growth, timed Hack, Weaken, Grow, Weaken (HWGW) batching, Darknet progression, and 4S TIX stock trading in Bitburner v3. You download all 19 scripts onto `home` with `pull.js`. You then run `start.js` to root reachable servers and launch workloads matched to your current `home` RAM. Once you unlock the stock market APIs, you run `stock.js` and `stock-pump.js` manually alongside the main suite.

The repository separates a one-shot orchestrator from small worker scripts because Bitburner calculates script RAM statically from referenced NetScript APIs. Keeping orchestration logic out of `batch/h.js`, `batch/w.js`, and `batch/g.js` lets those minimal workers pack into small public servers. Splitting `darknet/setStasisLink.js` out of `darknet/Darkweb.js` keeps the Darknet crawler at 10.50GB, below the 16GB RAM limit of the entry `darkweb` server.

## Key concepts

- **One-shot orchestration.** `start.js` and `deploy.js` scan the network, launch workloads, and exit right away so they free their own RAM. Rebalancing targets or moving services onto new cloud servers requires running `start.js` again.
- **Static RAM isolation.** Bitburner charges RAM for every `ns` call and certain matching identifier names present in a file. Small worker scripts import only one or two APIs so thousands of threads fit across fragmented server RAM.
- **Two-stage hacking progression.** Setups under 64GB of `home` RAM deploy independent `EHT.js` loops. Once `home` reaches 64GB, the suite replaces `EHT.js` with timed HWGW batches managed by `batch/batch.js`.
- **Port-based Darknet coordination.** Distributed `darknet/Darkweb.js` crawlers probe neighbors and solve puzzles in the field, while one `darknet/DarkServer.js` process on `home` caches solved passwords to `DarkServer.txt` over Ports 1 and 2.
- **Decoupled stock trading and pumping.** `stock.js` trades long-only positions on 4S forecasts every market tick without touching servers. `stock-pump.js` runs separately on spare network RAM and grows owned companies' servers with `stock: true` to raise their forecasts and share prices.

## How it works

### Bootstrapping and progression scale with home RAM

You install or update the codebase by running `pull.js` on `home`. It fetches all 19 scripts listed in `FILES` from the `main` branch on GitHub via `ns.wget` and appends a timestamp query string to bypass caching. If you pass `--clean`, `pull.js` removes every `.js` file on `home` except itself before downloading.

`start.js` handles network setup and workload selection in one pass. It parses optional flags (`--reset`, `--no-share`, `--no-xp`, `--no-darknet`, `--verbose-darknet`, `--targets=N`) plus an optional positional target server. First, `scanAll` walks the network with breadth-first `ns.scan` calls. Next, `rootServers` checks which port openers exist on `home` among `BruteSSH.exe`, `FTPCrack.exe`, `relaySMTP.exe`, `HTTPWorm.exe`, and `SQLInject.exe`, opens ports on reachable hosts, and calls `ns.nuke`.

If you pass `--reset`, `start.js` calls `stopManagedScripts` to stop `EHT.js`, `batch/batch.js`, `batch/h.js`, `batch/w.js`, `batch/g.js`, `share.js`, `xp.js`, `darknet/DarkServer.js`, and `darknet/Darkweb.js` across all rooted hosts. It also stops `darknet/Darkweb.js` on any Darknet servers recorded in `DarkServer.txt`. It leaves `buyservers.js` running so personal server upgrades continue without interruption.

After rooting, `start.js` branches on `BATCH_MIN_HOME_RAM`, which is 64GB. Both modes pick targets the same way when you do not pass a server name: they take rooted public servers whose `requiredHackingLevel` is at most half your hacking level, then rank them by `maxMoney` divided by `minSecurity`.

If `home` max RAM is below 64GB, `start.js` runs one thread of `deploy.js` without `--home` and exits. `deploy.js` scans and roots servers, kills running `EHT.js` processes, and fills every rooted public host with `EHT.js` against the top target (using a hacking-level floor of 1 and falling back to `n00dles` if none qualify). Each `EHT.js` worker costs 2.40GB and runs an infinite loop that weakens above `minSecurity + 5`, grows below 75 percent of `maxMoney`, and hacks otherwise.

When `home` max RAM is 64GB or more, `start.js` kills leftover `EHT.js` threads everywhere and launches the full suite. It starts `buyservers.js` on `home` and starts one `batch/batch.js` process per target. By default, `selectTargetCount` picks 5 targets with fewer than 4 `pserv-*` servers, and scales from 10 to 30 targets as total cloud RAM grows (10 under 1TB, 15 at 1TB, 20 at 64TB, 25 at 1PB, and 30 at 8PB or more). You can override that count with `--targets=N` or specify one explicit positional target.

```mermaid
flowchart TD
    Start["start.js on home"] --> Scan["Scan network and nuke openable servers"]
    Scan --> ResetCheck{"--reset flag passed?"}
    ResetCheck -->|Yes| Kill["Kill managed scripts except buyservers.js"]
    ResetCheck -->|No| RamCheck{"home max RAM >= 64GB?"}
    Kill --> RamCheck
    RamCheck -->|No| Deploy["Run deploy.js and fill rooted hosts with EHT.js"]
    RamCheck -->|Yes| Buy["Start buyservers.js on home"]
    Buy --> CloudCheck{"4 or more pserv hosts?"}
    CloudCheck -->|Yes| PoolSplit["Reserve share.js and xp.js pserv hosts: 50/25/25 under 1PB, 35/20/45 at 1PB+, or 2 batch / 20% share / rest XP at 4PB+"]
    PoolSplit --> Batch["Launch batch/batch.js for top 5 to 30 targets"]
    CloudCheck -->|No| Batch
    Batch --> DnetCheck{"DarkscapeNavigator.exe owned?"}
    DnetCheck -->|Yes| Darknet["Start darknet/DarkServer.js and darknet/Darkweb.js"]
    DnetCheck -->|No| HomeCheck{"Fewer than 4 pserv hosts?"}
    Darknet --> HomeCheck
    HomeCheck -->|Yes| HomeShare["Run share.js on home with 6GB reserved"]
    HomeCheck -->|No, cloud batch RAM >= home RAM| HomeXp["Run xp.js on home with 64GB reserved"]
```

`buyservers.js` prepares existing `pserv-*` servers right away by killing `EHT.js` and copying `batch/h.js`, `batch/w.js`, and `batch/g.js`. When run manually with `--eht`, it fills each server with `EHT.js` instead. It polls every 10 seconds without spending money until all 5 port openers exist on `home` so cloud upgrades never starve TOR purchases. It then polls every 5 seconds to purchase `pserv-0` through `pserv-24` at 8GB and sequentially double each host's RAM up to `ns.cloud.getRamLimit` or `2` raised to an optional exponent argument.

Once 4 or more `pserv-*` servers exist, `start.js` allocates dedicated `share.js` and `xp.js` servers at full threads with `--worker` before launching `batch/batch.js` so batchers cannot race for their RAM. Under 1PB of total cloud RAM, `start.js` splits the fleet 50 percent for batching, 25 percent for `share.js`, and 25 percent for `xp.js`. At 1PB to 4PB, it shifts to 35 percent for batching, 20 percent for `share.js`, and 45 percent for `xp.js` because `share.js` has logarithmic diminishing returns while `xp.js` scales linearly. At 4PB or more, it caps batching at 2 cloud servers (`pserv-0` and `pserv-1`), keeps 20 percent on `share.js`, and puts the remaining fleet on `xp.js`. When fewer than 4 `pserv-*` servers exist and `--no-share` is absent, `start.js` runs `share.js` on `home` after starting the other controllers. When 4 or more `pserv-*` servers exist, the batching cloud slice has at least as much RAM as `home`, and `--no-xp` is absent, `start.js` fills `home`'s remaining RAM (reserving 64GB) with `xp.js --worker` so `home`'s CPU cores farm Hacking XP without starving early-game batchers. Both `share.js` and `xp.js` reserve 6GB on `home` and 0GB elsewhere, and use `spawnDelay: 0` when run manually.

### HWGW batching staggers worker waves across all rooted RAM

`batch/batch.js` runs as one controller process per target server and steals a configurable fraction per cycle, with a default of `0.25`. On startup, it kills any `EHT.js` instances across all rooted hosts so stray threads cannot shift target security or cash during timed waves.

Before launching batches, `prepTarget` stabilizes the target to within `0.05` of `minSecurity` and at least 99 percent of `maxMoney`. It first dispatches weaken-only waves of `batch/w.js` until security reaches `minSecurity` and sleeps `weakenTime + 40ms` after each wave. Once security is minimal, it pairs `batch/g.js` and `batch/w.js` so grow lands 40ms before the compensating weaken, and sleeps `Math.max(weakenTime, growTime) + 80ms` until cash reaches 99 percent.

In the main loop, `batch/batch.js` enforces a desync guard. If security exceeds `minSecurity + 5` or cash drops below 50 percent of `maxMoney`, the controller re-runs `prepTarget` before scheduling new batches.

For each batch, `calculateBatch` computes thread counts and delays. When `Formulas.exe` is on `home`, it simulates a server at `minDifficulty` and `moneyMax` and calls `ns.formulas.hacking` functions so math stays accurate while earlier batches are in flight. Without `Formulas.exe`, it falls back to `ns.getHackTime`, `ns.getGrowTime`, `ns.getWeakenTime`, `ns.hackAnalyze`, and `ns.growthAnalyze` on live server state.

Every batch schedules four waves spaced by `SPACER_MS`, which is 40ms:

1. `batch/h.js` steals the target fraction and lands at `weakenTime - 40ms`.
2. The first `batch/w.js` wave clears hack security and lands at `weakenTime` with a delay of 0.
3. `batch/g.js` restores the stolen cash and lands at `weakenTime + 40ms`.
4. The second `batch/w.js` wave clears grow security and lands at `weakenTime + 80ms`.

`getRunnableHosts` gathers all rooted servers, subtracts `HOME_RESERVE_GB` of 32GB on `home`, filters for hosts with more than 1.75GB free, and sorts descending by free RAM. `launchBatch` sums free RAM across those hosts and aborts without launching any threads if the batch does not fit, sleeping 200ms before retrying. When enough RAM is available, `dispatchThreads` allocates threads greedily across hosts, lazily copies `batch/h.js`, `batch/w.js`, and `batch/g.js` once per host via `copiedHosts`, and executes each worker with a `Math.random()` argument so Bitburner allows concurrent instances of the same script on one host. After a successful launch, the controller sleeps 160ms before queuing the next overlapping batch.

### Darknet automation splits solving from coordination to fit under 16GB

Darknet crawlers train Charisma XP and earn passive cash with `ns.dnet.phishingAttack`, open `.cache` reward files, and push deeper toward `(The Labyrinth)`. Both `darknet/DarkServer.js` and `darknet/Darkweb.js` require `DarkscapeNavigator.exe` on `home` and exit immediately without it. Once owned, `start.js` launches both on `home` with `--quiet` by default (unless `--verbose-darknet` is passed) to suppress `.cache` toast popups and startup terminal noise.

`darknet/DarkServer.js` runs only on `home` as the central database and stasis-link manager. On startup, it reads `DarkServer.txt` into `ServerDatabase` and converts empty string passwords back to `null` unless `modelId` is `ZeroLogon`, so unsolved hosts stay distinct from blank-password hosts. It reads incoming messages on Port 1 and writes replies on Port 2. When a crawler sends `SendServerDetails`, `DarkServer.js` invalidates the cached password if `passwordLength`, `modelId`, or `passwordFormat` changed, updates the record, and writes the `requestId` and cached password or `null` to Port 2. When a crawler sends `SendPassword`, `DarkServer.js` saves the solved password.

When Port 1 is empty, `DarkServer.js` logs solve counts by `modelId`, writes `DarkServer.txt` every second loop, and calls `freeShallowStasisLinks`. That helper reads `ns.dnet.getStasisLinkedServers`, keeps the deepest linked server intact, and clears stasis links on other online hosts at depth 24 or less. To clear a link, it calls `ns.dnet.connectToSession` with the cached password and runs `darknet/setStasisLink.js` with argument `"0"`.

```mermaid
flowchart LR
    WebHome["darknet/Darkweb.js on home or Darknet host"] -->|"1. Probe neighbors"| Target["Neighbor Darknet server"]
    WebHome -->|"2. SendServerDetails on Port 1"| Coordinator["darknet/DarkServer.js on home"]
    Coordinator -->|"3. Read and update"| DB["DarkServer.txt cache"]
    Coordinator -->|"4. Cached password or null on Port 2"| WebHome
    WebHome -->|"5. Authenticate, Heartbleed, or labreport"| Target
    WebHome -->|"6. SendPassword on Port 1"| Coordinator
    WebHome -->|"7. Copy and start Darkweb.js"| Target
    Coordinator -->|"8. Clear shallow stasis links"| Shallow["Linked server with depth <= 24"]
```

`darknet/Darkweb.js` is a self-spreading crawler that probes adjacent Darknet hosts with `ns.dnet.probe` every 2 seconds. On its first loop, it skips neighbors that already have root access. For each neighbor, it sends server details to `DarkServer.js` on Port 1 and polls Port 2 with `peek` until its `requestId` reaches the front, evicting stale head messages older than 10 seconds before a 5-second RPC deadline. If the neighbor lacks an active session and any cached password fails, `serverSolver` dispatches by `details.modelId` across all 25 Bitburner v3 models:

- Nine one-shot zero-Heartbleed models solve on the first attempt, including empty passwords, echo hints, numeric captchas, buffer overflows, prime factorization, binary decoding, XOR masks, base conversion, and arithmetic evaluation.
- Four dictionary models filter built-in wordlists by `passwordLength` and `passwordFormat`.
- Eleven interactive Heartbleed models pair `tryAuth` with `ns.dnet.heartbleed` log inspection. `tryAuth` retries HTTP 408 timeouts up to five times and aborts on fatal status codes 351, 404, 451, and 503.
- `(The Labyrinth)` solves automatically with depth-first search and `ns.dnet.labreport`.

Once authenticated, `Darkweb.js` sends the solved password back to Port 1, copies itself and `darknet/setStasisLink.js` to the neighbor, and starts `Darkweb.js` there with `preventDuplicates` set to `true` (forwarding `--quiet` if active) if free RAM suffices. When running on a Darknet host rather than `home`, `Darkweb.js` also frees blocked RAM with `ns.dnet.memoryReallocation`, opens `.cache` files with `ns.dnet.openCache(filename, quiet)`, runs `darknet/setStasisLink.js` when at maximum depth with over 18GB of RAM, and triggers `ns.dnet.phishingAttack` every cycle.

### Stock trading buys 4S winners while stock-pump raises their prices

`stock.js` and `stock-pump.js` are standalone scripts that `start.js` never launches or stops. `stock.js` trades long-only positions so it works in BitNode 1, where shorting is unavailable. It requires both TIX API Access and the 4S Market Data TIX API (`$25b`), except when you pass `--liquidate`. Passing `--liquidate` requires only TIX API Access. That flag kills any other running `stock.js` process on `home`, sells every owned position, and prints the proceeds and net profit after commissions.

Each market tick, `stock.js` runs three steps and then waits for `ns.stock.nextUpdate`:

1. It sells every owned position whose forecast drops below `SELL_FORECAST` (`0.50`) so capital frees up before new buys run.
2. It scores all symbols with `volatility * (forecast - 0.5)`, keeps those at or above `BUY_FORECAST` (`0.60`), and sorts them from highest score to lowest.
3. It spends cash above the reserve minus `COMMISSION` (`100_000`) on the top candidates, up to each stock's `getMaxShares` cap. The reserve defaults to `DEFAULT_RESERVE` (`10_000_000`), and you can override it with `--reserve=N`.

`stock.js` skips any order smaller than `MIN_BUY_SPEND` (`5_000_000`) so the `100_000` flat commission does not eat thin trades. After trading, `stock.js` logs cash, equity, total net worth, realized profit, and the game's `sinceInstall.stock` total from `ns.getMoneySources`.

```mermaid
flowchart LR
    Trader["stock.js on home"] -->|"1. Sell forecast < 0.50, buy >= 0.60"| Portfolio["Owned long positions"]
    Portfolio -->|"2. Pick top owned stocks by value * volatility"| Pumper["stock-pump.js on home"]
    Pumper -->|"3. Drain server with batch/h.js (stock: false)"| Server["Company server"]
    Server -->|"4. Weaken, grow with batch/g.js (stock: true), weaken"| Market["Higher forecast and share price"]
    Market -->|"5. Next tick via ns.stock.nextUpdate"| Trader
```

`stock-pump.js` pairs with `stock.js` to raise the forecasts and prices of owned stocks. It requires TIX API Access and works without the 4S Market Data TIX API. Every 30 seconds, it copies `batch/h.js`, `batch/g.js`, and `batch/w.js` to every rooted non-home host. On each 250ms loop, `pickTargets` maps stock symbols to company servers through `SYM_TO_HOST`, which covers 32 symbols from `ECP` to `JGN`. It keeps rooted servers within your hacking level and ranks owned positions by `Math.max(1, shares * bidPrice) * volatility`. Without 4S data, `pickTargets` uses a fixed volatility of `0.01`. By default, `stock-pump.js` pumps the top 5 owned stocks. Pass `--targets=N` to change that count, or pass `--sym=SYM` to pump one symbol even when you hold zero shares.

Before pipelining a target, `stock-pump.js` preps it whenever no batches are in flight. If security exceeds `minSecurity + 2`, it dispatches a weaken wave with `batch/w.js` and waits `weakenTime + 80ms`. If server cash is below 50 percent of `maxMoney`, it pairs a `batch/g.js` wave with `stock` set to `true` and a compensating `batch/w.js` wave, then waits `weakenTime + 80ms`.

Once a target is prepped, `stock-pump.js` launches overlapping four-wave cycles on a `--pipe=ms` cadence (default `2000` ms, minimum `500` ms). It caps each target at `MAX_IN_FLIGHT_PER_TARGET` (`50`) concurrent batches. Each cycle drains 90 percent of `Math.max(money, maxMoney * 0.8)` without pushing the stock down, then grows the server back with `stock: true` so only the grow moves the stock. Every cycle spaces its four waves by `STEP_MS` (`80` ms):

1. `batch/h.js` drains cash with `stock: false` (the default in `ns.hack`) and lands at `end - 240ms`.
2. The first `batch/w.js` wave clears hack security and lands at `end - 160ms`.
3. `batch/g.js` runs a 12x growth with `stock: true` and lands at `end - 80ms`.
4. The second `batch/w.js` wave clears grow security and lands at `end`.

Here `end` equals the longest of hack, grow, and weaken time plus `320` ms. Before dispatching a cycle, `stock-pump.js` checks `getTotalFreeRam` across all rooted hosts while reserving `HOME_RESERVE_GB` (`64` GB) on `home` and `0` GB elsewhere. If free RAM is too low, it waits one `--pipe` interval and retries. Otherwise, `launch` spreads each wave greedily across hosts sorted from most free RAM to least.

### Monitoring utilities read live server state without modifying processes

Three read-only scripts inspect the live network from `home` and print results to the terminal without altering running tasks.

`status.js` walks the network with breadth-first search and prints a compact JSON summary by default, or readable text with `--text`. Adding `--all` includes per-target batch totals and every non-home server. It reports BitNode/run durations, owned Source-Files, player stats, multipliers, city/jobs, TOR and stock API access, installed augmentations, owned EXEs, network RAM, thread counts, and active workloads. It also emits five alerts when action is needed: `readyToRoot` for unrooted hosts you can nuke now, `pendingBackdoors` for rooted faction servers you can backdoor now, `prepping` for active batch targets still weakening/growing (`h === 0`) with weaken-cycle ETAs, `desynced` for actively hacking batch targets (`h > 0`) above `minDifficulty + 5`, and `rebalance` when at least 8 targets are active and an idle eligible server outscores the weakest active target.

`eta.js` checks a single target, which defaults to `phantasy`, and counts active `EHT.js`, `batch/w.js`, and `batch/g.js` threads targeting it across the network. It classifies the target as `WEAKENING`, `GROWING`, or `HACKING READY` and estimates remaining weaken and grow cycles against EHT thresholds.

`path.js` builds a breadth-first parent map from `home`. Given a server name, it prints the `connect` chain from `home` to that host. With no arguments, it prints copyable `connect` and `backdoor` command chains for any server in `CSEC`, `avmnite-02h`, `I.I.I.I`, `run4theh111z`, and `w0r1d_d43m0n` that is rooted, un-backdoored, and within your hacking level.

## Where things live

| Path | Role |
| :--- | :--- |
| `pull.js` | Downloads all 19 scripts onto `home` from GitHub with cache-busting and optional `--clean` wipe. |
| `start.js` | One-shot orchestrator that roots servers, runs `--reset` cleanup, and picks EHT or batch mode. |
| `deploy.js` | Roots reachable servers and fills public hosts with `EHT.js` when `home` has under 64GB RAM. |
| `EHT.js` | Early-game 2.40GB weaken, grow, and hack worker loop. |
| `buyservers.js` | Waits for 5 port openers, buys `pserv-0` through `pserv-24` at 8GB, and doubles RAM up to cap. |
| `share.js` | Self-spawns across free RAM with 6GB reserved on `home` to boost faction reputation gain. |
| `xp.js` | Self-spawns across free RAM with 6GB reserved on `home` to farm hacking XP via `ns.weaken`. |
| `batch/batch.js` | Preps one target and launches staggered HWGW batches across all rooted RAM. |
| `batch/h.js`, `batch/w.js`, `batch/g.js` | Minimal one-shot hack, weaken, and grow workers (`g.js` supports an optional `stock` flag for stock manipulation). |
| `darknet/DarkServer.js` | Coordinator on `home` that persists `DarkServer.txt`, answers Port 1 and Port 2 queries, and clears shallow stasis links. |
| `darknet/Darkweb.js` | Self-spreading Darknet crawler (10.50GB) that solves all 25 models, opens caches, frees blocked RAM, and phishes. |
| `darknet/setStasisLink.js` | Separate wrapper for `ns.dnet.setStasisLink` that keeps `Darkweb.js` under 16GB RAM. |
| `stock.js` | Standalone 4S TIX long-only stock trader (`forecast >= 0.60` buy, `< 0.50` sell), `--reserve=N`, `--liquidate`, and live `Stats(stock)` readout. |
| `stock-pump.js` | Pipelined companion to `stock.js` that runs `H(stock:false) -> W -> G(stock:true) -> W` cycles across spare RAM to pump owned stocks (`--targets=N`, `--pipe=ms`, `--sym=SYM`). |
| `status.js` | Read-only terminal snapshot of stats, workloads, RAM, targets, and alerts in JSON or `--text`. |
| `eta.js` | Read-only readiness and cycle estimator for one target server. |
| `path.js` | Read-only BFS pathfinder for `connect` chains and ready faction backdoors. |

## Gotchas

- **Re-run `start.js --reset` after leveling up.** Because `start.js` exits after launching tasks, higher hacking levels and newly bought cloud servers never move `share.js` off `home` or switch `batch/batch.js` to richer targets automatically. Re-run `start.js --reset` when `status.js` raises a `rebalance` alert.
- **`home` worker RAM starvation before 4 cloud servers exist.** When `home` reaches 64GB with fewer than 4 `pserv-*` servers, `start.js` runs `share.js` on `home`, which leaves only 6GB free. Because `batch/batch.js` reserves `HOME_RESERVE_GB` of 32GB on `home`, `home` contributes zero batch worker threads until you pass `--no-share` or buy a fourth cloud server and re-run `start.js`.
- **Shared RAM contention across parallel `batch/batch.js` controllers.** Each `batch/batch.js` instance reads `getRunnableHosts` independently and does not reserve RAM ahead of sibling batchers. Up to 30 concurrent batchers can race for the same free RAM, delaying batch launches or starving prep cycles on smaller fleets.
- **`eta.js` threshold mismatch and unused `status.json`.** `eta.js` measures readiness against EHT thresholds of 75 percent money and `minSec + 5`, whereas `batch/batch.js` preps to 99 percent money and `minSec + 0.05`, so `eta.js` can report `HACKING READY` while a batcher is still prepping. In addition, `status.js` prints only to the terminal and never reads or updates the static `status.json` file checked into the repository.
- **Naming a variable `attempt` breaks `darknet/Darkweb.js`.** Bitburner's static RAM parser charges 10GB for `codingcontract.attempt` if any local variable is named `attempt`. `darknet/Darkweb.js` names its loop variable `retry` in `tryAuth` so the crawler stays at 10.50GB, under the 16GB cap on `darkweb`.
- **Minor Darknet concurrency quirks.** `darknet/Darkweb.js` calls `ns.exec` on `darknet/setStasisLink.js` without `preventDuplicates` when at max depth with over 18GB of RAM, and all crawlers share Port 2 via `peek`, so a timed-out caller can delay other Port 2 replies for up to 10 seconds until stale eviction clears it.
- **`stock.js` and `stock-pump.js` run outside `start.js`.** `start.js` neither launches nor stops `stock.js` or `stock-pump.js`. Running `start.js --reset` still kills `batch/h.js`, `batch/w.js`, and `batch/g.js` across the network. That cleanup cancels in-flight `stock-pump.js` waves while `inFlightEnds` keeps counting their old timestamps until they expire.
- **Target and RAM contention between `batch/batch.js` and `stock-pump.js`.** Both scripts draw from the same free RAM pool and can target the same corporate servers. When `stock-pump.js` drains 90 percent of a shared target's cash, it can drop that server below `batch/batch.js`'s 50 percent cash desync guard and trigger repeated `prepTarget` cycles. `stock-pump.js` checks `getTotalFreeRam` before a cycle, but it ignores the return value of each `launch` call. A concurrent batcher can claim RAM mid-dispatch and leave a pump wave short on threads.
