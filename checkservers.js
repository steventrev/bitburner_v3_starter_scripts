/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

/** @param {NS} ns */
// Prints a table to the terminal, listing the costs of purchasing servers with different amounts of RAM.
export async function main(ns) {
    // Fill array with all size choices for server RAM: 2^1 to 2^x, where x = Math.log2(ns.cloud.getRamLimit())
    const ramSizes = Array.from(Array(Math.log2(ns.cloud.getRamLimit())), (_, i) => Math.pow(2, i + 1));
    const money = ns.getServerMoneyAvailable("home");
    const homeRam = ns.getServerMaxRam("home");
    const serverLimit = ns.cloud.getServerLimit();

    // Print table header rows.
    ns.tprintf("\n");
    ns.tprintf("RAM size\tServer cost\tCan afford\tTotal cost\t%% of 'home' RAM");
    ns.tprintf("───────────────────────────────────────────────────────────────────────────────");

    // Perform calculations for each RAM size.
    for (let i = 0; i < ramSizes.length; i++) {
        let ramSize = ns.format.ram(ramSizes[i], 0);
        let rawServerCost = ns.cloud.getServerCost(ramSizes[i]);
        let canAfford = Math.floor(money / rawServerCost);
        let rawTotalCost = Math.min(canAfford, serverLimit) * rawServerCost;

        let serverCost = "$" + ns.format.number(rawServerCost, 2);
        let totalCost = rawTotalCost === 0 ? "-" : "$" + ns.format.number(rawTotalCost, 2);
        let percentRam = ns.format.percent(ramSizes[i] / homeRam, 1);

        if (canAfford > serverLimit) {
            canAfford = serverLimit + "+";
        } else if (canAfford === 0) {
            canAfford = "-";
        }

        // The '%' at the end is required to prevent tprintf() from interpreting the RAM percentage as a placeholder value.
        ns.tprintf(ramSize + "\t\t" + serverCost + "\t\t" + canAfford + "\t\t" + totalCost + "\t\t" + percentRam + "%");
    }

    // Print table footer row.
    ns.tprintf("───────────────────────────────────────────────────────────────────────────────");
}