/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Auto-scales to all free RAM on the current host and loops weaken() for Hacking XP.
// Usage: run core/xp.js [target]

/** @param {NS} ns */
export async function main(ns) {
  const target = ns.args[0] && !String(ns.args[0]).startsWith("--") ? String(ns.args[0]) : "joesguns";

  if (!ns.args.includes("--worker")) {
    const host = ns.getHostname();
    const scriptRam = ns.getScriptRam("core/xp.js");
    const reserve = host === "home" ? 6 : 0;
    const freeRam = ns.getServerMaxRam(host) - ns.getServerUsedRam(host) + scriptRam - reserve;
    const threads = Math.floor(freeRam / scriptRam);
    if (threads > 1) {
      ns.spawn("core/xp.js", { threads, spawnDelay: 0 }, target, "--worker");
      return;
    }
  }

  while (true) {
    await ns.weaken(target);
  }
}
