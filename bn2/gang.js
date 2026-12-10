/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Automated Gang manager — intended for BitNode 2 (or later runs with Source-File 2).
// Not usable on a first BitNode 1 run; requires the Gang API (BN2 or SF2).
// Supports both Combat (e.g. Slum Snakes) and Hacking (e.g. NiteSec) gangs:
// recruits up to 12 members, trains, auto-ascends on a dynamic multiplier curve,
// buys augmentations/equipment within safe budget caps, manages wanted penalty,
// and syncs territory warfare clashes with safe win-chance thresholds.
//
// Usage:
//   run bn2/gang.js                         -> full auto mode (combat or hacking auto-detected)
//   run bn2/gang.js --create                -> create a Slum Snakes gang if not in one yet
//   run bn2/gang.js --create="NiteSec"      -> create a specific faction's gang
//   run bn2/gang.js --focus=money           -> focus: auto | balanced | money | respect | territory | train
//   run bn2/gang.js --reserve=1e9           -> keep at least $1b cash before buying gear/augs
//   run bn2/gang.js --clash=0.65            -> min win chance to enable territory warfare (default 0.65)
//   run bn2/gang.js --no-ascend             -> disable auto-ascension
//   run bn2/gang.js --no-equip              -> disable auto-buying equipment & augmentations
//   run bn2/gang.js --no-warfare            -> disable territory warfare & clash syncing
//   run bn2/gang.js --tail                  -> open live dashboard log window

const MAX_MEMBERS = 12;
const DEFAULT_CLASH_CHANCE = 0.65;
const AUTO_RESPECT_TARGET = 5_000_000;
const CLASH_SYNC_STOP_CHANCE = 0.95;
const DEFAULT_CREATE_FACTION = "Slum Snakes";
const AUG_BUDGET_FRAC = 0.25;
const EQUIP_BUDGET_FRAC = 0.10;
const OFFSTAT_BUDGET_FRAC = 0.01;
const TERRITORY_TICK_MS = 20_000;
const CLASH_SYNC_LEAD_MS = 1_800;
const MAX_EVENTS = 6;

const SPECIAL_TASKS = new Set([
  "Unassigned",
  "Train Combat",
  "Train Hacking",
  "Train Charisma",
  "Territory Warfare",
  "Vigilante Justice",
  "Ethical Hacking",
]);

/** @param {NS} ns */
export async function main(ns) {
  ns.disableLog("ALL");

  const opts = parseArgs(ns.args);
  if (opts.openTail) ns.ui.openTail();

  // Wait for gang membership (or auto-create if --create was passed)
  while (!ns.gang.inGang()) {
    if (opts.createFaction) {
      if (ns.gang.createGang(opts.createFaction)) {
        ns.tprint(`Created gang with ${opts.createFaction}!`);
        break;
      }
      ns.clearLog();
      ns.print(`Waiting to create gang with "${opts.createFaction}"...`);
      ns.print(`Join ${opts.createFaction} first (or lower karma if outside BN2).`);
    } else {
      ns.clearLog();
      ns.print("Not in a gang yet.");
      ns.print(`Join a criminal faction (e.g. Slum Snakes) and create a gang,`);
      ns.print(`or re-run with: run bn2/gang.js --create`);
    }
    await ns.sleep(5000);
  }

  const initInfo = ns.gang.getGangInformation();
  const isHacking = initInfo.isHacking;
  const trainTask = isHacking ? "Train Hacking" : "Train Combat";
  const wantedTask = isHacking ? "Ethical Hacking" : "Vigilante Justice";

  // Cache static task & equipment metadata once
  const allTasks = ns.gang
    .getTaskNames()
    .filter((name) => !SPECIAL_TASKS.has(name))
    .map((name) => ns.gang.getTaskStats(name))
    .filter((t) => (isHacking ? t.isHacking : t.isCombat));

  const equipmentCatalog = buildEquipmentCatalog(ns, isHacking);

  const events = [];
  const logEvent = (msg) => {
    const ts = new Date().toTimeString().slice(0, 8);
    events.push(`[${ts}] ${msg}`);
    if (events.length > MAX_EVENTS) events.shift();
  };

  ns.tprint(
    `Started bn2/gang.js (${initInfo.faction} | ${isHacking ? "Hacking" : "Combat"} | focus=${opts.focus} | clash>=${Math.round(opts.clashChance * 100)}% | reserve=$${ns.format.number(opts.reserve, 1)}). Run 'tail bn2/gang.js' to monitor.`
  );
  logEvent(`Started (${initInfo.faction}, ${isHacking ? "Hacking" : "Combat"}, focus=${opts.focus})`);

  let reducingWanted = false;
  let prevRivals = null;
  let lastTerritoryTick = 0;
  let territoryTickKnown = false;

  while (true) {
    const gang = ns.gang.getGangInformation();
    const hasFormulas = ns.fileExists("Formulas.exe", "home");
    const bonusTime = ns.gang.getBonusTime();
    const now = Date.now();

    // 1. Recruit new members whenever possible
    while (ns.gang.canRecruitMember()) {
      const existing = new Set(ns.gang.getMemberNames());
      const newName = nextMemberName(existing);
      if (ns.gang.recruitMember(newName)) {
        ns.gang.setMemberTask(newName, trainTask);
        logEvent(`Recruited ${newName} (${existing.size + 1}/${MAX_MEMBERS})`);
      } else {
        break;
      }
    }

    const memberNames = ns.gang.getMemberNames();
    const allGangs = ns.gang.getAllGangInformation();

    // 2. Detect territory tick timing & compute clash win chances
    const rivalStats = analyzeRivals(ns, gang, allGangs, prevRivals);
    if (rivalStats.tickDetected) {
      lastTerritoryTick = now;
      territoryTickKnown = true;
    }
    prevRivals = rivalStats.snapshot;

    const ownsAllTerritory = gang.territory >= 0.9999 || rivalStats.activeRivals === 0;
    const elapsedSinceTick = territoryTickKnown ? now - lastTerritoryTick : 0;
    const inClashSyncWindow =
      !opts.noWarfare &&
      !ownsAllTerritory &&
      rivalStats.minWinChance < CLASH_SYNC_STOP_CHANCE &&
      opts.focus !== "train" &&
      memberNames.length >= MAX_MEMBERS &&
      bonusTime < 5000 &&
      territoryTickKnown &&
      elapsedSinceTick >= TERRITORY_TICK_MS - CLASH_SYNC_LEAD_MS &&
      elapsedSinceTick < TERRITORY_TICK_MS + 1500;

    // 3. Toggle Territory Warfare safely
    if (opts.noWarfare || ownsAllTerritory) {
      if (gang.territoryWarfareEngaged) {
        ns.gang.setTerritoryWarfare(false);
        logEvent(ownsAllTerritory ? "Territory 100% — warfare OFF" : "Warfare OFF");
      }
    } else {
      const readyToClash = memberNames.length >= MAX_MEMBERS || opts.focus === "territory";
      if (!gang.territoryWarfareEngaged && readyToClash && rivalStats.minWinChance >= opts.clashChance) {
        ns.gang.setTerritoryWarfare(true);
        logEvent(`Warfare ON (min win ${(rivalStats.minWinChance * 100).toFixed(1)}%)`);
      } else if (gang.territoryWarfareEngaged && rivalStats.minWinChance < opts.clashChance - 0.02) {
        ns.gang.setTerritoryWarfare(false);
        logEvent(`Warfare OFF (min win dropped to ${(rivalStats.minWinChance * 100).toFixed(1)}%)`);
      }
    }

    // 4. Auto-ascend eligible members (skip during clash-sync tick)
    const members = memberNames.map((name) => ({
      name,
      info: ns.gang.getMemberInformation(name),
      asc: ns.gang.getAscensionResult(name),
    }));

    if (!opts.noAscend && !inClashSyncWindow) {
      const nextRecruitRespect = memberNames.length < 3 ? 0 : Math.pow(5, memberNames.length - 2);
      for (const m of members) {
        if (!m.asc) continue;
        const curMult = getPrimaryAscMult(m.info, isHacking);
        const ascGain = getAscGain(m.asc, isHacking);
        const threshold = getAscendThreshold(curMult);

        if (ascGain < threshold) continue;

        // Avoid wiping out respect right before unlocking the next member
        if (
          memberNames.length < MAX_MEMBERS &&
          nextRecruitRespect > 0 &&
          gang.respect >= nextRecruitRespect * 0.5 &&
          m.info.earnedRespect > gang.respect * 0.4 &&
          ascGain < 2.0
        ) {
          continue;
        }

        if (ns.gang.ascendMember(m.name)) {
          logEvent(`Ascended ${m.name} (+${((ascGain - 1) * 100).toFixed(0)}%, mult ${(curMult * ascGain).toFixed(1)}x)`);
          m.info = ns.gang.getMemberInformation(m.name);
          m.asc = ns.gang.getAscensionResult(m.name);
        }
      }
    }

    // 5. Purchase Augmentations & Equipment within safe cash reserve / budget caps
    if (!opts.noEquip) {
      buyEquipment(ns, members, equipmentCatalog, opts.reserve, logEvent);
    }

    // 6. Wanted penalty hysteresis
    if (gang.wantedLevel > 2 && gang.wantedPenalty < 0.95) {
      reducingWanted = true;
    } else if (gang.wantedLevel <= 1.5 || gang.wantedPenalty >= 0.985) {
      reducingWanted = false;
    }

    // 7. Assign tasks to each member
    const goal = resolveGoal(opts.focus, memberNames.length, gang.respect);
    const trained = [];
    const training = [];

    for (const m of members) {
      const primaryStat = getPrimaryStat(m.info, isHacking);
      const ascMult = getPrimaryAscMult(m.info, isHacking);
      const trainTarget = getTrainTarget(ascMult, memberNames.length);
      if (opts.focus === "train" || primaryStat < trainTarget) {
        training.push(m);
      } else {
        trained.push(m);
      }
    }

    for (const m of training) {
      setTaskIfChanged(ns, m.info, trainTask);
    }

    // Sort trained members strongest-first for warfare/vigilante assignment
    trained.sort((a, b) => getPrimaryStat(b.info, isHacking) - getPrimaryStat(a.info, isHacking));

    // Determine how many trained members should do Vigilante / Ethical Hacking
    let wantedWorkers = 0;
    if (reducingWanted && trained.length > 0) {
      wantedWorkers = gang.wantedLevelGainRate > 0 ? Math.min(Math.ceil(trained.length / 2), Math.max(2, Math.ceil(trained.length / 3))) : 1;
    }

    // Determine how many trained members should build Territory Power continuously
    let warfareWorkers = 0;
    if (!opts.noWarfare && !ownsAllTerritory) {
      if (inClashSyncWindow) {
        warfareWorkers = trained.length;
        wantedWorkers = 0; // Brief 1-tick clash sync overrides everything for trained members
      } else if (opts.focus === "territory") {
        warfareWorkers = Math.max(0, trained.length - wantedWorkers);
      } else if (
        opts.focus === "auto" &&
        memberNames.length >= MAX_MEMBERS &&
        rivalStats.minWinChance < opts.clashChance &&
        (bonusTime >= 5000 || !territoryTickKnown || rivalStats.minWinChance < 0.70)
      ) {
        warfareWorkers = Math.max(0, Math.floor((trained.length - wantedWorkers) / 2));
      }
    }

    for (let i = 0; i < trained.length; i++) {
      const m = trained[i];
      let task;
      if (i < warfareWorkers) {
        task = "Territory Warfare";
      } else if (i < warfareWorkers + wantedWorkers) {
        task = wantedTask;
      } else {
        const memberGoal = goal === "balanced" ? ((i - warfareWorkers - wantedWorkers) % 2 === 0 ? "respect" : "money") : goal;
        task = pickBestTask(ns, gang, m.info, allTasks, memberGoal, trainTask, hasFormulas);
      }
      setTaskIfChanged(ns, m.info, task);
    }

    // 8. Render live status dashboard in script log
    renderDashboard(ns, gang, members, isHacking, opts, rivalStats, inClashSyncWindow, bonusTime, events);

    await ns.gang.nextUpdate();
  }
}

function parseArgs(args) {
  const strArgs = args.map(String);
  const focusFlag = strArgs.find((a) => a.startsWith("--focus="));
  const focus = focusFlag ? focusFlag.split("=")[1].toLowerCase() : "auto";
  const validFocus = ["auto", "balanced", "money", "respect", "territory", "train"].includes(focus) ? focus : "auto";

  const reserveFlag = strArgs.find((a) => a.startsWith("--reserve="));
  const reserve = reserveFlag ? Math.max(0, Number(reserveFlag.split("=")[1]) || 0) : 0;

  const clashFlag = strArgs.find((a) => a.startsWith("--clash="));
  const clashRaw = clashFlag ? Number(clashFlag.split("=")[1]) : DEFAULT_CLASH_CHANCE;
  const clashChance = Number.isFinite(clashRaw) && clashRaw > 0 && clashRaw <= 1 ? clashRaw : DEFAULT_CLASH_CHANCE;

  const createFlag = strArgs.find((a) => a === "--create" || a.startsWith("--create="));
  let createFaction = null;
  if (createFlag) {
    createFaction = createFlag.includes("=") ? createFlag.split("=")[1] || DEFAULT_CREATE_FACTION : DEFAULT_CREATE_FACTION;
  }

  return {
    focus: validFocus,
    reserve,
    clashChance,
    createFaction,
    noAscend: strArgs.includes("--no-ascend"),
    noEquip: strArgs.includes("--no-equip"),
    noWarfare: strArgs.includes("--no-warfare"),
    openTail: strArgs.includes("--tail"),
  };
}

function nextMemberName(existing) {
  for (let i = 1; i <= 99; i++) {
    const candidate = `g-${String(i).padStart(2, "0")}`;
    if (!existing.has(candidate)) return candidate;
  }
  return `g-${Date.now()}`;
}

function buildEquipmentCatalog(ns, isHacking) {
  const names = ns.gang.getEquipmentNames();
  return names.map((name) => {
    const type = ns.gang.getEquipmentType(name);
    const stats = ns.gang.getEquipmentStats(name);
    const isAug = type === "Augmentation";
    const isRelevant = isHacking
      ? type === "Rootkit" || (isAug && Boolean(stats.hack || stats.cha))
      : type === "Weapon" || type === "Armor" || type === "Vehicle" || (isAug && Boolean(stats.str || stats.def || stats.dex || stats.agi));
    return { name, type, isAug, isRelevant };
  });
}

function buyEquipment(ns, members, catalog, reserve, logEvent) {
  // Priority: relevant Augs -> relevant Gear -> off-stat items (cheapest first within each tier)
  const priced = catalog
    .map((item) => ({ ...item, cost: ns.gang.getEquipmentCost(item.name) }))
    .sort((a, b) => {
      const tierA = a.isRelevant ? (a.isAug ? 0 : 1) : 2;
      const tierB = b.isRelevant ? (b.isAug ? 0 : 1) : 2;
      if (tierA !== tierB) return tierA - tierB;
      return a.cost - b.cost;
    });

  for (const item of priced) {
    const capFrac = item.isRelevant ? (item.isAug ? AUG_BUDGET_FRAC : EQUIP_BUDGET_FRAC) : OFFSTAT_BUDGET_FRAC;

    for (const m of members) {
      const owned = item.isAug ? m.info.augmentations : m.info.upgrades;
      if (owned.includes(item.name)) continue;

      const available = ns.getServerMoneyAvailable("home") - reserve;
      if (available <= 0 || item.cost > available * capFrac) break;

      if (ns.gang.purchaseEquipment(m.name, item.name)) {
        owned.push(item.name);
        if (item.isAug) {
          logEvent(`Bought aug ${item.name} for ${m.name} ($${ns.format.number(item.cost, 1)})`);
        }
      }
    }
  }
}

function analyzeRivals(ns, gang, allGangs, prevRivals) {
  const snapshot = {};
  let tickDetected = false;
  let activeRivals = 0;
  let minWinChance = 1;

  for (const [name, data] of Object.entries(allGangs)) {
    if (name === gang.faction) continue;
    snapshot[name] = { power: data.power, territory: data.territory };

    if (prevRivals && prevRivals[name]) {
      if (prevRivals[name].power !== data.power || prevRivals[name].territory !== data.territory) {
        tickDetected = true;
      }
    }

    if (data.territory > 0) {
      activeRivals++;
      const chance = ns.gang.getChanceToWinClash(name);
      if (chance < minWinChance) minWinChance = chance;
    }
  }

  return { snapshot, tickDetected, activeRivals, minWinChance };
}

function resolveGoal(focus, memberCount, respect) {
  if (focus === "money") return "money";
  if (focus === "respect") return "respect";
  if (focus === "balanced") return "balanced";
  if (memberCount < MAX_MEMBERS) return "respect";
  return respect < AUTO_RESPECT_TARGET ? "balanced" : "money";
}

function getPrimaryStat(info, isHacking) {
  if (isHacking) return info.hack;
  return (info.str + info.def + info.dex + info.agi) / 4;
}

function getPrimaryAscMult(info, isHacking) {
  if (isHacking) return info.hack_asc_mult;
  return (info.str_asc_mult + info.def_asc_mult + info.dex_asc_mult + info.agi_asc_mult) / 4;
}

function getAscGain(asc, isHacking) {
  if (isHacking) return asc.hack || 1;
  return ((asc.str || 1) + (asc.def || 1) + (asc.dex || 1) + (asc.agi || 1)) / 4;
}

function getTrainTarget(curMult, memberCount) {
  // First 3 recruits (members #4..#6) only need 5 / 25 / 125 respect, so start mugging at stat 25.
  // Once at 6+ members, Mug People gives negligible XP/respect: train to 250+ so members ascend
  // rapidly and unlock Terrorism / Human Trafficking.
  if (memberCount < 6) return 25;
  return Math.max(250, Math.min(400, Math.round(50 * curMult)));
}

function getAscendThreshold(curMult) {
  if (curMult < 1.5) return 1.25;
  if (curMult < 3) return 1.4;
  if (curMult < 8) return 1.35;
  if (curMult < 20) return 1.25;
  return 1.15;
}

function pickBestTask(ns, gang, member, tasks, goal, fallbackTask, hasFormulas) {
  let bestTask = fallbackTask;
  let bestScore = 0;

  for (const task of tasks) {
    let respectGain, moneyGain, wantedGain;

    if (hasFormulas && ns.formulas?.gang) {
      respectGain = ns.formulas.gang.respectGain(gang, member, task);
      moneyGain = ns.formulas.gang.moneyGain(gang, member, task);
      wantedGain = ns.formulas.gang.wantedLevelGain(gang, member, task);
    } else {
      ({ respectGain, moneyGain, wantedGain } = estimateTaskGains(gang, member, task));
    }

    // Early-game guard: avoid high-wanted tasks (like Terrorism) before stats can handle them
    if (gang.respect < 5000 && wantedGain > 0 && respectGain > 0 && wantedGain > respectGain * 0.5) {
      continue;
    }

    const score = goal === "respect" ? respectGain : moneyGain;
    if (score > bestScore) {
      bestScore = score;
      bestTask = task.name;
    }
  }

  return bestTask;
}

function estimateTaskGains(gang, member, task) {
  let statWeight =
    (task.hackWeight / 100) * member.hack +
    (task.strWeight / 100) * member.str +
    (task.defWeight / 100) * member.def +
    (task.dexWeight / 100) * member.dex +
    (task.agiWeight / 100) * member.agi +
    (task.chaWeight / 100) * member.cha;

  statWeight -= 4 * task.difficulty;
  if (statWeight <= 0) {
    return { respectGain: 0, moneyGain: 0, wantedGain: 0 };
  }

  const territoryPct = gang.territory * 100;
  const respectTerrMult = Math.max(0.005, Math.pow(territoryPct, task.territory.respect) / 100);
  const moneyTerrMult = Math.max(0.005, Math.pow(territoryPct, task.territory.money) / 100);
  const wantedTerrMult = Math.max(0.005, Math.pow(territoryPct, task.territory.wanted) / 100);

  const respectGain = task.baseRespect > 0 ? 11 * task.baseRespect * statWeight * respectTerrMult * gang.wantedPenalty : 0;
  const moneyGain = task.baseMoney > 0 ? 5 * task.baseMoney * statWeight * moneyTerrMult * gang.wantedPenalty : 0;
  const wantedGain =
    task.baseWanted > 0 ? Math.min(100, (7 * task.baseWanted) / Math.pow(3 * statWeight + 4 * task.difficulty, 1.15) * wantedTerrMult) : 0;

  return { respectGain, moneyGain, wantedGain };
}

function setTaskIfChanged(ns, info, task) {
  if (info.task !== task) {
    ns.gang.setMemberTask(info.name, task);
    info.task = task;
  }
}

function renderDashboard(ns, gang, members, isHacking, opts, rivalStats, inClashSyncWindow, bonusTime, events) {
  ns.clearLog();

  const penaltyPct = ((1 - gang.wantedPenalty) * 100).toFixed(1);
  const bonusStr = bonusTime > 5000 ? ` | Bonus: ${ns.format.time(bonusTime)}` : "";
  const warfareStr = gang.territoryWarfareEngaged ? "ON" : "OFF";
  const syncStr = inClashSyncWindow ? " [CLASH SYNC]" : "";

  ns.print(`=== ${gang.faction} (${isHacking ? "Hacking" : "Combat"}) | ${members.length}/${MAX_MEMBERS} members | focus=${opts.focus}${bonusStr} ===`);
  ns.print(
    `Income: $${ns.format.number(gang.moneyGainRate * 5, 2)}/s | Respect: ${ns.format.number(gang.respect, 2)} (+${ns.format.number(gang.respectGainRate * 5, 1)}/s)`
  );
  ns.print(
    `Wanted: ${ns.format.number(gang.wantedLevel, 2)} (penalty ${penaltyPct}%) | Territory: ${(gang.territory * 100).toFixed(2)}% | Power: ${ns.format.number(gang.power, 1)}`
  );
  ns.print(
    `Warfare: ${warfareStr} (min clash win: ${(rivalStats.minWinChance * 100).toFixed(1)}%, target >=${Math.round(opts.clashChance * 100)}%)${syncStr}`
  );
  ns.print("----------------------------------------------------------------------------");
  ns.print(`${"Name".padEnd(6)} ${"Task".padEnd(22)} ${"Stat".padStart(7)} ${"Mult".padStart(6)} ${"Asc/Goal".padStart(11)} ${"Gear".padStart(5)}`);

  for (const m of members) {
    const stat = getPrimaryStat(m.info, isHacking);
    const mult = getPrimaryAscMult(m.info, isHacking);
    const gain = m.asc ? getAscGain(m.asc, isHacking) : 1;
    const goalAsc = getAscendThreshold(mult);
    const gear = m.info.upgrades.length + m.info.augmentations.length;
    const ascStr = `${gain.toFixed(2)}/${goalAsc.toFixed(2)}`;
    ns.print(
      `${m.name.padEnd(6)} ${m.info.task.slice(0, 21).padEnd(22)} ${ns.format.number(stat, 0).padStart(7)} ${(mult.toFixed(1) + "x").padStart(6)} ${ascStr.padStart(11)} ${String(gear).padStart(5)}`
    );
  }

  if (events.length > 0) {
    ns.print("------------------------------------------------------------------------");
    for (const ev of events) {
      ns.print(ev);
    }
  }
}
