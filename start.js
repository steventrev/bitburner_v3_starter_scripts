/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// One-command bootstrapper for fresh starts, post-prestige runs, and re-runs
// after buying new port openers or upgrading home RAM.
// Usage: run start.js [target] [--targets=5] [--darknet] [--share] [--reset]

const BATCH_MIN_HOME_RAM = 64;
const DEFAULT_BATCH_TARGETS = 5;

/** @param {NS} ns */
export async function main(ns) {
   const flags = ns.args.filter((a) => String(a).startsWith("--")).map(String);
   const positional = ns.args.filter((a) => !String(a).startsWith("--"));
   const explicitTarget = positional[0] || null;

   const doReset = flags.includes("--reset");
   const startDarknet = flags.includes("--darknet");
   const startShare = flags.includes("--share");

   const targetsFlag = flags.find((f) => f.startsWith("--targets="));
   const maxTargets = targetsFlag ? Math.max(1, Number(targetsFlag.split("=")[1]) || DEFAULT_BATCH_TARGETS) : DEFAULT_BATCH_TARGETS;

   // 1. Discover and root all reachable servers
   const allServers = scanAll(ns);
   const newlyRooted = rootServers(ns, allServers);
   const rootedCount = allServers.filter((h) => h !== "home" && ns.hasRootAccess(h)).length;
   ns.tprint(`Rooted ${newlyRooted} new server(s) (${rootedCount} total rooted).`);

   // 2. Optional clean reset of hacking/batch scripts
   if (doReset) {
      stopHackingScripts(ns, allServers);
      ns.tprint("Stopped existing hacking/batch scripts across the network.");
   }

   // 3. Choose EHT (early game) vs multi-target HWGW batching (64GB+ home RAM)
   const homeRam = ns.getServerMaxRam("home");

   if (homeRam < BATCH_MIN_HOME_RAM) {
      ns.tprint(`Home RAM is ${homeRam}GB (< ${BATCH_MIN_HOME_RAM}GB) -> running deploy.js (EHT mode).`);
      if (ns.fileExists("deploy.js", "home")) {
         const args = explicitTarget ? [explicitTarget] : [];
         ns.run("deploy.js", 1, ...args);
      } else {
         ns.tprint("ERROR: deploy.js not found on home.");
      }
   } else {
      ns.tprint(`Home RAM is ${ns.format.ram(homeRam)} -> starting batch mode.`);

      // Clear any leftover EHT.js across the network
      for (const host of allServers) {
         if (ns.hasRootAccess(host) && ns.scriptRunning("EHT.js", host)) {
            ns.scriptKill("EHT.js", host);
         }
      }

      // Start cloud server auto-buyer/upgrader
      if (ns.fileExists("buyservers.js", "home") && !ns.scriptRunning("buyservers.js", "home")) {
         ns.run("buyservers.js");
         ns.tprint("Started buyservers.js");
      }

      // Start HWGW batcher(s)
      if (ns.fileExists("batch/batch.js", "home")) {
         const targets = explicitTarget ? [explicitTarget] : selectTopTargets(ns, allServers, maxTargets);
         const started = [];
         for (const t of targets) {
            if (!ns.isRunning("batch/batch.js", "home", t)) {
               const pid = ns.run("batch/batch.js", 1, t);
               if (pid !== 0) started.push(t);
            }
         }
         if (started.length > 0) {
            ns.tprint(`Started batch/batch.js on: ${started.join(", ")}`);
         } else {
            ns.tprint(`batch/batch.js already running on top target(s): ${targets.join(", ")} (pass --reset to restart).`);
         }
      } else {
         ns.tprint("ERROR: batch/batch.js not found on home.");
      }
   }

   // 4. Optional Darknet scripts
   if (startDarknet) {
      if (ns.fileExists("darknet/DarkServer.js", "home") && !ns.scriptRunning("darknet/DarkServer.js", "home")) {
         ns.run("darknet/DarkServer.js");
         ns.tprint("Started darknet/DarkServer.js");
      }
      if (ns.fileExists("darknet/Darkweb.js", "home") && !ns.scriptRunning("darknet/Darkweb.js", "home")) {
         ns.run("darknet/Darkweb.js");
         ns.tprint("Started darknet/Darkweb.js");
      }
   }

   // 5. Optional faction rep booster (home + second half of purchased servers)
   if (startShare && ns.fileExists("share.js", "home")) {
      const pservs = ns.cloud.getServerNames();
      const shareStartIdx = Math.ceil(pservs.length / 2);
      const sharePservs = pservs.slice(shareStartIdx);

      let sharedCount = 0;
      for (const host of sharePservs) {
         if (!ns.scriptRunning("share.js", host)) {
            ns.scp("share.js", host, "home");
            if (ns.exec("share.js", host) !== 0) sharedCount++;
         }
      }

      if (!ns.scriptRunning("share.js", "home")) {
         ns.run("share.js");
      }
      ns.tprint(`Started share.js on home + ${sharedCount} purchased server(s) (keeping top ${shareStartIdx} pservs free for batching).`);
   }
}

function scanAll(ns) {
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
   return [...visited];
}

function rootServers(ns, servers) {
   const openers = [
      ["BruteSSH.exe", (h) => ns.brutessh(h)],
      ["FTPCrack.exe", (h) => ns.ftpcrack(h)],
      ["relaySMTP.exe", (h) => ns.relaysmtp(h)],
      ["HTTPWorm.exe", (h) => ns.httpworm(h)],
      ["SQLInject.exe", (h) => ns.sqlinject(h)],
   ].filter(([exe]) => ns.fileExists(exe, "home"));

   let newlyRooted = 0;
   for (const host of servers) {
      if (host === "home" || ns.hasRootAccess(host)) continue;
      if (ns.getServerNumPortsRequired(host) > openers.length) continue;

      for (const [, open] of openers) {
         open(host);
      }
      ns.nuke(host);
      newlyRooted++;
   }
   return newlyRooted;
}

function selectTopTargets(ns, servers, count) {
   const myHack = ns.getHackingLevel();
   const scored = [];

   for (const host of servers) {
      if (host === "home" || host.startsWith("pserv-") || !ns.hasRootAccess(host)) continue;
      if (ns.getServerRequiredHackingLevel(host) > myHack / 2) continue;
      const maxMoney = ns.getServerMaxMoney(host);
      if (maxMoney <= 0) continue;
      const score = maxMoney / ns.getServerMinSecurityLevel(host);
      scored.push({ host, score });
   }

   scored.sort((a, b) => b.score - a.score);
   return scored.slice(0, count).map((s) => s.host);
}

function stopHackingScripts(ns, servers) {
   const toKill = ["EHT.js", "batch/batch.js", "batch/h.js", "batch/w.js", "batch/g.js"];
   for (const host of servers) {
      if (!ns.hasRootAccess(host)) continue;
      for (const script of toKill) {
         if (ns.scriptRunning(script, host)) {
            ns.scriptKill(script, host);
         }
      }
   }
}
