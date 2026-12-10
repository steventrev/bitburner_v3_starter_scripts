/**
 * Pipelined Stock Market Pumper (companion to stocks/stock.js)
 *
 * Uses spare network RAM to pipeline synchronized Drain (hack, stock:false) ->
 * W1 -> Pump (grow, stock:true) -> W2 cycles every ~2s on your top owned stocks.
 * Growing with { stock: true } repeatedly slams stock forecasts & prices upward.
 *
 * Usage:
 *   run stocks/stock-pump.js                       -> pipeline top 5 owned stocks (2s cadence)
 *   run stocks/stock-pump.js --targets=8           -> pump top 8 owned stocks
 *   run stocks/stock-pump.js --pipe=1000           -> 1s cadence (more aggressive)
 *   run stocks/stock-pump.js --sym=ECP             -> pump a specific stock symbol
 */

const SYM_TO_HOST = {
  ECP: "ecorp",
  MGCP: "megacorp",
  BLD: "blade",
  CLRK: "clarkinc",
  OMTK: "omnitek",
  FSIG: "4sigma",
  KGI: "kuai-gong",
  FLCM: "fulcrumtech",
  STM: "stormtech",
  DCOMM: "defcomm",
  HLS: "helios",
  VITA: "vitalife",
  ICRS: "icarus",
  UNV: "univ-energy",
  AERO: "aerocorp",
  OMN: "omnia",
  SLRS: "solaris",
  GPH: "global-pharm",
  NVMD: "nova-med",
  LXO: "lexo-corp",
  RHOC: "rho-construction",
  APHE: "alpha-ent",
  SYSC: "syscore",
  CTK: "computek",
  NTLK: "netlink",
  OMGA: "omega-net",
  FNS: "foodnstuff",
  SGC: "sigma-cosmetics",
  CTYS: "catalyst",
  MDYN: "microdyne",
  TITN: "titan-labs",
  JGN: "joesguns",
};

const H_SCRIPT = "batch/h.js";
const G_SCRIPT = "batch/g.js";
const W_SCRIPT = "batch/w.js";
const HOME_RESERVE_GB = 64;
const STEP_MS = 80;
const DEFAULT_PIPE_MS = 2000;
const MAX_IN_FLIGHT_PER_TARGET = 50;

/** @param {NS} ns */
export async function main(ns) {
  ns.disableLog("ALL");

  if (!ns.stock.hasTixApiAccess()) {
    ns.tprint("ERROR: TIX API Access is required.");
    return;
  }

  const targetsFlag = ns.args.find((a) => String(a).startsWith("--targets="));
  const maxTargets = targetsFlag ? Math.max(1, Number(String(targetsFlag).split("=")[1]) || 5) : 5;

  const pipeFlag = ns.args.find((a) => String(a).startsWith("--pipe="));
  const pipeMs = pipeFlag ? Math.max(500, Number(String(pipeFlag).split("=")[1]) || DEFAULT_PIPE_MS) : DEFAULT_PIPE_MS;

  const symFlag = ns.args.find((a) => String(a).startsWith("--sym="));
  const forcedSym = symFlag ? String(symFlag).split("=")[1].toUpperCase() : null;

  const has4S = ns.stock.has4SDataTixApi();
  const hRam = ns.getScriptRam(H_SCRIPT);
  const gRam = ns.getScriptRam(G_SCRIPT);
  const wRam = ns.getScriptRam(W_SCRIPT);

  // Per-target scheduling state
  const prepUntil = new Map();
  const nextLaunch = new Map();
  const inFlightEnds = new Map(); // host -> number[] of end timestamps
  let batchId = 1;
  let lastCopy = 0;

  ns.tprint(
    `Started stocks/stock-pump.js (pipelined @ ${pipeMs}ms) | Mode: ${forcedSym ? `forced ${forcedSym}` : `top ${maxTargets} owned stocks`} | Run 'tail stocks/stock-pump.js' to monitor.`
  );

  while (true) {
    const now = Date.now();
    const hosts = getAllHosts(ns).filter((h) => ns.hasRootAccess(h));

    // Sync worker scripts periodically (every 30s) instead of every tick
    if (now - lastCopy > 30_000) {
      for (const h of hosts) {
        if (h !== "home") {
          ns.scp([H_SCRIPT, G_SCRIPT, W_SCRIPT], h, "home");
        }
      }
      lastCopy = now;
    }

    const targets = pickTargets(ns, maxTargets, forcedSym, has4S);

    if (targets.length === 0) {
      ns.print("No owned pumpable stocks right now — waiting for stocks/stock.js to buy...");
      await ns.sleep(2000);
      continue;
    }

    for (const t of targets) {
      // Prune completed in-flight batches
      const active = (inFlightEnds.get(t.host) ?? []).filter((ts) => ts > now);
      inFlightEnds.set(t.host, active);

      if ((prepUntil.get(t.host) ?? 0) > now) continue;
      if ((nextLaunch.get(t.host) ?? 0) > now) continue;
      if (active.length >= MAX_IN_FLIGHT_PER_TARGET) continue;

      const minSec = ns.getServerMinSecurityLevel(t.host);
      const sec = ns.getServerSecurityLevel(t.host);
      const maxMoney = ns.getServerMaxMoney(t.host);
      const money = ns.getServerMoneyAvailable(t.host);
      const tW = ns.getWeakenTime(t.host);
      const tG = ns.getGrowTime(t.host);
      const tH = ns.getHackTime(t.host);

      // Prep phase 1: bring security to min (only when no pipeline active)
      if (sec > minSec + 2 && active.length === 0) {
        const wThreads = Math.ceil((sec - minSec) / 0.05) + 5;
        if (launch(ns, hosts, W_SCRIPT, wRam, wThreads, [t.host, 0, batchId++])) {
          prepUntil.set(t.host, now + tW + STEP_MS);
          ns.print(`[${t.sym}/${t.host}] Prep weaken (${wThreads}t, ${Math.round(tW / 1000)}s)`);
        }
        continue;
      }

      // Prep phase 2: if money is low and no pipeline active, grow with { stock: true } + weaken
      if (money < maxMoney * 0.5 && active.length === 0) {
        const mult = Math.max(2, maxMoney / Math.max(1, money));
        const gThreads = Math.ceil(ns.growthAnalyze(t.host, mult) * 1.1);
        const wThreads = Math.ceil((gThreads * 0.004) / 0.05) + 5;
        const gDelay = Math.max(0, tW - tG - STEP_MS);
        const id = batchId++;

        const okG = launch(ns, hosts, G_SCRIPT, gRam, gThreads, [t.host, gDelay, true, id]);
        const okW = launch(ns, hosts, W_SCRIPT, wRam, wThreads, [t.host, 0, id]);
        if (okG && okW) {
          prepUntil.set(t.host, now + tW + STEP_MS);
          ns.print(
            `[${t.sym}/${t.host}] Prep PUMP G(${gThreads}t, stock:true) + W(${wThreads}t) | f=${t.forecast} | ${Math.round(tW / 1000)}s`
          );
        }
        continue;
      }

      // Pipelined H(stock:false) -> W1 -> G(stock:true) -> W2 batch
      const baseMoney = Math.max(money, maxMoney * 0.8);
      const drainTarget = baseMoney * 0.9;
      const hThreads = Math.max(1, Math.floor(ns.hackAnalyzeThreads(t.host, drainTarget)));
      const w1Threads = Math.ceil((hThreads * 0.002) / 0.05) + 5;
      const gThreads = Math.ceil(ns.growthAnalyze(t.host, 12) * 1.1);
      const w2Threads = Math.ceil((gThreads * 0.004) / 0.05) + 5;

      const totalRamNeeded = hThreads * hRam + w1Threads * wRam + gThreads * gRam + w2Threads * wRam;
      if (getTotalFreeRam(ns, hosts) < totalRamNeeded) {
        // Not enough free RAM for another pipelined batch right now; wait for a slot
        nextLaunch.set(t.host, now + pipeMs);
        continue;
      }

      const end = Math.max(tH, tG, tW) + STEP_MS * 4;
      const dH = Math.max(0, end - STEP_MS * 3 - tH);
      const dW1 = Math.max(0, end - STEP_MS * 2 - tW);
      const dG = Math.max(0, end - STEP_MS * 1 - tG);
      const dW2 = Math.max(0, end - tW);
      const id = batchId++;

      launch(ns, hosts, H_SCRIPT, hRam, hThreads, [t.host, dH, id]);
      launch(ns, hosts, W_SCRIPT, wRam, w1Threads, [t.host, dW1, id]);
      launch(ns, hosts, G_SCRIPT, gRam, gThreads, [t.host, dG, true, id]);
      launch(ns, hosts, W_SCRIPT, wRam, w2Threads, [t.host, dW2, id]);

      active.push(now + end + STEP_MS);
      inFlightEnds.set(t.host, active);
      nextLaunch.set(t.host, now + pipeMs);

      if (active.length === 1 || active.length % 10 === 0) {
        ns.print(
          `[${t.sym}/${t.host}] PIPE #${active.length}/${MAX_IN_FLIGHT_PER_TARGET} H(${hThreads}t) -> G(${gThreads}t, stock:true) | f=${t.forecast} | free=${ns.format.ram(getTotalFreeRam(ns, hosts))}`
        );
      }
    }

    await ns.sleep(250);
  }
}

function pickTargets(ns, maxTargets, forcedSym, has4S) {
  const myHack = ns.getHackingLevel();
  const list = [];

  for (const sym of ns.stock.getSymbols()) {
    if (forcedSym && sym !== forcedSym) continue;
    const host = SYM_TO_HOST[sym];
    if (!host || !ns.serverExists(host) || !ns.hasRootAccess(host)) continue;
    if (ns.getServerRequiredHackingLevel(host) > myHack) continue;

    const [shares] = ns.stock.getPosition(sym);
    if (!forcedSym && shares <= 0) continue;

    const price = ns.stock.getBidPrice(sym);
    const vol = has4S ? ns.stock.getVolatility(sym) : 0.01;
    const forecast = has4S ? ns.stock.getForecast(sym).toFixed(2) : "?";
    const score = Math.max(1, shares * price) * vol;

    list.push({ sym, host, shares, score, forecast });
  }

  return list.sort((a, b) => b.score - a.score).slice(0, maxTargets);
}

function getAllHosts(ns) {
  const seen = new Set(["home"]);
  const queue = ["home"];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const next of ns.scan(cur)) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return Array.from(seen);
}

function getHostFreeRam(ns, host) {
  const reserve = host === "home" ? HOME_RESERVE_GB : 0;
  return Math.max(0, ns.getServerMaxRam(host) - ns.getServerUsedRam(host) - reserve);
}

function getTotalFreeRam(ns, hosts) {
  return hosts.reduce((sum, h) => sum + getHostFreeRam(ns, h), 0);
}

function launch(ns, hosts, script, scriptRam, threads, args) {
  let remaining = threads;
  const sorted = [...hosts].sort((a, b) => getHostFreeRam(ns, b) - getHostFreeRam(ns, a));
  for (const h of sorted) {
    if (remaining <= 0) break;
    const avail = Math.floor(getHostFreeRam(ns, h) / scriptRam);
    if (avail <= 0) continue;
    const toRun = Math.min(remaining, avail);
    const pid = ns.exec(script, h, toRun, ...args);
    if (pid > 0) remaining -= toRun;
  }
  return remaining === 0;
}
