/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Automatically purchases and upgrades personal servers (pserv-0 .. pserv-max).
// By default, preps each server for batch/batch.js (copies batch workers and keeps RAM free).
// Pass --eht to deploy core/EHT.js instead: run core/buyservers.js --eht [target] [maxRamExponent]
// Usage: run core/buyservers.js [maxRamExponent]

const BATCH_WORKERS = ["batch/h.js", "batch/w.js", "batch/g.js"];
const PORT_OPENERS = ["BruteSSH.exe", "FTPCrack.exe", "relaySMTP.exe", "HTTPWorm.exe", "SQLInject.exe"];

/** @param {NS} ns */
export async function main(ns) {
  ns.disableLog("ALL");

  const useEht = ns.args.includes("--eht");
  const positional = ns.args.filter((a) => !String(a).startsWith("--"));
  const target = useEht ? (positional[0] || "omega-net") : null;
  const expArg = useEht ? positional[1] : positional[0];

  const maxServers = ns.cloud.getServerLimit();
  const maxGameRam = ns.cloud.getRamLimit();
  const maxRam = expArg ? Math.min(2 ** Number(expArg), maxGameRam) : maxGameRam;

  // Prep any existing purchased servers right away
  for (const host of ns.cloud.getServerNames()) {
    prepServer(ns, host, useEht, target);
  }

  while (true) {
    // Wait until all 5 port openers are owned so cash isn't drained before unlocking the network
    const ownedOpeners = PORT_OPENERS.filter((exe) => ns.fileExists(exe, "home")).length;
    if (ownedOpeners < PORT_OPENERS.length) {
      ns.print(`Waiting for all 5 port openers (${ownedOpeners}/5 owned — run 'buy -a' in terminal)...`);
      await ns.sleep(10000);
      continue;
    }

    let allMaxed = true;
    const servers = ns.cloud.getServerNames();

    // 1. Buy missing servers starting at 8GB
    if (servers.length < maxServers) {
      allMaxed = false;
      const ram = 8;
      const cost = ns.cloud.getServerCost(ram);
      if (ns.getServerMoneyAvailable("home") >= cost) {
        const name = ns.cloud.purchaseServer(`pserv-${servers.length}`, ram);
        if (name) {
          ns.print(`Purchased ${name} (${ram}GB)`);
          prepServer(ns, name, useEht, target);
        }
      }
    } else {
      // 2. Upgrade existing servers by doubling RAM
      for (const host of servers) {
        const curRam = ns.getServerMaxRam(host);
        if (curRam >= maxRam) continue;
        allMaxed = false;

        const nextRam = Math.min(curRam * 2, maxRam);
        const cost = ns.cloud.getServerUpgradeCost(host, nextRam);
        if (ns.getServerMoneyAvailable("home") >= cost) {
          if (ns.cloud.upgradeServer(host, nextRam)) {
            ns.print(`Upgraded ${host} -> ${ns.format.ram(nextRam)}`);
            prepServer(ns, host, useEht, target);
          }
        }
      }
    }

    if (allMaxed) {
      ns.tprint(`All ${maxServers} purchased servers are at ${ns.format.ram(maxRam)}.`);
      return;
    }

    await ns.sleep(5000);
  }
}

function prepServer(ns, host, useEht, target) {
  if (useEht) {
    if (!ns.fileExists("core/EHT.js")) return;
    ns.scp("core/EHT.js", host);
    ns.killall(host);
    const threads = Math.floor(ns.getServerMaxRam(host) / ns.getScriptRam("core/EHT.js"));
    if (threads > 0) {
      ns.exec("core/EHT.js", host, threads, target);
    }
    return;
  }

  // Batch mode: remove core/EHT.js if running and copy batch workers so batch/batch.js on home can use all RAM
  if (ns.scriptRunning("core/EHT.js", host)) {
    ns.scriptKill("core/EHT.js", host);
  }
  ns.scp(BATCH_WORKERS, host, "home");
}
