/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Central coordinator for Darkweb scripts: checks DarkscapeNavigator.exe,
// deploys darknet/Darkweb.js on home, caches server details & passwords,
// logs progress by modelId, and frees shallow stasis links.
// Usage: run darknet/DarkServer.js [--quiet]

const RESET = "\u001b[0m";
const RED = "\u001b[31m";

const IN_PORT = 1;
const OUT_PORT = 2;
const DATA_FILE = "DarkServer.txt";

const ServerDatabase = {};

/** @param {NS} ns */
export async function main(ns) {
  if (!ns.fileExists("DarkscapeNavigator.exe", "home")) {
    ns.tprint("ERROR: DarkscapeNavigator.exe is required for DarkServer.js (buy it via TOR).");
    return;
  }
  const quiet = ns.args.includes("--quiet");
  ns.disableLog("ALL");

  if (ns.fileExists(DATA_FILE)) {
    try {
      const loadedData = JSON.parse(ns.read(DATA_FILE));
      for (const entry of Object.values(loadedData)) {
        if (entry.password === "" && entry.details?.modelId !== "ZeroLogon") {
          entry.password = null;
        }
      }
      Object.assign(ServerDatabase, loadedData);
      if (!quiet) ns.tprint(`✔ Loaded ${Object.keys(loadedData).length} server(s) from ${DATA_FILE}.`);
    } catch (error) {
      ns.tprint(`❌ Error parsing ${DATA_FILE}: ${error}`);
    }
  }

  if (!quiet) ns.tprint("🖥️ Dark Server started. Waiting for requests...");

  // Deploy darknet/Darkweb.js on home if not already running
  const darkwebScript = "darknet/Darkweb.js";
  if (!ns.fileExists(darkwebScript, "home")) {
    ns.tprint(`WARN: ${darkwebScript} not found on home.`);
  } else if (!ns.scriptRunning(darkwebScript, "home")) {
    const neededRam = ns.getScriptRam(darkwebScript, "home");
    const freeRam = ns.getServerMaxRam("home") - ns.getServerUsedRam("home");
    const darkwebArgs = quiet ? ["--quiet"] : [];
    if (freeRam < neededRam) {
      ns.tprint(
        `WARN: Not enough free RAM on home to start ${darkwebScript} (need ${ns.format.ram(neededRam)}, free ${ns.format.ram(freeRam)}).`,
      );
    } else if (ns.exec(darkwebScript, "home", { preventDuplicates: true }, ...darkwebArgs) !== 0) {
      if (!quiet) ns.tprint(`Started ${darkwebScript}${quiet ? " (--quiet)" : ""}`);
    }
  }

  const inHandle = ns.port.getHandle(IN_PORT);
  let loop = 0;

  while (true) {
    loop++;
    if (inHandle.isEmpty()) {
      printServerStats(ns);
      if (loop % 2 === 0) {
        await freeShallowStasisLinks(ns);
        ns.write(DATA_FILE, JSON.stringify(ServerDatabase, null, 3), "w");
      }
      await ns.sleep(50);
      continue;
    }

    const data = inHandle.read();
    if (data.action === "SendServerDetails") {
      handleServerDetails(ns, data);
    } else if (data.action === "SendPassword") {
      handleSavePassword(data);
    }

    await ns.sleep(10);
  }
}

function handleServerDetails(ns, data) {
  const existing = ServerDatabase[data.hostname];
  if (existing) {
    if (
      data.details.passwordLength !== existing.details.passwordLength ||
      data.details.modelId !== existing.details.modelId ||
      data.details.passwordFormat !== existing.details.passwordFormat
    ) {
      ns.print(`New details for ${data.hostname} detected. Clearing old password.`);
      existing.password = null;
    }
    existing.details = data.details;
    existing.timestamp = Date.now();
    existing.free = ns.getServerMaxRam(data.hostname);
  } else {
    ServerDatabase[data.hostname] = {
      timestamp: Date.now(),
      details: data.details,
      password: null,
      free: ns.getServerMaxRam(data.hostname),
    };
  }

  const outHandle = ns.port.getHandle(OUT_PORT);
  outHandle.write({
    requestId: data.requestId,
    password: ServerDatabase[data.hostname].password,
    timestamp: Date.now(),
  });
}

function handleSavePassword(data) {
  if (data.hostname in ServerDatabase) {
    ServerDatabase[data.hostname].password = data.password;
    ServerDatabase[data.hostname].timestamp = Date.now();
  }
}

function printServerStats(ns) {
  const servers = Object.values(ServerDatabase);
  const totalServers = servers.length;
  const totalWithPassword = servers.filter((s) => s.password !== null && s.password !== undefined).length;

  ns.print("----------------------------------");
  ns.print(`Servers (total/withPW): ${totalServers}/${totalWithPassword}`);

  const groups = {};
  for (const server of servers) {
    const modelId = server.details?.modelId || "Unknown";
    if (!groups[modelId]) {
      groups[modelId] = { total: 0, withPassword: 0 };
    }
    groups[modelId].total++;
    if (server.password !== null && server.password !== undefined) {
      groups[modelId].withPassword++;
    }
  }

  for (const modelId of Object.keys(groups)) {
    const g = groups[modelId];
    if (g.total === g.withPassword) {
      ns.print(`${modelId.padEnd(20, " ")} servers (total/withPW): ${g.total}/${g.withPassword}`);
    } else {
      ns.print(`${modelId.padEnd(20, " ")} servers (total/withPW):${RED} ${g.total}/${g.withPassword}${RESET}`);
    }
  }
}

async function freeShallowStasisLinks(ns) {
  const linkServerList = ns.dnet.getStasisLinkedServers();
  let maxDepth = 0;
  let deepestServer = "";

  for (const hostname of linkServerList) {
    const details = ns.dnet.getServerDetails(hostname);
    if (details.depth > maxDepth) {
      maxDepth = details.depth;
      deepestServer = hostname;
    }
  }

  for (const hostname of linkServerList) {
    if (hostname === deepestServer) continue;
    const details = ns.dnet.getServerDetails(hostname);
    if (!details.isOnline || details.depth > 24) continue;

    const cached = ServerDatabase[hostname]?.password;
    if (cached === null || cached === undefined) continue;

    const result = ns.dnet.connectToSession(hostname, cached);
    if (result.success && ns.fileExists("darknet/setStasisLink.js")) {
      ns.exec("darknet/setStasisLink.js", hostname, { preventDuplicates: true }, "0");
    }
  }
}
