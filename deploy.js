/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

/** @param {NS} ns */
export async function main(ns) {
    const scriptName = "EHT.js";
    let target = ns.args[0] && !String(ns.args[0]).startsWith("--") ? ns.args[0] : null;
    const includeHome = ns.args.includes("--home");
    const scriptRam = ns.getScriptRam(scriptName);
    const homeReserveGb = 4;

    const openers = [
        ["BruteSSH.exe", ns.brutessh],
        ["FTPCrack.exe", ns.ftpcrack],
        ["relaySMTP.exe", ns.relaysmtp],
        ["HTTPWorm.exe", ns.httpworm],
        ["SQLInject.exe", ns.sqlinject],
    ];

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

    for (const host of visited) {
        if (host !== "home" && !ns.hasRootAccess(host)) {
            let portsOpened = 0;
            for (const [exe, fn] of openers) {
                if (ns.fileExists(exe, "home")) {
                    fn(host);
                    portsOpened++;
                }
            }
            if (portsOpened >= ns.getServerNumPortsRequired(host)) {
                ns.nuke(host);
            }
        }
    }

    if (!target) {
        const halfHack = Math.max(1, Math.floor(ns.getHackingLevel() / 2));
        let bestScore = -1;
        for (const host of visited) {
            if (host === "home" || !ns.hasRootAccess(host)) continue;
            if (ns.getServerRequiredHackingLevel(host) > halfHack) continue;
            const maxMoney = ns.getServerMaxMoney(host);
            if (maxMoney <= 0) continue;
            const score = maxMoney / ns.getServerMinSecurityLevel(host);
            if (score > bestScore) {
                bestScore = score;
                target = host;
            }
        }
        target = target || "n00dles";
        ns.tprint(`Auto-selected target: ${target}`);
    }

    for (const host of visited) {
        if (!ns.hasRootAccess(host)) continue;

        if (host === "home") {
            // Stop existing EHT.js on home without killing deploy.js itself
            for (const proc of ns.ps("home")) {
                if (proc.filename === scriptName) {
                    ns.kill(proc.pid);
                }
            }
            if (!includeHome) continue;
            const availableRam = ns.getServerMaxRam("home") - ns.getServerUsedRam("home") - homeReserveGb;
            const threads = Math.floor(availableRam / scriptRam);
            if (threads > 0) {
                ns.exec(scriptName, "home", threads, target);
                ns.tprint(`SUCCESS: home running ${threads} threads on ${target}.`);
            }
        } else {
            ns.killall(host);
            const maxRam = ns.getServerMaxRam(host);
            const threads = Math.floor(maxRam / scriptRam);
            if (threads > 0) {
                ns.scp(scriptName, host, "home");
                ns.exec(scriptName, host, threads, target);
                ns.tprint(`SUCCESS: ${host} running ${threads} threads on ${target}.`);
            }
        }
    }
}
