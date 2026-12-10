/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Timed HWGW (Hack-Weaken-Grow-Weaken) batcher.
// Uses Formulas.exe when available; falls back to standard NS estimates otherwise.
// Usage: run batch.js [target] [hackFraction]

const WORKERS = ["batch/h.js", "batch/w.js", "batch/g.js"];
const SPACER_MS = 40;
const HOME_RESERVE_GB = 32;

/** @param {NS} ns */
export async function main(ns) {
  ns.disableLog("ALL");

  const target = ns.args[0] || selectBestTarget(ns);
  const hackFraction = Number(ns.args[1]) || 0.25;

  if (!target) {
    ns.tprint("ERROR: No valid rooted target found.");
    return;
  }

  ns.tprint(`Starting HWGW batcher on ${target} (steal ${(hackFraction * 100).toFixed(0)}%/batch)`);

  // Stop core/EHT.js across all rooted servers so it doesn't compete for RAM or disrupt batch timing
  for (const host of getAllRootedHosts(ns)) {
    if (ns.scriptRunning("core/EHT.js", host)) {
      ns.scriptKill("core/EHT.js", host);
    }
  }

  const copiedHosts = new Set(["home"]);

  // Ensure target is prepped (min security, max money)
  await prepTarget(ns, target, copiedHosts);

  // Main HWGW batch loop
  while (true) {
    if (
      ns.getServerSecurityLevel(target) > ns.getServerMinSecurityLevel(target) + 5 ||
      ns.getServerMoneyAvailable(target) < ns.getServerMaxMoney(target) * 0.5
    ) {
      await prepTarget(ns, target, copiedHosts);
      continue;
    }

    const hosts = getRunnableHosts(ns);
    const batch = calculateBatch(ns, target, hackFraction);
    if (!batch) {
      await ns.sleep(1000);
      continue;
    }

    const launched = launchBatch(ns, hosts, target, batch, copiedHosts);
    if (!launched) {
      // Wait for RAM to free up
      await ns.sleep(200);
      continue;
    }

    await ns.sleep(SPACER_MS * 4);
  }
}

async function prepTarget(ns, target, copiedHosts) {
  while (
    ns.getServerSecurityLevel(target) > ns.getServerMinSecurityLevel(target) + 0.05 ||
    ns.getServerMoneyAvailable(target) < ns.getServerMaxMoney(target) * 0.99
  ) {
    const hosts = getRunnableHosts(ns);
    const secDiff = ns.getServerSecurityLevel(target) - ns.getServerMinSecurityLevel(target);
    const weakenThreads = Math.ceil(secDiff / 0.05);

    if (weakenThreads > 0) {
      dispatchThreads(ns, hosts, "batch/w.js", weakenThreads, target, 0, copiedHosts);
      await ns.sleep(ns.getWeakenTime(target) + SPACER_MS);
      continue;
    }

    const curMoney = Math.max(ns.getServerMoneyAvailable(target), 1);
    const maxMoney = ns.getServerMaxMoney(target);
    const growMult = maxMoney / curMoney;
    const growThreads = Math.ceil(ns.growthAnalyze(target, growMult));
    const postGrowWeaken = Math.ceil((growThreads * 0.004) / 0.05);

    const growTime = ns.getGrowTime(target);
    const weakenTime = ns.getWeakenTime(target);
    const growDelay = Math.max(0, weakenTime - growTime - SPACER_MS);

    dispatchThreads(ns, hosts, "batch/g.js", growThreads, target, growDelay, copiedHosts);
    dispatchThreads(ns, hosts, "batch/w.js", postGrowWeaken, target, 0, copiedHosts);
    await ns.sleep(Math.max(weakenTime, growTime) + SPACER_MS * 2);
  }
}

function calculateBatch(ns, target, hackFraction) {
  const server = ns.getServer(target);
  const player = ns.getPlayer();
  const hasFormulas = ns.fileExists("Formulas.exe", "home");

  let hackTime, growTime, weakenTime, hackThreads, growThreads;

  if (hasFormulas) {
    server.hackDifficulty = server.minDifficulty;
    server.moneyAvailable = server.moneyMax;

    hackTime = ns.formulas.hacking.hackTime(server, player);
    growTime = ns.formulas.hacking.growTime(server, player);
    weakenTime = ns.formulas.hacking.weakenTime(server, player);

    const hackPct = ns.formulas.hacking.hackPercent(server, player);
    if (hackPct <= 0) return null;
    hackThreads = Math.max(1, Math.floor(hackFraction / hackPct));

    server.moneyAvailable = server.moneyMax * (1 - Math.min(0.99, hackThreads * hackPct));
    growThreads = Math.max(1, Math.ceil(ns.formulas.hacking.growThreads(server, player, server.moneyMax)));
  } else {
    hackTime = ns.getHackTime(target);
    growTime = ns.getGrowTime(target);
    weakenTime = ns.getWeakenTime(target);

    const hackPct = ns.hackAnalyze(target);
    if (hackPct <= 0) return null;
    hackThreads = Math.max(1, Math.floor(hackFraction / hackPct));
    const growMult = 1 / Math.max(0.01, 1 - Math.min(0.99, hackThreads * hackPct));
    growThreads = Math.max(1, Math.ceil(ns.growthAnalyze(target, growMult)));
  }

  const weaken1Threads = Math.max(1, Math.ceil((hackThreads * 0.002) / 0.05));
  const weaken2Threads = Math.max(1, Math.ceil((growThreads * 0.004) / 0.05));

  // Land order: H -> W1 -> G -> W2, spaced by SPACER_MS
  const hackDelay = weakenTime - hackTime - SPACER_MS;
  const weaken1Delay = 0;
  const growDelay = weakenTime - growTime + SPACER_MS;
  const weaken2Delay = SPACER_MS * 2;

  return {
    hackThreads,
    weaken1Threads,
    growThreads,
    weaken2Threads,
    hackDelay: Math.max(0, hackDelay),
    weaken1Delay,
    growDelay: Math.max(0, growDelay),
    weaken2Delay,
  };
}

function launchBatch(ns, hosts, target, b, copiedHosts) {
  const hRam = ns.getScriptRam("batch/h.js");
  const wRam = ns.getScriptRam("batch/w.js");
  const gRam = ns.getScriptRam("batch/g.js");
  const totalRamNeeded =
    b.hackThreads * hRam +
    (b.weaken1Threads + b.weaken2Threads) * wRam +
    b.growThreads * gRam;

  const totalFreeRam = hosts.reduce((sum, h) => sum + h.freeRam, 0);
  if (totalFreeRam < totalRamNeeded) return false;

  dispatchThreads(ns, hosts, "batch/h.js", b.hackThreads, target, b.hackDelay, copiedHosts);
  dispatchThreads(ns, hosts, "batch/w.js", b.weaken1Threads, target, b.weaken1Delay, copiedHosts);
  dispatchThreads(ns, hosts, "batch/g.js", b.growThreads, target, b.growDelay, copiedHosts);
  dispatchThreads(ns, hosts, "batch/w.js", b.weaken2Threads, target, b.weaken2Delay, copiedHosts);
  return true;
}

function dispatchThreads(ns, hosts, script, threadsNeeded, target, delay, copiedHosts) {
  const scriptRam = ns.getScriptRam(script);
  let remaining = threadsNeeded;

  for (const host of hosts) {
    if (remaining <= 0) break;
    const canRun = Math.floor(host.freeRam / scriptRam);
    if (canRun <= 0) continue;

    const t = Math.min(remaining, canRun);
    if (!copiedHosts.has(host.name)) {
      ns.scp(WORKERS, host.name, "home");
      copiedHosts.add(host.name);
    }
    const pid = ns.exec(script, host.name, t, target, delay, Math.random());
    if (pid !== 0) {
      host.freeRam -= t * scriptRam;
      remaining -= t;
    }
  }
}

function getAllRootedHosts(ns) {
  const visited = new Set(["home"]);
  const queue = ["home"];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const next of ns.scan(cur)) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return [...visited].filter((name) => ns.hasRootAccess(name));
}

function getRunnableHosts(ns) {
  const hosts = [];
  for (const name of getAllRootedHosts(ns)) {
    const maxRam = ns.getServerMaxRam(name);
    const usedRam = ns.getServerUsedRam(name);
    const reserve = name === "home" ? HOME_RESERVE_GB : 0;
    const freeRam = Math.max(0, maxRam - usedRam - reserve);
    if (freeRam > 1.75) {
      hosts.push({ name, freeRam });
    }
  }
  return hosts.sort((a, b) => b.freeRam - a.freeRam);
}

function selectBestTarget(ns) {
  const myHack = ns.getHackingLevel();
  const visited = new Set(["home"]);
  const queue = ["home"];
  let best = null;
  let bestScore = 0;

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const next of ns.scan(cur)) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  for (const host of visited) {
    if (host === "home" || !ns.hasRootAccess(host)) continue;
    if (ns.getServerRequiredHackingLevel(host) > myHack / 2) continue;
    const maxMoney = ns.getServerMaxMoney(host);
    if (maxMoney <= 0) continue;
    const score = maxMoney / ns.getServerMinSecurityLevel(host);
    if (score > bestScore) {
      bestScore = score;
      best = host;
    }
  }
  return best;
}
