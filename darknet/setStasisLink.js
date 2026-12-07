/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

/** @param {NS} ns */
export async function main(ns) {
   let status = true;
   if (ns.args[0] === "1" || ns.args[0] === true || ns.args[0] === undefined) {
      status = true;
   } else if (ns.args[0] === "0" || ns.args[0] === false || ns.args[0] === "off") {
      status = false;
   }

   const result = await ns.dnet.setStasisLink(status);
   if (result.success) {
      ns.print("Successfully executed setStasisLink");
   }
}
