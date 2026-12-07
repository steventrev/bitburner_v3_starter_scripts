/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Prints a connect chain to a server (case-insensitive), or with no arguments
// prints copy/paste backdoor commands for all ready faction servers.
// Usage: run path.js [server]

const FACTION_BACKDOORS = ["CSEC", "avmnite-02h", "I.I.I.I", "run4theh111z", "w0r1d_d43m0n"];

/** @param {NS} ns */
export async function main(ns) {
  const parent = { home: null };
  const lowerMap = { home: "home" };
  const queue = ["home"];

  while (queue.length > 0) {
    const cur = queue.shift();
    for (const next of ns.scan(cur)) {
      if (!(next in parent)) {
        parent[next] = cur;
        lowerMap[next.toLowerCase()] = next;
        queue.push(next);
      }
    }
  }

  const arg = ns.args[0] ? String(ns.args[0]) : null;
  if (arg) {
    const target = lowerMap[arg.toLowerCase()];
    if (!target) {
      ns.tprint(`ERROR: Server "${arg}" not found.`);
      return;
    }
    ns.tprint(buildConnectChain(parent, target));
    return;
  }

  const myHack = ns.getHackingLevel();
  const ready = FACTION_BACKDOORS.filter((host) => {
    if (!(host in parent)) return false;
    const s = ns.getServer(host);
    return !s.backdoorInstalled && s.hasAdminRights && s.requiredHackingSkill <= myHack;
  });

  if (ready.length === 0) {
    ns.tprint("No faction servers are ready to backdoor. (Usage: run path.js [server])");
    return;
  }

  for (const host of ready) {
    ns.tprint(`${buildConnectChain(parent, host)}; backdoor; home`);
  }
}

function buildConnectChain(parent, target) {
  const path = [];
  for (let cur = target; cur !== null; cur = parent[cur]) {
    path.push(cur);
  }
  path.reverse();
  return path
    .filter((s) => s !== "home")
    .map((s) => `connect ${s}`)
    .join("; ");
}
