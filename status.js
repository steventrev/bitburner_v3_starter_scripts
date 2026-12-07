/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Prints a compact snapshot of player state, active workloads, top targets, and
// actionable faction backdoors. Pass --all to include every server.
// Usage: run status.js [--all]

const FACTION_BACKDOORS = ["CSEC", "avmnite-02h", "I.I.I.I", "run4theh111z", "w0r1d_d43m0n"];

/** @param {NS} ns */
export async function main(ns) {
  const showAll = ns.args.includes("--all");
  const player = ns.getPlayer();
  const homeMax = ns.getServerMaxRam("home");
  const homeUsed = ns.getServerUsedRam("home");

  const exes = [
    "BruteSSH.exe",
    "FTPCrack.exe",
    "relaySMTP.exe",
    "HTTPWorm.exe",
    "SQLInject.exe",
    "AutoLink.exe",
    "DeepscanV1.exe",
    "DeepscanV2.exe",
    "ServerProfiler.exe",
    "Formulas.exe",
    "DarkscapeNavigator.exe",
  ].filter((f) => ns.fileExists(f, "home"));

  const [curIncome, totalIncome] = ns.getTotalScriptIncome();
  const expGain = ns.getTotalScriptExpGain();
  const sharePower = ns.getSharePower();

  // Discover all servers via BFS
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

  const cloudNames = new Set(ns.cloud.getServerNames());
  let cloudRam = 0;
  let publicTotal = 0;
  let publicRooted = 0;
  let totalRootedRam = homeMax;
  let totalThreads = 0;

  // Aggregate running scripts by "filename (target)"
  const workloads = new Map();
  const activeTargets = new Set();
  const serverList = [];

  for (const host of visited) {
    const s = ns.getServer(host);
    const hasRoot = ns.hasRootAccess(host);
    const isCloud = cloudNames.has(host);

    if (host !== "home") {
      if (isCloud) {
        cloudRam += s.maxRam;
      } else {
        publicTotal++;
        if (hasRoot) publicRooted++;
      }
      if (hasRoot) totalRootedRam += s.maxRam;
    }

    for (const p of ns.ps(host)) {
      totalThreads += p.threads;
      const targetArg = p.args[0] && !String(p.args[0]).startsWith("--") ? String(p.args[0]) : "";
      const key = targetArg ? `${p.filename} (${targetArg})` : p.filename;
      if (targetArg && ns.serverExists(targetArg)) activeTargets.add(targetArg);

      const entry = workloads.get(key) || { threads: 0, hosts: new Set() };
      entry.threads += p.threads;
      entry.hosts.add(host);
      workloads.set(key, entry);
    }

    if (host !== "home") {
      serverList.push({ host, s, hasRoot, isCloud });
    }
  }

  // --- PLAYER ---
  ns.tprint(`=== PLAYER (${new Date().toLocaleString()}) ===`);
  ns.tprint(
    `Hacking: ${player.skills.hacking} | Money: $${ns.format.number(player.money, 2)} | Income: $${ns.format.number(curIncome, 2)}/s (Total: $${ns.format.number(totalIncome, 2)}) | XP: ${ns.format.number(expGain, 2)}/s`
  );
  ns.tprint(
    `Stats: Str ${player.skills.strength} | Def ${player.skills.defense} | Dex ${player.skills.dexterity} | Agi ${player.skills.agility} | Cha ${player.skills.charisma} | Share: ${sharePower.toFixed(2)}x`
  );
  ns.tprint(`Home RAM: ${ns.format.ram(homeUsed)} / ${ns.format.ram(homeMax)} | EXEs (${exes.length}): ${exes.join(", ") || "none"}`);
  ns.tprint(`Factions: ${player.factions.join(", ") || "none"}`);
  ns.tprint(
    `Network: ${cloudNames.size} cloud (${ns.format.ram(cloudRam, 0)}) | ${publicRooted}/${publicTotal} public rooted | ${ns.format.ram(totalRootedRam, 0)} total RAM | ${ns.format.number(totalThreads, 0)} threads`
  );

  // --- WORKLOADS ---
  ns.tprint("=== ACTIVE WORKLOADS ===");
  const sortedWorkloads = [...workloads.entries()].sort((a, b) => b[1].threads - a[1].threads);
  if (sortedWorkloads.length === 0) {
    ns.tprint("none");
  } else {
    for (const [key, info] of sortedWorkloads) {
      ns.tprint(`${key}: ${ns.format.number(info.threads, 0)}t on ${info.hosts.size} host(s)`);
    }
  }

  // --- FACTION BACKDOORS ---
  const pendingBackdoors = FACTION_BACKDOORS.filter((h) => {
    if (!ns.serverExists(h)) return false;
    const s = ns.getServer(h);
    return !s.backdoorInstalled && ns.hasRootAccess(h) && s.requiredHackingSkill <= player.skills.hacking;
  });
  if (pendingBackdoors.length > 0) {
    ns.tprint(`=== READY TO BACKDOOR ===`);
    ns.tprint(pendingBackdoors.join(", "));
  }

  // --- TARGETS ---
  const myHack = player.skills.hacking;
  const topTargets = serverList
    .filter(({ host, s, hasRoot, isCloud }) => !isCloud && hasRoot && s.moneyMax > 0 && (activeTargets.has(host) || s.requiredHackingSkill <= myHack / 2))
    .sort((a, b) => {
      const aActive = activeTargets.has(a.host) ? 1 : 0;
      const bActive = activeTargets.has(b.host) ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      return b.s.moneyMax / b.s.minDifficulty - a.s.moneyMax / a.s.minDifficulty;
    })
    .slice(0, 8);

  ns.tprint("=== TOP / ACTIVE TARGETS ===");
  for (const { host, s } of topTargets) {
    const tag = activeTargets.has(host) ? "*" : " ";
    ns.tprint(
      `${tag} ${host} | reqHack:${s.requiredHackingSkill} | money:$${ns.format.number(s.moneyAvailable, 2)}/$${ns.format.number(s.moneyMax, 2)} | sec:${s.hackDifficulty.toFixed(1)}/${s.minDifficulty.toFixed(1)}`
    );
  }

  // --- OPTIONAL FULL LIST ---
  if (showAll) {
    ns.tprint("=== ALL SERVERS ===");
    for (const { host, s, hasRoot } of serverList) {
      const procs = ns.ps(host).map((p) => `${p.filename}(${p.threads}t ${p.args.join(",")})`);
      ns.tprint(
        `${host} | root:${hasRoot ? "Y" : "N"} | reqHack:${s.requiredHackingSkill} | ports:${s.numOpenPortsRequired} | RAM:${ns.format.ram(s.maxRam, 0)} | money:$${ns.format.number(s.moneyAvailable, 2)}/$${ns.format.number(s.moneyMax, 2)} | sec:${s.hackDifficulty.toFixed(1)}/${s.minDifficulty.toFixed(1)}${procs.length ? ` | running: ${procs.join("; ")}` : ""}`
      );
    }
  }
}
