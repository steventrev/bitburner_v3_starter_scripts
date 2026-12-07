/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Self-spreading Darknet crawler and puzzle solver.
// Communicates with DarkServer.js on Port 1 (requests) and Port 2 (replies).

const IN_PORT = 1;
const OUT_PORT = 2;

/** @param {NS} ns */
export async function main(ns) {
   const scriptName = ns.getScriptName();
   const scriptRam = ns.getScriptRam(scriptName);
   let loopCounter = 0;

   while (true) {
      const nearbyServers = ns.dnet.probe();

      for (const hostname of nearbyServers) {
         if (loopCounter === 0 && ns.hasRootAccess(hostname)) {
            continue;
         }

         const authenticated = await serverSolver(ns, hostname);
         if (!authenticated) {
            continue;
         }

         // Spread to the newly authenticated server if it has enough free RAM
         ns.scp(scriptName, hostname);
         if (ns.fileExists("darknet/setStasisLink.js")) {
            ns.scp("darknet/setStasisLink.js", hostname);
         }
         const freeRam = ns.getServerMaxRam(hostname) - ns.getServerUsedRam(hostname);
         if (freeRam >= scriptRam) {
            ns.exec(scriptName, hostname, { preventDuplicates: true });
         }
      }
      loopCounter++;

      const thisHostname = ns.getHostname();
      if (ns.dnet.isDarknetServer(thisHostname)) {
         // Free blocked RAM
         if (ns.dnet.getBlockedRam(thisHostname) > 0) {
            await ns.dnet.memoryReallocation(thisHostname);
         }

         // Open any .cache files on the server
         for (const filename of ns.ls(thisHostname)) {
            if (filename.endsWith(".cache")) {
               const cacheData = ns.dnet.openCache(filename);
               ns.print(`Cache contents (${filename}): ${JSON.stringify(cacheData, null, 2)}`);
            }
         }

         // Set a stasis link if this server is at max depth and has > 18GB RAM
         const linkServers = ns.dnet.getStasisLinkedServers();
         let maxDepth = 0;
         for (const host of linkServers) {
            const d = ns.dnet.getServerDetails(host);
            if (d.depth > maxDepth) maxDepth = d.depth;
         }

         const details = ns.dnet.getServerDetails(thisHostname);
         if (details.depth >= maxDepth && ns.getServerMaxRam(thisHostname) > 18 && ns.fileExists("darknet/setStasisLink.js")) {
            try {
               ns.exec("darknet/setStasisLink.js", thisHostname);
            } catch {
               // Ignore if execution fails
            }
         }

         // Run phishingAttack for passive income (only valid on Darknet servers)
         try {
            const res = await ns.dnet.phishingAttack();
            if (res.success) {
               ns.print(`phishingAttack: ${JSON.stringify(res)}`);
            }
         } catch {
            // Ignore
         }
      }

      await ns.sleep(2000);
   }
}

// --- Port RPC Helpers ---

async function requestFromServer(ns, hostname, details, timeoutMs = 5000) {
   const requestId = `${hostname}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
   const outHandle = ns.port.getHandle(OUT_PORT);

   ns.port.write(IN_PORT, {
      action: "SendServerDetails",
      hostname,
      details,
      requestId,
   });

   const deadline = Date.now() + timeoutMs;
   while (Date.now() < deadline) {
      if (!outHandle.isEmpty()) {
         const msg = outHandle.peek();
         if (msg.requestId === requestId) {
            outHandle.read();
            return msg.password || "";
         }
         // Discard stale messages older than 10s
         if (msg.timestamp && Date.now() - msg.timestamp > 10000) {
            outHandle.read();
         }
      }
      await ns.sleep(25);
   }
   return "";
}

function savePassword(ns, hostname, password) {
   ns.port.write(IN_PORT, {
      action: "SendPassword",
      hostname,
      password,
   });
}

// --- Main Solver Dispatcher ---

export async function serverSolver(ns, hostname) {
   const details = ns.dnet.getServerDetails(hostname);
   if (!details.isConnectedToCurrentServer || !details.isOnline) {
      return false;
   }

   const cachedPassword = await requestFromServer(ns, hostname, details);
   if (details.hasSession) {
      return true;
   }

   if (cachedPassword) {
      const res = await ns.dnet.authenticate(hostname, cachedPassword);
      if (res.success) return true;
   }

   let solvedPassword = null;

   switch (details.modelId) {
      case "Standard":
      case "BruteForce":
      case "Dictionary":
      case "Digit":
      case "Format":
         solvedPassword = await solveByFormat(ns, hostname, details);
         break;

      case "KingOfTheHill":
         solvedPassword = await solveKingOfTheHill(ns, hostname, details);
         break;

      case "Pr0verFl0":
         solvedPassword = await solvePr0verFl0(ns, hostname, details);
         break;

      case "AccountsManager42":
         solvedPassword = await solveAccountsManager(ns, hostname, details);
         break;

      case "Heartbleed":
         solvedPassword = await solveHeartbleed(ns, hostname, details);
         break;

      case "XOR":
         solvedPassword = await solveXor(ns, hostname, details);
         break;

      case "Binary":
         solvedPassword = await solveBinary(ns, hostname, details);
         break;

      case "BigMood":
         solvedPassword = await solveBigMood(ns, hostname, details);
         break;

      case "NormalLab":
      case "CruelLab":
      case "MercilessLab":
      case "UberLab":
      case "EternalLab":
      case "EndlessLab":
      case "FinalLab":
      case "BonusLab":
         return await solveLabLabyrinth(ns, hostname);

      default:
         // Fallback: try format/dictionary solver if passwordFormat is present
         if (details.passwordFormat || details.passwordLength) {
            solvedPassword = await solveByFormat(ns, hostname, details);
         } else {
            ns.print(`Unknown Darknet modelId on ${hostname}: ${details.modelId}`);
         }
         break;
   }

   if (solvedPassword) {
      savePassword(ns, hostname, solvedPassword);
      return true;
   }
   return false;
}

// --- Puzzle Solvers ---

async function solveByFormat(ns, hostname, details) {
   const len = details.passwordLength || 4;
   const chars = "abcdefghijklmnopqrstuvwxyz0123456789";

   // Try character-by-character or simple numeric/alpha guesses
   if (details.passwordFormat === "numeric" || /^[0-9]+$/.test(details.passwordHint || "")) {
      const max = Math.pow(10, Math.min(len, 4));
      for (let i = 0; i < max; i++) {
         const pwd = String(i).padStart(len, "0");
         const res = await ns.dnet.authenticate(hostname, pwd);
         if (res.success) return pwd;
         if (i % 50 === 0) await ns.sleep(10);
      }
   }

   // Try common/hinted characters
   const common = ["password", "admin", "root", "1234", "0000", "test", "darknet"];
   for (const pwd of common) {
      const res = await ns.dnet.authenticate(hostname, pwd);
      if (res.success) return pwd;
   }

   // Single-char or short brute-force fallback
   if (len <= 2) {
      for (const a of chars) {
         const pwd = len === 1 ? a : a + a;
         const res = await ns.dnet.authenticate(hostname, pwd);
         if (res.success) return pwd;
      }
   }
   return null;
}

async function solveKingOfTheHill(ns, hostname, details) {
   const neededLen = details.passwordLength || 8;
   ns.print(`Starting King of the Hill search for ${hostname} (length: ${neededLen})`);

   let low = 0;
   let high = Math.pow(10, neededLen) - 1;
   let bestX = Math.floor((low + high) / 2);

   for (let step = 0; step < 60 && low <= high; step++) {
      const mid = Math.floor((low + high) / 2);
      const pwd = String(mid).padStart(neededLen, "0");
      try {
         const res = await ns.dnet.authenticate(hostname, pwd);
         if (res.success) return pwd;
         const msg = (res.message || "").toLowerCase();
         if (msg.includes("higher") || msg.includes("too low")) {
            low = mid + 1;
         } else if (msg.includes("lower") || msg.includes("too high")) {
            high = mid - 1;
         } else {
            bestX = mid;
            break;
         }
      } catch (e) {
         ns.print(`KingOfTheHill error on ${pwd}: ${e.message}`);
         break;
      }
      await ns.sleep(20);
   }

   ns.print(`King of the Hill - could not determine password for ${hostname} (near ${bestX}).`);
   return null;
}

async function solvePr0verFl0(ns, hostname, details) {
   const len = details.passwordLength || 6;
   let prefix = "";
   const digits = "0123456789";

   for (let pos = 0; pos < len; pos++) {
      let found = false;
      for (const d of digits) {
         const tryPwd = (prefix + d).padEnd(len, "0");
         const res = await ns.dnet.authenticate(hostname, tryPwd);
         if (res.success) return tryPwd;
         if (res.message && res.message.includes(`pos ${pos}`)) {
            prefix += d;
            found = true;
            break;
         }
         await ns.sleep(10);
      }
      if (!found) {
         ns.print(`Error: No matching digit found for position ${pos} on ${hostname}`);
         return null;
      }
   }
   return null;
}

async function solveAccountsManager(ns, hostname, details) {
   const len = details.passwordLength || 6;
   let lowerBound = 0;
   let upperBound = Math.pow(10, len) - 1;

   while (lowerBound <= upperBound) {
      const mid = Math.floor((lowerBound + upperBound) / 2);
      const tryPwd = String(mid).padStart(len, "0");
      const res = await ns.dnet.authenticate(hostname, tryPwd);
      if (res.success) return tryPwd;

      const msg = (res.message || "").toLowerCase();
      if (msg.includes("high") || msg.includes("less")) {
         upperBound = mid - 1;
      } else if (msg.includes("low") || msg.includes("greater")) {
         lowerBound = mid + 1;
      } else {
         ns.print(`[AccountsManager] Unknown response on ${hostname}: ${res.message}`);
         return null;
      }
      await ns.sleep(15);
   }
   ns.print(`[AccountsManager] No match on ${hostname}`);
   return null;
}

async function solveHeartbleed(ns, hostname, details) {
   const candidates = Array.isArray(details.data) ? details.data : [];
   for (const candidate of candidates) {
      ns.print(`Testing candidate from Heartbleed RAM: ${candidate}`);
      const res = await ns.dnet.authenticate(hostname, String(candidate));
      if (res.success) return String(candidate);
      await ns.sleep(10);
   }
   return null;
}

async function solveXor(ns, hostname, details) {
   if (!details.data) {
      ns.print(`ERROR: No XOR data found for ${hostname}.`);
      return null;
   }
   try {
      const { a, b } = typeof details.data === "string" ? JSON.parse(details.data) : details.data;
      const answer = String(Number(a) ^ Number(b));
      const res = await ns.dnet.authenticate(hostname, answer);
      if (res.success) return answer;
   } catch (e) {
      ns.print(`ERROR: Invalid XOR data format on ${hostname}: ${e.message}`);
   }
   return null;
}

async function solveBinary(ns, hostname, details) {
   if (!details.data) {
      ns.print(`Error: No binary data found in details.data on ${hostname}.`);
      return null;
   }
   const binStr = String(details.data).trim();
   const decimal = String(parseInt(binStr, 2));
   const res = await ns.dnet.authenticate(hostname, decimal);
   if (res.success) return decimal;
   return null;
}

async function solveBigMood(ns, hostname, details) {
   if (!details.data) return null;
   const pwd = String(details.data);
   ns.print(`authenticateBigMood attempt: ${pwd}`);
   const res = await ns.dnet.authenticate(hostname, pwd);
   if (res.success) return pwd;
   return null;
}

async function solveLabLabyrinth(ns, hostname) {
   const mazeMap = new Map();
   let lastMove = null;
   const opposite = { n: "s", s: "n", e: "w", w: "e" };

   while (true) {
      const details = ns.dnet.getServerDetails(hostname);
      const report = details.data?.report;
      const radar = details.data?.radar || { message: "" };
      if (!report) return false;

      const curX = report.x ?? 0;
      const curY = report.y ?? 0;
      mazeMap.set(`${curX},${curY}`, ".");

      mazeMap.set(`${curX},${curY - 1}`, report.north ? (mazeMap.get(`${curX},${curY - 1}`) || " ") : "█");
      mazeMap.set(`${curX + 1},${curY}`, report.east ? (mazeMap.get(`${curX + 1},${curY}`) || " ") : "█");
      mazeMap.set(`${curX},${curY + 1}`, report.south ? (mazeMap.get(`${curX},${curY + 1}`) || " ") : "█");
      mazeMap.set(`${curX - 1},${curY}`, report.west ? (mazeMap.get(`${curX - 1},${curY}`) || " ") : "█");

      const validDirections = [];
      if (report.north) validDirections.push("n");
      if (report.east) validDirections.push("e");
      if (report.south) validDirections.push("s");
      if (report.west) validDirections.push("w");

      const incoming = lastMove ? opposite[lastMove] : null;
      const forward = validDirections.filter((d) => d !== incoming);

      let input = "";
      let autoMove = false;

      if (incoming && forward.length === 1) {
         input = forward[0];
         autoMove = true;
         ns.print(`[Auto-Nav] Tunnel detected. Moving automatically to: ${input.toUpperCase()}`);
      } else {
         let infoText = `=== LAB LABYRINTH NAVIGATOR ===\n`;
         infoText += `Current position: X: ${curX}, Y: ${curY}\n`;
         infoText += `Valid directions: ${validDirections.map((d) => d.toUpperCase()).join(" ")}\n\n`;
         if (radar.message) infoText += `--- RADAR ---\n${radar.message}\n`;

         input = await ns.prompt(infoText, { type: "text" });
         if (input === "w") input = "n";
         if (input === "d") input = "e";
         if (input === "a") input = "w";
         if (!input) {
            await ns.sleep(2000);
            continue;
         }
         if (input === "q") return false;
      }

      const result = await ns.dnet.authenticate(hostname, input);
      if (result.success) {
         ns.tprint(`Lab Labyrinth solved on ${hostname}!`);
         return true;
      }

      lastMove = input;
      await ns.sleep(autoMove ? 100 : 20);
   }
}
