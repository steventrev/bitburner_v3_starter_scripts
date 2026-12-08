/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

/** @param {NS} ns */
export async function main(ns) {
  const [target, delay = 0, stock = false] = ns.args;
  if (delay > 0) await ns.sleep(delay);
  await ns.grow(target, { stock: Boolean(stock) });
}
