/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

/** @param {NS} ns */
export async function main(ns) {
  const target = ns.args[0] || "phantasy";
  if (!ns.serverExists(target)) {
    ns.tprint(`ERROR: Server "${target}" not found.`);
    return;
  }

  const maxMoney = ns.getServerMaxMoney(target);
  const curMoney = Math.max(ns.getServerMoneyAvailable(target), 1);
  const moneyThresh = maxMoney * 0.75;

  const minSec = ns.getServerMinSecurityLevel(target);
  const curSec = ns.getServerSecurityLevel(target);
  const secThresh = minSec + 5;

  const weakenTime = ns.getWeakenTime(target);
  const growTime = ns.getGrowTime(target);
  const hackTime = ns.getHackTime(target);
  const hackChance = ns.hackAnalyzeChance(target);

  // Count active threads targeting this server across the network
  const visited = new Set(["home"]);
  const queue = ["home"];
  let activeThreads = 0;
  let weakenThreads = 0;
  let growThreads = 0;
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const p of ns.ps(cur)) {
      if (p.args[0] !== target) continue;
      if (p.filename === "core/EHT.js") {
        activeThreads += p.threads;
        weakenThreads += p.threads;
        growThreads += p.threads;
      } else if (p.filename === "batch/w.js") {
        activeThreads += p.threads;
        weakenThreads += p.threads;
      } else if (p.filename === "batch/g.js") {
        activeThreads += p.threads;
        growThreads += p.threads;
      }
    }
    for (const next of ns.scan(cur)) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }

  let phase = "HACKING READY";
  if (curSec > secThresh) phase = "WEAKENING";
  else if (curMoney < moneyThresh) phase = "GROWING";

  ns.tprint(`=== ETA: ${target} (${phase}) ===`);
  ns.tprint(`Active threads (EHT/batch): ${activeThreads} (weaken: ${weakenThreads}, grow: ${growThreads})`);
  ns.tprint(
    `Security: ${curSec.toFixed(2)} / ${minSec.toFixed(2)} (thresh: ${secThresh.toFixed(2)})`
  );
  ns.tprint(
    `Money: $${ns.format.number(curMoney, 2)} / $${ns.format.number(maxMoney, 2)} (thresh: $${ns.format.number(moneyThresh, 2)})`
  );
  ns.tprint(
    `Cycle times: weaken ${ns.format.time(weakenTime)} | grow ${ns.format.time(growTime)} | hack ${ns.format.time(hackTime)} | chance ${(hackChance * 100).toFixed(1)}%`
  );

  if (curSec > secThresh) {
    const secNeeded = curSec - secThresh;
    const weakenPerCycle = Math.max(weakenThreads * 0.05, 0.05);
    const cycles = Math.ceil(secNeeded / weakenPerCycle);
    ns.tprint(`Weaken ETA: ~${cycles} cycle(s) (~${ns.format.time(cycles * weakenTime)})`);
  }

  if (curMoney < moneyThresh) {
    const multNeeded = moneyThresh / curMoney;
    const threadsForOneCycle = Math.ceil(ns.growthAnalyze(target, multNeeded));
    const cycles = growThreads > 0 ? Math.ceil(threadsForOneCycle / growThreads) : "∞";
    const etaMs = typeof cycles === "number" ? cycles * growTime : 0;
    ns.tprint(
      `Grow needed: ${multNeeded.toFixed(2)}x (${threadsForOneCycle} thread-cycles) -> ~${cycles} cycle(s) (~${ns.format.time(etaMs)})`
    );
  }
}
