/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

/** @param {NS} ns */
export async function main(ns) {
  const target = ns.args[0];
  if (!target) {
    ns.tprint("Usage: run path.js <server>");
    return;
  }

  const parent = { home: null };
  const queue = ["home"];

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur === target) break;
    for (const next of ns.scan(cur)) {
      if (!(next in parent)) {
        parent[next] = cur;
        queue.push(next);
      }
    }
  }

  if (!(target in parent)) {
    ns.tprint(`ERROR: Server "${target}" not found.`);
    return;
  }

  const path = [];
  for (let cur = target; cur !== null; cur = parent[cur]) {
    path.push(cur);
  }
  path.reverse();

  ns.tprint(path.map(s => (s === "home" ? "home" : `connect ${s}`)).join("; "));
}
