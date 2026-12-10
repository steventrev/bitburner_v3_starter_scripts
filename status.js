/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Prints a compact JSON snapshot of player state, services, workloads, alerts, and top targets.
// Pass --all for per-target batch breakdown and every server; pass --text for human-readable output.
// Usage: run status.js [--all] [--text]

const VERSION = "1.0.0";
const FACTION_BACKDOORS = ["CSEC", "avmnite-02h", "I.I.I.I", "run4theh111z", "w0r1d_d43m0n"];
const PORT_OPENERS = ["BruteSSH.exe", "FTPCrack.exe", "relaySMTP.exe", "HTTPWorm.exe", "SQLInject.exe"];
const ALL_EXES = [
  ...PORT_OPENERS,
  "AutoLink.exe",
  "DeepscanV1.exe",
  "DeepscanV2.exe",
  "ServerProfiler.exe",
  "Formulas.exe",
  "DarkscapeNavigator.exe",
];
const BATCH_SCRIPTS = new Set(["batch/h.js", "batch/g.js", "batch/w.js", "batch/batch.js"]);
const HACK_SCRIPTS = new Set(["core/EHT.js", ...BATCH_SCRIPTS]);

/** @param {NS} ns */
export async function main(ns) {
  const showAll = ns.args.includes("--all");
  const asText = ns.args.includes("--text");
  const selfScript = ns.getScriptName();

  const player = ns.getPlayer();
  const resetInfo = ns.getResetInfo();
  const runMs = resetInfo.lastAugReset > 0 ? Math.max(0, Date.now() - resetInfo.lastAugReset) : 0;
  const bnMs = resetInfo.lastNodeReset > 0 ? Math.max(0, Date.now() - resetInfo.lastNodeReset) : 0;
  const augEntries =
    resetInfo.ownedAugs instanceof Map
      ? [...resetInfo.ownedAugs.entries()]
      : Object.entries(resetInfo.ownedAugs || {});
  const installedAugs = augEntries.length;
  const installedAugList = augEntries
    .map(([name, lvl]) => (lvl > 1 ? `${name} (x${lvl})` : name))
    .sort((a, b) => a.localeCompare(b));
  const sfEntries =
    resetInfo.ownedSF instanceof Map
      ? [...resetInfo.ownedSF.entries()]
      : Object.entries(resetInfo.ownedSF || {});
  const ownedSF = sfEntries
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .map(([bn, lvl]) => `${bn}.${lvl}`);

  const m = player.mults || {};
  const mults = {
    hack: round2(m.hacking),
    exp: round2(m.hacking_exp),
    money: round2(m.hacking_money),
    speed: round2(m.hacking_speed),
    rep: round2(m.faction_rep),
  };
  const hasJobs = Object.keys(player.jobs || {}).length > 0;
  const hasTor = ns.hasTorRouter();
  const stockTier = ns.stock.has4SDataTixApi()
    ? "4S-TIX"
    : ns.stock.hasTixApiAccess()
      ? "TIX"
      : ns.stock.hasWseAccount()
        ? "WSE"
        : "none";

  const ownedExes = ALL_EXES.filter((f) => ns.fileExists(f, "home"));
  const ownedOpeners = PORT_OPENERS.filter((f) => ownedExes.includes(f));
  const missingOpeners = PORT_OPENERS.filter((f) => !ownedExes.includes(f));
  const hasFormulas = ownedExes.includes("Formulas.exe");
  const hasDarknet = ownedExes.includes("DarkscapeNavigator.exe");

  const [curIncome, avgIncome] = ns.getTotalScriptIncome();
  const expGain = ns.getTotalScriptExpGain();
  const sharePower = ns.getSharePower();

  let karma = null;
  try {
    karma = ns.heart.break();
  } catch {}

  let gangSummary = null;
  try {
    if (ns.gang.inGang()) {
      const g = ns.gang.getGangInformation();
      const mNames = ns.gang.getMemberNames();
      const allGangs = ns.gang.getAllGangInformation();
      let minWin = 1;
      for (const [name, data] of Object.entries(allGangs)) {
        if (name === g.faction || data.territory <= 0) continue;
        const win = g.power + data.power > 0 ? g.power / (g.power + data.power) : 0.5;
        if (win < minWin) minWin = win;
      }

      const taskCounts = {};
      let sumStat = 0;
      let sumMult = 0;
      let maxStat = 0;
      const memberDetails = [];
      for (const name of mNames) {
        const m = ns.gang.getMemberInformation(name);
        taskCounts[m.task] = (taskCounts[m.task] || 0) + 1;
        const stat = g.isHacking ? m.hack : (m.str + m.def + m.dex + m.agi) / 4;
        const mult = g.isHacking ? m.hack_asc_mult : (m.str_asc_mult + m.def_asc_mult + m.dex_asc_mult + m.agi_asc_mult) / 4;
        const peak = g.isHacking ? m.hack : Math.max(m.str, m.def, m.dex, m.agi);
        sumStat += stat;
        sumMult += mult;
        if (peak > maxStat) maxStat = peak;
        memberDetails.push({
          name,
          task: m.task,
          stat: Math.round(stat),
          mult: round2(mult),
          gear: m.upgrades.length + m.augmentations.length,
        });
      }

      const count = mNames.length;
      gangSummary = {
        faction: g.faction,
        type: g.isHacking ? "Hacking" : "Combat",
        members: `${count}/12`,
        inc: `$${ns.format.number(g.moneyGainRate * 5, 1)}/s`,
        respect: `${ns.format.number(g.respect, 1)} (+${ns.format.number(g.respectGainRate * 5, 1)}/s)`,
        wanted: `${ns.format.number(g.wantedLevel, 1)} (${((1 - g.wantedPenalty) * 100).toFixed(1)}% pen)`,
        territory: `${(g.territory * 100).toFixed(1)}%`,
        power: ns.format.number(g.power, 1),
        warfare: g.territoryWarfareEngaged,
        minWin: `${(minWin * 100).toFixed(1)}%`,
        avgStat: count > 0 ? Math.round(sumStat / count) : 0,
        maxStat: Math.round(maxStat),
        avgMult: count > 0 ? `${(sumMult / count).toFixed(1)}x` : "1.0x",
        tasks: taskCounts,
        memberDetails,
      };
    }
  } catch {}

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
  const cloudLimit = ns.cloud.getServerLimit();
  const serverMap = new Map();
  const serverList = [];

  let cloudRam = 0;
  let publicTotal = 0;
  let publicRooted = 0;
  let totalRootedRam = 0;
  let totalUsedRam = 0;
  let totalThreads = 0;

  // Workload & service aggregation
  const otherWorkloads = new Map();
  const batchByTarget = new Map();
  const batchTotal = { threads: 0, h: 0, g: 0, w: 0, ctrl: 0, hosts: new Set() };
  const activeTargets = new Set();
  const services = { buyservers: false, gang: false, shareThreads: 0, xpThreads: 0, darknet: false };

  for (const host of visited) {
    const s = ns.getServer(host);
    const hasRoot = s.hasAdminRights;
    const isCloud = cloudNames.has(host);
    serverMap.set(host, s);

    if (host === "home") {
      totalRootedRam += s.maxRam;
      totalUsedRam += s.ramUsed;
    } else {
      if (isCloud) {
        cloudRam += s.maxRam;
      } else {
        publicTotal++;
        if (hasRoot) publicRooted++;
      }
      if (hasRoot) {
        totalRootedRam += s.maxRam;
        totalUsedRam += s.ramUsed;
      }
      serverList.push({ host, s, hasRoot, isCloud });
    }

    for (const p of ns.ps(host)) {
      if (p.filename === selfScript && host === "home") continue;
      totalThreads += p.threads;

      if (p.filename === "core/buyservers.js") services.buyservers = true;
      else if (p.filename === "bn2/gang.js") services.gang = true;
      else if (p.filename === "core/share.js") services.shareThreads += p.threads;
      else if (p.filename === "core/xp.js") services.xpThreads += p.threads;
      else if (p.filename === "darknet/DarkServer.js" || p.filename === "darknet/Darkweb.js") services.darknet = true;

      const targetArg = p.args[0] && !String(p.args[0]).startsWith("--") ? String(p.args[0]) : "";
      if (HACK_SCRIPTS.has(p.filename) && targetArg && visited.has(targetArg) && targetArg !== "home") {
        activeTargets.add(targetArg);
      }

      if (BATCH_SCRIPTS.has(p.filename)) {
        const tKey = targetArg || "unknown";
        const b = batchByTarget.get(tKey) || { threads: 0, h: 0, g: 0, w: 0, ctrl: 0, hosts: new Set() };
        b.threads += p.threads;
        b.hosts.add(host);
        batchTotal.threads += p.threads;
        batchTotal.hosts.add(host);

        if (p.filename === "batch/h.js") {
          b.h += p.threads;
          batchTotal.h += p.threads;
        } else if (p.filename === "batch/g.js") {
          b.g += p.threads;
          batchTotal.g += p.threads;
        } else if (p.filename === "batch/w.js") {
          b.w += p.threads;
          batchTotal.w += p.threads;
        } else {
          b.ctrl += p.threads;
          batchTotal.ctrl += p.threads;
        }
        batchByTarget.set(tKey, b);
      } else {
        const key = targetArg ? `${p.filename} (${targetArg})` : p.filename;
        const entry = otherWorkloads.get(key) || { threads: 0, hosts: new Set() };
        entry.threads += p.threads;
        entry.hosts.add(host);
        otherWorkloads.set(key, entry);
      }
    }
  }

  const home = serverMap.get("home");
  const homePct = home.maxRam > 0 ? Math.round((home.ramUsed / home.maxRam) * 100) : 0;
  const netPct = totalRootedRam > 0 ? Math.round((totalUsedRam / totalRootedRam) * 100) : 0;
  const myHack = player.skills.hacking;

  // --- ALERTS ---
  const readyToRoot = serverList
    .filter(({ s, hasRoot, isCloud }) => !isCloud && !hasRoot && s.numOpenPortsRequired <= ownedOpeners.length)
    .map(({ host }) => host);

  const pendingBackdoors = FACTION_BACKDOORS.filter((h) => {
    const s = serverMap.get(h);
    return s && !s.backdoorInstalled && s.hasAdminRights && s.requiredHackingSkill <= myHack;
  });

  const preppingTargets = [];
  const desyncedTargets = [];
  for (const [host, b] of batchByTarget.entries()) {
    const s = serverMap.get(host);
    if (!s) continue;
    const delta = s.hackDifficulty - s.minDifficulty;
    const needsPrep = delta > 0.05 || s.moneyAvailable < s.moneyMax * 0.99;
    if (b.h === 0 && needsPrep) {
      preppingTargets.push({ host, delta, eta: fmtDuration(ns.getWeakenTime(host)) });
    } else if (b.h > 0 && delta > 5) {
      desyncedTargets.push({ host, delta });
    }
  }
  preppingTargets.sort((a, b) => b.delta - a.delta);
  desyncedTargets.sort((a, b) => b.delta - a.delta);

  // --- TARGETS ---
  const scoreTarget = (s) => s.moneyMax / s.minDifficulty;
  const eligibleServers = serverList.filter(
    ({ host, s, hasRoot, isCloud }) =>
      !isCloud && hasRoot && s.moneyMax > 0 && (activeTargets.has(host) || s.requiredHackingSkill <= myHack / 2)
  );

  const activeList = eligibleServers
    .filter(({ host }) => activeTargets.has(host))
    .sort((a, b) => scoreTarget(b.s) - scoreTarget(a.s));

  const idleList = eligibleServers
    .filter(({ host }) => !activeTargets.has(host))
    .sort((a, b) => scoreTarget(b.s) - scoreTarget(a.s));

  const topTargets = [...activeList, ...idleList].slice(0, 8);
  const bestIdle = activeList.length >= 8 ? idleList.slice(0, 3) : [];
  const shouldRebalance =
    bestIdle.length > 0 &&
    activeList.length > 0 &&
    scoreTarget(bestIdle[0].s) > scoreTarget(activeList[activeList.length - 1].s);

  const sortedBatchTargets = [...batchByTarget.entries()].sort((a, b) => b[1].threads - a[1].threads);
  const sortedOtherWorkloads = [...otherWorkloads.entries()].sort((a, b) => b[1].threads - a[1].threads);

  // --- JSON OUTPUT (DEFAULT) ---
  if (!asText) {
    const homeRamStr = `${ns.format.ram(home.ramUsed, home.ramUsed < 10 ? 1 : 0)}/${ns.format.ram(home.maxRam, 0)} (${homePct}%, ${home.cpuCores}c)`;
    const alerts = {};
    if (readyToRoot.length > 0) alerts.readyToRoot = readyToRoot;
    if (pendingBackdoors.length > 0) alerts.pendingBackdoors = pendingBackdoors;
    if (preppingTargets.length > 0) {
      alerts.prepping = preppingTargets.map((d) => `${d.host} (+${fmtSec(d.delta)}, ~${d.eta})`);
    }
    if (desyncedTargets.length > 0) {
      alerts.desynced = desyncedTargets.map((d) => `${d.host} (+${fmtSec(d.delta)})`);
    }
    if (shouldRebalance) {
      alerts.rebalance = bestIdle.map(
        ({ host, s }) => `${host} ($${ns.format.number(s.moneyMax, 1)}, hack:${s.requiredHackingSkill})`
      );
    }

    const otherMap = {};
    for (const [name, info] of sortedOtherWorkloads) {
      otherMap[name] = `${fmtThreads(ns, info.threads)} (${info.hosts.size}h)`;
    }

    const payload = {
      run: {
        ver: VERSION,
        ts: new Date().toISOString().slice(0, 19) + "Z",
        bn: resetInfo.currentNode,
        dur: fmtDuration(runMs),
        bnDur: fmtDuration(bnMs),
        augs: installedAugs,
        ...(ownedSF.length > 0 ? { sf: ownedSF } : {}),
      },
      player: {
        hack: myHack,
        money: `$${ns.format.number(player.money, 1)}`,
        inc: `$${ns.format.number(curIncome, 1)}/s`,
        avgInc: `$${ns.format.number(avgIncome, 1)}/s`,
        xp: `${ns.format.number(expGain, 1)}/s`,
        share: Number(sharePower.toFixed(2)),
        city: player.city,
        tor: hasTor,
        ...(stockTier !== "none" ? { stock: stockTier } : {}),
        mults,
        skills: {
          str: player.skills.strength,
          def: player.skills.defense,
          dex: player.skills.dexterity,
          agi: player.skills.agility,
          cha: player.skills.charisma,
          ...(player.skills.intelligence > 0 ? { int: player.skills.intelligence } : {}),
        },
        ...(karma !== null ? { karma: Math.round(karma) } : {}),
        ...(hasJobs ? { jobs: player.jobs } : {}),
        factions: player.factions,
      },
      ...(gangSummary
        ? {
            gang: {
              faction: gangSummary.faction,
              type: gangSummary.type,
              members: gangSummary.members,
              inc: gangSummary.inc,
              respect: gangSummary.respect,
              wanted: gangSummary.wanted,
              territory: gangSummary.territory,
              power: gangSummary.power,
              warfare: gangSummary.warfare,
              minWin: gangSummary.minWin,
              avgStat: gangSummary.avgStat,
              maxStat: gangSummary.maxStat,
              avgMult: gangSummary.avgMult,
              tasks: gangSummary.tasks,
              ...(showAll ? { memberList: gangSummary.memberDetails } : {}),
            },
          }
        : {}),
      ...(installedAugList.length > 0 ? { augs: installedAugList } : {}),
      exes:
        ownedExes.length === ALL_EXES.length
          ? `${ownedExes.length}/${ALL_EXES.length}`
          : {
              owned: `${ownedExes.length}/${ALL_EXES.length}`,
              openers: `${ownedOpeners.length}/5`,
              ...(missingOpeners.length ? { need: missingOpeners.map(stripExe) } : {}),
              formulas: hasFormulas,
              darknet: hasDarknet,
            },
      network: {
        home: homeRamStr,
        cloud: `${cloudNames.size}/${cloudLimit} (${ns.format.ram(cloudRam, 0)})`,
        rooted: `${publicRooted}/${publicTotal}`,
        ram: `${ns.format.ram(totalUsedRam, 0)}/${ns.format.ram(totalRootedRam, 0)} (${netPct}%)`,
        threads: fmtThreads(ns, totalThreads),
      },
      workloads: {
        ...(batchTotal.threads > 0
          ? {
              batch: {
                targets: batchByTarget.size,
                threads: fmtThreads(ns, batchTotal.threads),
                g: fmtThreads(ns, batchTotal.g),
                h: fmtThreads(ns, batchTotal.h),
                w: fmtThreads(ns, batchTotal.w),
                hosts: batchTotal.hosts.size,
              },
            }
          : {}),
        ...(sortedOtherWorkloads.length > 0 ? { other: otherMap } : {}),
        buyservers: services.buyservers,
        ...(gangSummary || services.gang ? { gang: services.gang } : {}),
      },
      ...(Object.keys(alerts).length > 0 ? { alerts } : {}),
      targets: topTargets.map(({ host, s }) => {
        const b = batchByTarget.get(host);
        const needsPrep = s.hackDifficulty > s.minDifficulty + 0.05 || s.moneyAvailable < s.moneyMax * 0.99;
        const isPrepping = Boolean(b && b.h === 0 && needsPrep);
        return {
          host,
          active: activeTargets.has(host),
          ...(isPrepping ? { state: "prep", eta: fmtDuration(ns.getWeakenTime(host)) } : b ? { state: "batch" } : {}),
          hack: s.requiredHackingSkill,
          money: `$${ns.format.number(s.moneyAvailable, 1)}/$${ns.format.number(s.moneyMax, 1)} (${s.moneyMax > 0 ? Math.round((s.moneyAvailable / s.moneyMax) * 100) : 0}%)`,
          sec: `${fmtSec(s.hackDifficulty)}/${fmtSec(s.minDifficulty)}`,
        };
      }),
    };

    if (showAll) {
      payload.batchByTarget = sortedBatchTargets.map(([target, b]) => ({
        target,
        threads: fmtThreads(ns, b.threads),
        g: fmtThreads(ns, b.g),
        h: fmtThreads(ns, b.h),
        w: fmtThreads(ns, b.w),
        hosts: b.hosts.size,
      }));
      payload.allServers = serverList.map(({ host, s, hasRoot }) => ({
        host,
        root: hasRoot,
        hack: s.requiredHackingSkill,
        ports: s.numOpenPortsRequired,
        ram: ns.format.ram(s.maxRam, 0),
        money: `$${ns.format.number(s.moneyAvailable, 1)}/$${ns.format.number(s.moneyMax, 1)}`,
        sec: `${fmtSec(s.hackDifficulty)}/${fmtSec(s.minDifficulty)}`,
      }));
    }

    ns.tprint(`\n${formatCompactJson(payload)}`);
    return;
  }

  // --- PLAYER & NETWORK ---
  const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const sfStr = ownedSF.length > 0 ? ` | SF: ${ownedSF.join(", ")}` : "";
  ns.tprint(
    `=== PLAYER (v${VERSION} | ${timestamp} | BN${resetInfo.currentNode} | ${fmtDuration(runMs)} / BN ${fmtDuration(bnMs)} | ${installedAugs} augs${sfStr}) ===`
  );
  ns.tprint(
    `Hacking: ${myHack} | Money: $${ns.format.number(player.money, 1)} | Income: $${ns.format.number(curIncome, 1)}/s (Avg: $${ns.format.number(avgIncome, 1)}/s) | XP: ${ns.format.number(expGain, 1)}/s`
  );
  const shareStr = sharePower === 1 ? "1x" : `${sharePower.toFixed(2)}x`;
  const intStr = player.skills.intelligence > 0 ? ` | Int ${player.skills.intelligence}` : "";
  const karmaStr = karma !== null ? ` | Karma ${Math.round(karma)}` : "";
  ns.tprint(
    `Stats: Str ${player.skills.strength} | Def ${player.skills.defense} | Dex ${player.skills.dexterity} | Agi ${player.skills.agility} | Cha ${player.skills.charisma}${intStr}${karmaStr} | Share: ${shareStr}`
  );
  ns.tprint(
    `Mults: hack ${mults.hack}x | exp ${mults.exp}x | money ${mults.money}x | speed ${mults.speed}x | rep ${mults.rep}x | City: ${player.city} | TOR: ${hasTor ? "Y" : "N"}${stockTier !== "none" ? ` | Stock: ${stockTier}` : ""}`
  );
  if (hasJobs) {
    const jobStr = Object.entries(player.jobs)
      .map(([co, role]) => `${co} (${role})`)
      .join(", ");
    ns.tprint(`Jobs: ${jobStr}`);
  }
  const homeRamStr = `${ns.format.ram(home.ramUsed, home.ramUsed < 10 ? 1 : 0)} / ${ns.format.ram(home.maxRam, 0)} (${homePct}%, ${home.cpuCores}c)`;
  const exeStr =
    ownedExes.length === ALL_EXES.length
      ? `${ownedExes.length}/${ALL_EXES.length} (all)`
      : `${ownedExes.length}/${ALL_EXES.length} | Openers: ${ownedOpeners.length}/5${missingOpeners.length ? ` (need: ${missingOpeners.map(stripExe).join(", ")})` : ""} | Formulas:${hasFormulas ? "Y" : "N"} | Darknet:${hasDarknet ? "Y" : "N"}`;
  ns.tprint(`Home: ${homeRamStr} | EXEs: ${exeStr}`);
  ns.tprint(`Factions: ${player.factions.join(", ") || "none"}`);
  if (installedAugList.length > 0) {
    ns.tprint(`Augs (${installedAugs}): ${installedAugList.join(", ")}`);
  }
  ns.tprint(
    `Network: ${cloudNames.size}/${cloudLimit} cloud (${ns.format.ram(cloudRam, 0)}) | ${publicRooted}/${publicTotal} public rooted | RAM: ${ns.format.ram(totalUsedRam, 0)} / ${ns.format.ram(totalRootedRam, 0)} (${netPct}%) | ${fmtThreads(ns, totalThreads)} threads`
  );
  ns.tprint(
    `Services: buyservers(${services.buyservers ? "on" : "off"})${gangSummary || services.gang ? ` | gang(${services.gang ? "on" : "off"})` : ""} | share(${services.shareThreads ? fmtThreads(ns, services.shareThreads) : "off"}) | xp(${services.xpThreads ? fmtThreads(ns, services.xpThreads) : "off"}) | darknet(${services.darknet ? "on" : "off"})`
  );

  if (gangSummary) {
    const taskStr = Object.entries(gangSummary.tasks)
      .map(([t, n]) => `${t}×${n}`)
      .join(", ");
    ns.tprint(
      `Gang (${gangSummary.faction} ${gangSummary.type}): ${gangSummary.members} | ${gangSummary.inc} | Respect ${gangSummary.respect} | Wanted ${gangSummary.wanted}`
    );
    ns.tprint(
      `  Territory: ${gangSummary.territory} (power ${gangSummary.power}, warfare ${gangSummary.warfare ? "ON" : "OFF"}, min win ${gangSummary.minWin}) | Avg stat ${gangSummary.avgStat} (max ${gangSummary.maxStat}), mult ${gangSummary.avgMult} | Tasks: ${taskStr}`
    );
  }

  // --- WORKLOADS ---
  ns.tprint("=== ACTIVE WORKLOADS ===");
  if (batchTotal.threads === 0 && sortedOtherWorkloads.length === 0) {
    ns.tprint("none");
  } else {
    if (batchTotal.threads > 0) {
      ns.tprint(
        `batch/* (${batchByTarget.size} targets): ${fmtThreads(ns, batchTotal.threads)} [g:${fmtThreads(ns, batchTotal.g)} h:${fmtThreads(ns, batchTotal.h)} w:${fmtThreads(ns, batchTotal.w)}] on ${batchTotal.hosts.size} hosts`
      );
      if (showAll) {
        for (const [target, b] of sortedBatchTargets) {
          ns.tprint(
            `  batch (${target}): ${fmtThreads(ns, b.threads)} [g:${fmtThreads(ns, b.g)} h:${fmtThreads(ns, b.h)} w:${fmtThreads(ns, b.w)}] on ${b.hosts.size} hosts`
          );
        }
      }
    }
    for (const [key, info] of sortedOtherWorkloads) {
      ns.tprint(`${key}: ${fmtThreads(ns, info.threads)} on ${info.hosts.size} host${info.hosts.size === 1 ? "" : "s"}`);
    }
  }

  // --- ALERTS ---
  if (readyToRoot.length > 0 || pendingBackdoors.length > 0 || preppingTargets.length > 0 || desyncedTargets.length > 0) {
    ns.tprint("=== ALERTS ===");
    if (readyToRoot.length > 0) {
      const sample = readyToRoot.slice(0, 5).join(", ") + (readyToRoot.length > 5 ? ", ..." : "");
      ns.tprint(`Ready to root (${readyToRoot.length}): ${sample} -> run start.js`);
    }
    if (pendingBackdoors.length > 0) {
      ns.tprint(`Ready to backdoor: ${pendingBackdoors.join(", ")}`);
    }
    if (preppingTargets.length > 0) {
      const sample =
        preppingTargets
          .slice(0, 5)
          .map((d) => `${d.host} (+${Math.round(d.delta)}, ~${d.eta})`)
          .join(", ") + (preppingTargets.length > 5 ? ", ..." : "");
      ns.tprint(`Prepping (${preppingTargets.length}): ${sample}`);
    }
    if (desyncedTargets.length > 0) {
      const sample =
        desyncedTargets
          .slice(0, 5)
          .map((d) => `${d.host} (+${Math.round(d.delta)})`)
          .join(", ") + (desyncedTargets.length > 5 ? ", ..." : "");
      ns.tprint(`Desynced (${desyncedTargets.length}, sec > min+5): ${sample}`);
    }
  }

  // --- TARGETS ---
  const targetHeader =
    activeList.length > topTargets.length
      ? `=== TOP / ACTIVE TARGETS (${topTargets.length} of ${activeList.length} active) ===`
      : "=== TOP / ACTIVE TARGETS ===";
  ns.tprint(targetHeader);
  for (const { host, s } of topTargets) {
    const tag = activeTargets.has(host) ? "*" : " ";
    const b = batchByTarget.get(host);
    const needsPrep = s.hackDifficulty > s.minDifficulty + 0.05 || s.moneyAvailable < s.moneyMax * 0.99;
    const stateStr = b && b.h === 0 && needsPrep ? ` [prep ~${fmtDuration(ns.getWeakenTime(host))}]` : "";
    const moneyPct = s.moneyMax > 0 ? Math.round((s.moneyAvailable / s.moneyMax) * 100) : 0;
    const secDelta = s.hackDifficulty - s.minDifficulty;
    const deltaStr = secDelta >= 0.5 ? ` (+${fmtSec(secDelta)})` : "";
    ns.tprint(
      `${tag} ${host} | hack:${s.requiredHackingSkill} | $${ns.format.number(s.moneyAvailable, 1)}/$${ns.format.number(s.moneyMax, 1)} (${moneyPct}%) | sec:${fmtSec(s.hackDifficulty)}/${fmtSec(s.minDifficulty)}${deltaStr}${stateStr}`
    );
  }
  if (bestIdle.length > 0) {
    const idleStr = bestIdle.map(({ host, s }) => `${host} ($${ns.format.number(s.moneyMax, 1)}, hack:${s.requiredHackingSkill})`).join(", ");
    ns.tprint(`Best idle: ${idleStr}${shouldRebalance ? " -> run start.js --reset" : ""}`);
  }

  // --- OPTIONAL FULL LIST ---
  if (showAll) {
    ns.tprint("=== ALL SERVERS ===");
    for (const { host, s, hasRoot } of serverList) {
      const procs = ns.ps(host).map((p) => `${p.filename}(${fmtThreads(ns, p.threads)}${p.args.length ? ` ${p.args.join(",")}` : ""})`);
      ns.tprint(
        `${host} | root:${hasRoot ? "Y" : "N"} | hack:${s.requiredHackingSkill} | ports:${s.numOpenPortsRequired} | RAM:${ns.format.ram(s.maxRam, 0)} | $${ns.format.number(s.moneyAvailable, 1)}/$${ns.format.number(s.moneyMax, 1)} | sec:${fmtSec(s.hackDifficulty)}/${fmtSec(s.minDifficulty)}${procs.length ? ` | running: ${procs.join("; ")}` : ""}`
      );
    }
  }
}

function stripExe(name) {
  return name.replace(/\.exe$/i, "");
}

function fmtThreads(ns, n) {
  if (n < 1000) return String(Math.round(n));
  const decimals = n >= 100e3 && n < 1e6 ? 0 : 1;
  return ns.format.number(n, decimals);
}

function round2(v) {
  return Number((v ?? 1).toFixed(2));
}

function fmtSec(v) {
  const rounded = Math.round(v * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatCompactJson(obj) {
  const entries = Object.entries(obj);
  const lines = ["{"];
  entries.forEach(([key, val], idx) => {
    const comma = idx < entries.length - 1 ? "," : "";
    if (Array.isArray(val) && val.length > 0 && typeof val[0] === "object") {
      lines.push(`  ${JSON.stringify(key)}: [`);
      val.forEach((item, i) => {
        lines.push(`    ${JSON.stringify(item)}${i < val.length - 1 ? "," : ""}`);
      });
      lines.push(`  ]${comma}`);
    } else {
      lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(val)}${comma}`);
    }
  });
  lines.push("}");
  return lines.join("\n");
}

function fmtDuration(ms) {
  const totalMin = Math.floor(ms / 60000);
  if (totalMin < 1) return `${Math.floor(ms / 1000)}s`;
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}
