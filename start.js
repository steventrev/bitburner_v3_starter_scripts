/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// One-command bootstrapper for fresh starts, post-prestige runs, and re-runs.
// Auto-scales from EHT (< 64GB home RAM) to full batch + buyservers + share + XP + Darknet (64GB+).
// Pass --gang to launch gang.js first and budget remaining home RAM cleanly around it.
// Usage: run start.js [target] [--targets=N] [--reset] [--gang] [--no-share] [--no-xp] [--no-darknet] [--verbose-darknet]

const VERSION = "1.0.0";
const BATCH_MIN_HOME_RAM = 64;
const HOME_XP_RESERVE_GB = 64;
const HOME_SHARE_RESERVE_GB = 16;

/** @param {NS} ns */
export async function main(ns) {
  ns.tprint(`bitburner_v3_starter_scripts v${VERSION}`);
  const flags = ns.args.filter((a) => String(a).startsWith("--")).map(String);
  const positional = ns.args.filter((a) => !String(a).startsWith("--"));
  const explicitTarget = positional[0] || null;

  const doReset = flags.includes("--reset");
  const wantGang = flags.includes("--gang");
  const skipShare = flags.includes("--no-share");
  const skipXp = flags.includes("--no-xp");
  const skipDarknet = flags.includes("--no-darknet");
  const quietDarknet = !flags.includes("--verbose-darknet");

  // 1. Discover and root all reachable servers
  const allServers = scanAll(ns);
  const newlyRooted = rootServers(ns, allServers);
  const rootedCount = allServers.filter((h) => h !== "home" && ns.hasRootAccess(h)).length;
  ns.tprint(`Rooted ${newlyRooted} new server(s) (${rootedCount} total rooted).`);

  // 2. Optional clean reset of hacking, batch, share, XP, and Darknet scripts
  if (doReset) {
    stopManagedScripts(ns, allServers);
    ns.tprint("Stopped existing hacking, batch, share, XP, and Darknet scripts across the network.");
  }

  // 3. Choose EHT (early game) vs full auto-suite (64GB+ home RAM)
  const homeRam = ns.getServerMaxRam("home");
  const pservs = ns.cloud.getServerNames();

  if (homeRam < BATCH_MIN_HOME_RAM) {
    ns.tprint(`Home RAM is ${ns.format.ram(homeRam, 0)} (< ${BATCH_MIN_HOME_RAM}GB) -> running deploy.js (EHT mode).`);
    if (ns.fileExists("deploy.js", "home")) {
      const args = explicitTarget ? [explicitTarget] : [];
      ns.run("deploy.js", 1, ...args);
    } else {
      ns.tprint("ERROR: deploy.js not found on home.");
    }
    return;
  }

  const totalPservRam = pservs.reduce((sum, h) => sum + ns.getServerMaxRam(h), 0);
  const targetsFlag = flags.find((f) => f.startsWith("--targets="));
  const defaultTargets = selectTargetCount(pservs.length, totalPservRam);
  const maxTargets = targetsFlag ? Math.max(1, Number(targetsFlag.split("=")[1]) || defaultTargets) : defaultTargets;

  ns.tprint(
    `Home RAM is ${ns.format.ram(homeRam, 0)} | Cloud: ${pservs.length} (${ns.format.ram(totalPservRam, 0)}) -> starting full auto-suite (up to ${maxTargets} targets).`,
  );

  // Clear any leftover EHT.js across the network
  for (const host of allServers) {
    if (ns.hasRootAccess(host) && ns.scriptRunning("EHT.js", host)) {
      ns.scriptKill("EHT.js", host);
    }
  }

  // Start gang.js FIRST if --gang was passed (claims its ~40GB before batchers/share/XP)
  let gangRunning = ns.scriptRunning("gang.js", "home");
  if (wantGang && !gangRunning) {
    if (ns.fileExists("gang.js", "home")) {
      const gangRam = ns.getScriptRam("gang.js", "home");
      const freeHome = homeRam - ns.getServerUsedRam("home");
      if (freeHome >= gangRam && ns.run("gang.js") !== 0) {
        gangRunning = true;
        ns.tprint(`Started gang.js (${ns.format.ram(gangRam, 1)})`);
      } else {
        ns.tprint(
          `WARNING: Not enough free home RAM for gang.js (need ${ns.format.ram(gangRam, 1)}, free ${ns.format.ram(freeHome, 1)} — try 'run start.js --reset --gang').`,
        );
      }
    } else {
      ns.tprint("ERROR: gang.js not found on home.");
    }
  }

  // Start cloud server auto-buyer/upgrader
  if (ns.fileExists("buyservers.js", "home") && !ns.scriptRunning("buyservers.js", "home")) {
    const buyRam = ns.getScriptRam("buyservers.js", "home");
    if (homeRam - ns.getServerUsedRam("home") >= buyRam && ns.run("buyservers.js") !== 0) {
      ns.tprint("Started buyservers.js");
    }
  }

  // Allocate dedicated share and XP cloud servers BEFORE batching so batchers cannot race for their RAM.
  // < 1PB cloud RAM:   50% batch / 25% share / 25% XP.
  // 1PB-4PB cloud RAM: 35% batch / 20% share / 45% XP (share has diminishing returns; XP scales linearly).
  // >= 4PB cloud RAM:  2 batch / 20% share / rest XP (2 PB-class hosts easily cover 30+ batch targets).
  let batchPservRam = 0;
  if (pservs.length >= 4) {
    let shareStart, xpStart;
    if (totalPservRam >= 4194304) {
      shareStart = 2;
      xpStart = Math.min(pservs.length, shareStart + Math.ceil(pservs.length * 0.2));
    } else if (totalPservRam >= 1048576) {
      shareStart = Math.ceil(pservs.length * 0.35);
      xpStart = Math.ceil(pservs.length * 0.55);
    } else {
      shareStart = Math.ceil(pservs.length * 0.5);
      xpStart = Math.ceil(pservs.length * 0.75);
    }
    const batchPservs = pservs.slice(0, shareStart);
    const sharePservs = pservs.slice(shareStart, xpStart);
    const xpPservs = pservs.slice(xpStart);
    batchPservRam = batchPservs.reduce((sum, h) => sum + ns.getServerMaxRam(h), 0);

    if (!skipShare && ns.fileExists("share.js", "home")) {
      const shareRam = ns.getScriptRam("share.js", "home");
      let sharedCount = 0;
      for (const host of sharePservs) {
        if (!ns.scriptRunning("share.js", host)) {
          ns.scp("share.js", host, "home");
          const free = ns.getServerMaxRam(host) - ns.getServerUsedRam(host);
          const threads = Math.floor(free / shareRam);
          if (threads >= 1 && ns.exec("share.js", host, threads, "--worker") !== 0) sharedCount++;
        }
      }
      if (sharedCount > 0) {
        ns.tprint(`Started share.js on ${sharedCount} purchased server(s) (${sharePservs[0]}..${sharePservs[sharePservs.length - 1]}).`);
      }
    }

    if (!skipXp && ns.fileExists("xp.js", "home")) {
      const xpRam = ns.getScriptRam("xp.js", "home");
      const xpTarget = ns.hasRootAccess("joesguns") ? "joesguns" : "n00dles";
      let xpCount = 0;
      for (const host of xpPservs) {
        if (!ns.scriptRunning("xp.js", host)) {
          ns.scp("xp.js", host, "home");
          const free = ns.getServerMaxRam(host) - ns.getServerUsedRam(host);
          const threads = Math.floor(free / xpRam);
          if (threads >= 1 && ns.exec("xp.js", host, threads, xpTarget, "--worker") !== 0) xpCount++;
        }
      }
      if (xpCount > 0) {
        ns.tprint(`Started xp.js (${xpTarget}) on ${xpCount} purchased server(s) (${xpPservs[0]}..${xpPservs[xpPservs.length - 1]}).`);
      }
    }
  }

  // Start HWGW batcher(s), capped to what actually fits in free home RAM
  if (ns.fileExists("batch/batch.js", "home")) {
    const cloudNames = new Set(pservs);
    const batchRam = ns.getScriptRam("batch/batch.js", "home");
    const targets = explicitTarget ? [explicitTarget] : selectTopTargets(ns, allServers, maxTargets, cloudNames);
    const started = [];
    let skippedForRam = 0;
    for (const t of targets) {
      if (!ns.isRunning("batch/batch.js", "home", t)) {
        const freeHome = homeRam - ns.getServerUsedRam("home");
        if (freeHome < batchRam) {
          skippedForRam++;
          continue;
        }
        const pid = ns.run("batch/batch.js", 1, t);
        if (pid !== 0) started.push(t);
      }
    }
    if (started.length > 0) {
      ns.tprint(
        `Started batch/batch.js on: ${started.join(", ")}${skippedForRam > 0 ? ` (${skippedForRam} skipped — home RAM tight${gangRunning ? " with gang.js" : ""})` : ""}`,
      );
    } else if (skippedForRam > 0) {
      ns.tprint(`Skipped batch/batch.js (insufficient free home RAM${gangRunning ? " while gang.js is running" : ""}).`);
    } else {
      ns.tprint(`batch/batch.js already running on top target(s) (pass --reset to rebalance).`);
    }
  } else {
    ns.tprint("ERROR: batch/batch.js not found on home.");
  }

  // 4. Auto-start Darknet only if DarkscapeNavigator.exe (dnet API) is owned and RAM permits
  if (!skipDarknet) {
    if (!ns.fileExists("DarkscapeNavigator.exe", "home")) {
      ns.tprint("DarkscapeNavigator.exe not owned: skipping Darknet scripts (buy via TOR, then re-run start.js).");
    } else {
      const darknetArgs = quietDarknet ? ["--quiet"] : [];
      if (ns.fileExists("darknet/DarkServer.js", "home") && !ns.scriptRunning("darknet/DarkServer.js", "home")) {
        const ram = ns.getScriptRam("darknet/DarkServer.js", "home");
        if (homeRam - ns.getServerUsedRam("home") >= ram && ns.run("darknet/DarkServer.js", 1, ...darknetArgs) !== 0) {
          ns.tprint(`Started darknet/DarkServer.js${quietDarknet ? " (--quiet)" : ""}`);
        }
      }
      if (ns.fileExists("darknet/Darkweb.js", "home") && !ns.scriptRunning("darknet/Darkweb.js", "home")) {
        const ram = ns.getScriptRam("darknet/Darkweb.js", "home");
        if (homeRam - ns.getServerUsedRam("home") >= ram && ns.run("darknet/Darkweb.js", 1, ...darknetArgs) !== 0) {
          ns.tprint(`Started darknet/Darkweb.js${quietDarknet ? " (--quiet)" : ""}`);
        }
      }
    }
  }

  // 5. Fill remaining home RAM:
  //    - < 4 cloud servers: run share.js on home for early faction rep (skipped on 64GB home when gang.js is active
  //      so utility scripts & batchers have breathing room; otherwise reserves HOME_SHARE_RESERVE_GB).
  //    - >= 4 cloud servers with cloud batch RAM >= home RAM: run xp.js on home (uses home's CPU cores)
  //      while reserving 64GB headroom for controllers, gang.js, and utility scripts.
  if (pservs.length < 4) {
    if (!skipShare && !(gangRunning && homeRam <= BATCH_MIN_HOME_RAM) && ns.fileExists("share.js", "home") && !ns.scriptRunning("share.js", "home")) {
      const shareRam = ns.getScriptRam("share.js", "home");
      const reserve = homeRam >= 128 ? HOME_SHARE_RESERVE_GB : 8;
      const free = homeRam - ns.getServerUsedRam("home") - reserve;
      const threads = Math.floor(free / shareRam);
      if (threads >= 1 && ns.run("share.js", threads, "--worker") !== 0) {
        ns.tprint(`Started share.js on home (${threads} threads, reserving ${reserve}GB).`);
      }
    }
  } else if (!skipXp && batchPservRam >= homeRam && ns.fileExists("xp.js", "home") && !ns.scriptRunning("xp.js", "home")) {
    const xpRam = ns.getScriptRam("xp.js", "home");
    const free = ns.getServerMaxRam("home") - ns.getServerUsedRam("home") - HOME_XP_RESERVE_GB;
    const threads = Math.floor(free / xpRam);
    const xpTarget = ns.hasRootAccess("joesguns") ? "joesguns" : "n00dles";
    if (threads >= 1 && ns.run("xp.js", threads, xpTarget, "--worker") !== 0) {
      ns.tprint(`Started xp.js (${xpTarget}) on home (${ns.format.number(threads, 0)} threads).`);
    }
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

function selectTargetCount(pservCount, totalPservRamGb) {
  if (pservCount < 4) return 5;
  if (totalPservRamGb >= 8388608) return 30; // >= 8PB
  if (totalPservRamGb >= 1048576) return 25; // >= 1PB
  if (totalPservRamGb >= 65536) return 20;   // >= 64TB
  if (totalPservRamGb >= 1024) return 15;    // >= 1TB
  return 10;
}

function selectTopTargets(ns, servers, count, cloudNames) {
  const myHack = ns.getHackingLevel();
  const scored = [];

  for (const host of servers) {
    if (host === "home" || cloudNames.has(host) || !ns.hasRootAccess(host)) continue;
    if (ns.getServerRequiredHackingLevel(host) > myHack / 2) continue;
    const maxMoney = ns.getServerMaxMoney(host);
    if (maxMoney <= 0) continue;
    const score = maxMoney / ns.getServerMinSecurityLevel(host);
    scored.push({ host, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((s) => s.host);
}

function stopManagedScripts(ns, servers) {
  const toKill = [
    "EHT.js",
    "batch/batch.js",
    "batch/h.js",
    "batch/w.js",
    "batch/g.js",
    "share.js",
    "xp.js",
    "darknet/DarkServer.js",
    "darknet/Darkweb.js",
  ];
  for (const host of servers) {
    if (!ns.hasRootAccess(host)) continue;
    for (const script of toKill) {
      if (ns.scriptRunning(script, host)) {
        ns.scriptKill(script, host);
      }
    }
  }

  // Also kill old Darkweb.js copies on any known Darknet servers recorded in DarkServer.txt
  if (ns.fileExists("DarkServer.txt", "home")) {
    try {
      const db = JSON.parse(ns.read("DarkServer.txt"));
      for (const host of Object.keys(db)) {
        try {
          if (ns.scriptRunning("darknet/Darkweb.js", host)) {
            ns.scriptKill("darknet/Darkweb.js", host);
          }
        } catch {
          // Server may have gone offline
        }
      }
    } catch {
      // Ignore malformed DarkServer.txt
    }
  }
}
