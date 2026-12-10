/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

/** @param {NS} ns */
export async function main(ns) {
  if (!ns.args.includes("--worker")) {
    const host = ns.getHostname();
    const scriptRam = ns.getScriptRam("core/share.js");
    const reserve = host === "home" ? 6 : 0;
    const freeRam = ns.getServerMaxRam(host) - ns.getServerUsedRam(host) + scriptRam - reserve;
    const threads = Math.floor(freeRam / scriptRam);
    if (threads > 1) {
      ns.spawn("core/share.js", { threads, spawnDelay: 0 }, "--worker");
      return;
    }
  }

  while (true) {
    await ns.share();
  }
}
