/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

/** @param {NS} ns */
export async function main(ns) {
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
  ].filter(f => ns.fileExists(f, "home"));

  const cloud = ns.cloud.getServerNames().map(name => ({
    name,
    ram: ns.getServerMaxRam(name),
  }));

  const [curIncome, totalIncome] = ns.getTotalScriptIncome();
  const expGain = ns.getTotalScriptExpGain();

  ns.tprint(`=== PLAYER (${new Date().toLocaleString()}) ===`);
  ns.tprint(`Hacking: ${player.skills.hacking} | Money: $${ns.format.number(player.money, 2)}`);
  ns.tprint(
    `Stats: Str ${player.skills.strength} | Def ${player.skills.defense} | Dex ${player.skills.dexterity} | Agi ${player.skills.agility} | Cha ${player.skills.charisma}`
  );
  ns.tprint(
    `Script Income: $${ns.format.number(curIncome, 2)}/sec (Total: $${ns.format.number(totalIncome, 2)}) | XP: ${ns.format.number(expGain, 2)}/sec`
  );
  ns.tprint(`Home RAM: ${ns.format.ram(homeUsed)} / ${ns.format.ram(homeMax)}`);
  ns.tprint(`EXEs: ${exes.join(", ") || "none"}`);
  ns.tprint(`Factions: ${player.factions.join(", ") || "none"}`);
  ns.tprint(
    `Cloud servers (${cloud.length}): ${
      cloud.map(c => `${c.name}(${ns.format.ram(c.ram, 0)})`).join(", ") || "none"
    }`
  );

  // BFS to discover all servers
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

  ns.tprint("=== SERVERS ===");
  let totalThreads = 0;
  let totalRam = 0;
  for (const host of visited) {
    if (host === "home") continue;
    const s = ns.getServer(host);
    const procs = ns.ps(host).map(p => {
      totalThreads += p.threads;
      return `${p.filename}(${p.threads}t ${p.args.join(",")})`;
    });
    const hasRoot = ns.hasRootAccess(host);
    if (hasRoot) totalRam += s.maxRam;
    ns.tprint(
      `${host} | root:${hasRoot ? "Y" : "N"} | reqHack:${s.requiredHackingSkill} | ports:${s.numOpenPortsRequired} | RAM:${ns.format.ram(s.maxRam, 0)} | money:$${ns.format.number(s.moneyAvailable, 2)}/$${ns.format.number(s.moneyMax, 2)} | sec:${s.hackDifficulty.toFixed(1)}/${s.minDifficulty.toFixed(1)}${procs.length ? ` | running: ${procs.join("; ")}` : ""}`
    );
  }
  ns.tprint(`=== SUMMARY: ${totalThreads} active threads | ${ns.format.ram(totalRam, 0)} rooted network RAM ===`);
}
