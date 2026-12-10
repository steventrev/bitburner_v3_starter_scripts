/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Self-spreading Darknet crawler and puzzle solver for all 25 Bitburner v3 models.
// Communicates with DarkServer.js on Port 1 (requests) and Port 2 (replies).
// Usage: run darknet/Darkweb.js [--quiet]

const IN_PORT = 1;
const OUT_PORT = 2;

const NUMBERS = "0123456789";
const LETTERS_LOWER = "abcdefghijklmnopqrstuvwxyz";
const LETTERS_UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LETTERS = LETTERS_LOWER + LETTERS_UPPER;
const BASE_CHARS = NUMBERS + LETTERS_UPPER;

const DEFAULT_SETTINGS_DICT = ["admin", "password", "0000", "12345"];
const DOG_NAME_DICT = ["fido", "spot", "rover", "max"];
const EU_COUNTRIES = [
  "Austria", "Belgium", "Bulgaria", "Croatia", "Republic of Cyprus",
  "Czech Republic", "Denmark", "Estonia", "Finland", "France", "Germany",
  "Greece", "Hungary", "Ireland", "Italy", "Latvia", "Lithuania",
  "Luxembourg", "Malta", "Netherlands", "Poland", "Portugal", "Romania",
  "Slovakia", "Slovenia", "Spain", "Sweden",
];
const COMMON_PASSWORD_DICT = [
  "123456", "password", "12345678", "qwerty", "123456789", "12345", "1234",
  "111111", "1234567", "dragon", "123123", "baseball", "abc123", "football",
  "monkey", "letmein", "696969", "shadow", "master", "666666", "qwertyuiop",
  "123321", "mustang", "1234567890", "michael", "654321", "superman",
  "1qaz2wsx", "7777777", "121212", "0", "qazwsx", "123qwe", "trustno1",
  "jordan", "jennifer", "zxcvbnm", "asdfgh", "hunter", "buster", "soccer",
  "harley", "batman", "andrew", "tigger", "sunshine", "iloveyou", "2000",
  "charlie", "robert", "thomas", "hockey", "ranger", "daniel", "starwars",
  "112233", "george", "computer", "michelle", "jessica", "pepper", "1111",
  "zxcvbn", "555555", "11111111", "131313", "freedom", "777777", "pass",
  "maggie", "159753", "aaaaaa", "ginger", "princess", "joshua", "cheese",
  "amanda", "summer", "love", "ashley", "6969", "nicole", "chelsea", "biteme",
  "matthew", "access", "yankees", "987654321", "dallas", "austin", "thunder",
  "taylor", "matrix",
];

const SMALL_PRIMES = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97,
];
const LARGE_PRIMES = [
  1069, 1409, 1471, 1567, 1597, 1601, 1697, 1747, 1801, 1889, 1979, 1999, 2063, 2207, 2371, 2503,
  2539, 2693, 2741, 2753, 2801, 2819, 2837, 2909, 2939, 3169, 3389, 3571, 3761, 3881, 4217, 4289,
  4547, 4729, 4789, 4877, 4943, 4951, 4957, 5393, 5417, 5419, 5441, 5519, 5527, 5647, 5779, 5881,
  6007, 6089, 6133, 6389, 6451, 6469, 6547, 6661, 6719, 6841, 7103, 7549, 7559, 7573, 7691, 7753,
  7867, 8053, 8081, 8221, 8329, 8599, 8677, 8761, 8839, 8963, 9103, 9199, 9343, 9467, 9551, 9601,
  9739, 9749, 9859,
];
const CRT_MODULI = [32, 27, 25, 31, 29, 23, 19, 17, 13, 11, 7];

/** @param {NS} ns */
export async function main(ns) {
  if (!ns.fileExists("DarkscapeNavigator.exe", "home")) {
    ns.tprint("ERROR: DarkscapeNavigator.exe is required for Darkweb.js (buy it via TOR).");
    return;
  }
  const quiet = ns.args.includes("--quiet");
  const scriptName = ns.getScriptName();
  const scriptRam = ns.getScriptRam(scriptName);
  let loopCounter = 0;

  while (true) {
    const nearbyServers = ns.dnet.probe();

    for (const hostname of nearbyServers) {
      if (loopCounter === 0 && ns.hasRootAccess(hostname)) {
        continue;
      }

      const authenticated = await serverSolver(ns, hostname, quiet);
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
        if (quiet) {
          ns.exec(scriptName, hostname, { preventDuplicates: true }, "--quiet");
        } else {
          ns.exec(scriptName, hostname, { preventDuplicates: true });
        }
      }
    }
    loopCounter++;

    const thisHostname = ns.getHostname();
    if (ns.dnet.isDarknetServer(thisHostname)) {
      const thisDetails = ns.dnet.getServerDetails(thisHostname);
      // Free blocked RAM
      if (ns.dnet.getBlockedRam(thisHostname) > 0) {
        await ns.dnet.memoryReallocation(thisHostname);
      }

      // Open any .cache files on the server
      for (const filename of ns.ls(thisHostname)) {
        if (filename.endsWith(".cache")) {
          const cacheData = ns.dnet.openCache(filename, quiet);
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

      if (
        thisDetails.depth >= maxDepth &&
        ns.getServerMaxRam(thisHostname) > 18 &&
        ns.fileExists("darknet/setStasisLink.js")
      ) {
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
        return msg.password ?? null;
      }
      // Discard stale messages older than 10s
      if (msg.timestamp && Date.now() - msg.timestamp > 10000) {
        outHandle.read();
      }
    }
    await ns.sleep(25);
  }
  return null;
}

function savePassword(ns, hostname, password) {
  ns.port.write(IN_PORT, {
    action: "SendPassword",
    hostname,
    password,
  });
}

// --- Auth & Heartbleed Helpers ---

async function tryAuth(ns, hostname, password, maxRetries = 5) {
  for (let retry = 0; retry < maxRetries; retry++) {
    const res = await ns.dnet.authenticate(hostname, password);
    if (res.code === 408) {
      // RequestTimeOut due to Darknet instability; retry
      continue;
    }
    return res;
  }
  return { success: false, code: 408, message: "Request Timeout" };
}

function isFatalAuthCode(code) {
  return code === 351 || code === 404 || code === 451 || code === 503;
}

function extractAuthLog(logs, attemptedPassword) {
  for (const entry of logs) {
    if (typeof entry !== "string" || !entry.startsWith("{")) continue;
    try {
      const parsed = JSON.parse(entry);
      if (parsed && parsed.passwordAttempted === attemptedPassword && typeof parsed.code === "number") {
        return parsed;
      }
    } catch {
      // Not JSON
    }
  }
  return null;
}

async function authAndBleed(ns, hostname, password) {
  const res = await tryAuth(ns, hostname, password);
  if (res.success) {
    return { success: true, password };
  }
  if (isFatalAuthCode(res.code)) {
    return { success: false, aborted: true, code: res.code };
  }

  const bleed = await ns.dnet.heartbleed(hostname, { logsToCapture: 15, peek: true });
  if (!bleed.success) {
    if (bleed.code === 451) {
      ns.print(`Not enough charisma to heartbleed ${hostname}.`);
    }
    return { success: false, aborted: true, code: bleed.code };
  }

  const log = extractAuthLog(bleed.logs || [], password);
  return { success: false, aborted: false, log, rawLogs: bleed.logs || [] };
}

function getPasswordType(password) {
  const chars = password.split("");
  if (chars.every((c) => NUMBERS.includes(c))) return "numeric";
  if (chars.every((c) => LETTERS.includes(c))) return "alphabetic";
  if (chars.every((c) => NUMBERS.includes(c) || LETTERS.includes(c))) return "alphanumeric";
  if (chars.every((c) => c.charCodeAt(0) < 128)) return "ASCII";
  return "unicode";
}

function getCharset(details) {
  if (details.passwordFormat === "numeric") return NUMBERS;
  if (details.passwordFormat === "alphabetic") return LETTERS;
  return NUMBERS + LETTERS;
}

// --- Main Solver Dispatcher ---

export async function serverSolver(ns, hostname, quiet = false) {
  const details = ns.dnet.getServerDetails(hostname);
  if (!details.isConnectedToCurrentServer || !details.isOnline) {
    return false;
  }

  const cachedPassword = await requestFromServer(ns, hostname, details);
  if (details.hasSession) {
    return true;
  }

  if (cachedPassword !== null) {
    const res = await tryAuth(ns, hostname, cachedPassword);
    if (res.success) return true;
  }

  let solvedPassword = null;

  switch (details.modelId) {
    // --- 1-shot, zero-Heartbleed models ---
    case "ZeroLogon":
      solvedPassword = await solveNoPassword(ns, hostname);
      break;
    case "DeskMemo_3.1":
      solvedPassword = await solveEchoVuln(ns, hostname, details);
      break;
    case "CloudBlare(tm)":
      solvedPassword = await solveCaptcha(ns, hostname, details);
      break;
    case "Pr0verFl0":
      solvedPassword = await solveBufferOverflow(ns, hostname, details);
      break;
    case "PrimeTime 2":
      solvedPassword = await solveLargestPrimeFactor(ns, hostname, details);
      break;
    case "110100100":
      solvedPassword = await solveBinaryEncoded(ns, hostname, details);
      break;
    case "OrdoXenos":
      solvedPassword = await solveXorMask(ns, hostname, details);
      break;
    case "OctantVoxel":
      solvedPassword = await solveConvertToBase10(ns, hostname, details);
      break;
    case "MathML":
      solvedPassword = await solveArithmeticExpression(ns, hostname, details);
      break;

    // --- Exact dictionary models ---
    case "FreshInstall_1.0":
      solvedPassword = await solveDictionary(ns, hostname, details, DEFAULT_SETTINGS_DICT);
      break;
    case "Laika4":
      solvedPassword = await solveDictionary(ns, hostname, details, DOG_NAME_DICT);
      break;
    case "EuroZone Free":
      solvedPassword = await solveDictionary(ns, hostname, details, EU_COUNTRIES);
      break;
    case "TopPass":
      solvedPassword = await solveDictionary(ns, hostname, details, COMMON_PASSWORD_DICT);
      break;

    // --- Interactive Heartbleed models ---
    case "AccountsManager_4.2":
      solvedPassword = await solveGuessNumber(ns, hostname, details);
      break;
    case "BellaCuore":
      solvedPassword = await solveRomanNumeral(ns, hostname, details);
      break;
    case "NIL":
      solvedPassword = await solveYesnt(ns, hostname, details);
      break;
    case "2G_cellular":
      solvedPassword = await solveTimingAttack(ns, hostname, details);
      break;
    case "RateMyPix.Auth":
      solvedPassword = await solveSpiceLevel(ns, hostname, details);
      break;
    case "DeepGreen":
      solvedPassword = await solveMastermind(ns, hostname, details);
      break;
    case "PHP 5.4":
      solvedPassword = await solveSortedEchoVuln(ns, hostname, details);
      break;
    case "Factori-Os":
      solvedPassword = await solveDivisibilityTest(ns, hostname, details);
      break;
    case "BigMo%od":
      solvedPassword = await solveTripleModulo(ns, hostname, details);
      break;
    case "KingOfTheHill":
      solvedPassword = await solveKingOfTheHill(ns, hostname, details);
      break;
    case "OpenWebAccessPoint":
      solvedPassword = await solvePacketSniffer(ns, hostname, details);
      break;

    // --- Labyrinth ---
    case "(The Labyrinth)":
      solvedPassword = await solveLabyrinth(ns, hostname, quiet);
      break;

    default:
      if (details.passwordLength === 0) {
        solvedPassword = await solveNoPassword(ns, hostname);
      } else {
        ns.print(`Unknown Darknet modelId on ${hostname}: ${details.modelId}`);
      }
      break;
  }

  if (solvedPassword !== null) {
    savePassword(ns, hostname, solvedPassword);
    return true;
  }
  return false;
}

// ============================================================================
// 1-Shot, Zero-Heartbleed Solvers
// ============================================================================

async function solveNoPassword(ns, hostname) {
  const res = await tryAuth(ns, hostname, "");
  return res.success ? "" : null;
}

async function solveEchoVuln(ns, hostname, details) {
  const pwd = (details.passwordHint || "").trim().split(/\s+/).pop();
  if (pwd === undefined) return null;
  const res = await tryAuth(ns, hostname, pwd);
  return res.success ? pwd : null;
}

async function solveCaptcha(ns, hostname, details) {
  const pwd = String(details.data || "").replace(/[^0-9]/g, "");
  if (!pwd) return null;
  const res = await tryAuth(ns, hostname, pwd);
  return res.success ? pwd : null;
}

async function solveBufferOverflow(ns, hostname, details) {
  const len = details.passwordLength;
  if (!len || len <= 0) return null;
  // Overwriting both receivedBuffer and expectedValueBuffer with identical chars succeeds in 1 attempt
  const payload = "0".repeat(len * 2);
  const res = await tryAuth(ns, hostname, payload);
  return res.success ? payload : null;
}

export function largestPrimeFactor(n) {
  let num = Math.floor(Number(n));
  if (!Number.isFinite(num) || num < 2) return num;
  let largest = 1;
  while (num % 2 === 0) {
    largest = 2;
    num /= 2;
  }
  for (let d = 3; d * d <= num; d += 2) {
    while (num % d === 0) {
      largest = d;
      num /= d;
    }
  }
  if (num > 1) largest = num;
  return largest;
}

async function solveLargestPrimeFactor(ns, hostname, details) {
  const target = Number(details.data);
  if (!Number.isFinite(target) || target < 2) return null;
  const pwd = String(largestPrimeFactor(target));
  const res = await tryAuth(ns, hostname, pwd);
  return res.success ? pwd : null;
}

export function decodeBinaryAscii(data) {
  return String(data || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((bits) => String.fromCharCode(parseInt(bits, 2)))
    .join("");
}

async function solveBinaryEncoded(ns, hostname, details) {
  if (!details.data) return null;
  const pwd = decodeBinaryAscii(details.data);
  const res = await tryAuth(ns, hostname, pwd);
  return res.success ? pwd : null;
}

export function decodeXorMask(data) {
  const str = String(data || "");
  const sep = str.indexOf(";");
  if (sep === -1) return null;
  const encrypted = str.slice(0, sep);
  const masks = str.slice(sep + 1).trim().split(/\s+/);
  if (encrypted.length !== masks.length) return null;
  let pwd = "";
  for (let i = 0; i < encrypted.length; i++) {
    pwd += String.fromCharCode(encrypted.charCodeAt(i) ^ parseInt(masks[i], 2));
  }
  return pwd;
}

async function solveXorMask(ns, hostname, details) {
  const pwd = decodeXorMask(details.data);
  if (pwd === null) return null;
  const res = await tryAuth(ns, hostname, pwd);
  return res.success ? pwd : null;
}

export function parseBaseNNumberString(numberString, base) {
  let result = 0;
  let digit = numberString.split(".")[0].length - 1;
  for (let i = 0; i < numberString.length; i++) {
    const ch = numberString[i];
    if (ch === ".") continue;
    result += BASE_CHARS.indexOf(ch) * base ** digit;
    digit -= 1;
  }
  return result;
}

async function solveConvertToBase10(ns, hostname, details) {
  const parts = String(details.data || "").split(",");
  if (parts.length < 2) return null;
  const base = parseFloat(parts[0]);
  const encoded = parts[1].trim();
  if (!Number.isFinite(base) || !encoded) return null;

  const value = parseBaseNNumberString(encoded, base);
  const rounded = String(Math.round(value));
  let res = await tryAuth(ns, hostname, rounded);
  if (res.success) return rounded;

  const exact = String(value);
  if (exact !== rounded) {
    res = await tryAuth(ns, hostname, exact);
    if (res.success) return exact;
  }
  return null;
}

export function cleanArithmeticExpression(expression) {
  return String(expression || "")
    .replaceAll("ҳ", "*")
    .replaceAll("÷", "/")
    .replaceAll("➕", "+")
    .replaceAll("➖", "-")
    .replaceAll("ns.exit(),", "")
    .split(",")[0];
}

export function parseSimpleArithmeticExpression(expression) {
  const tokens = cleanArithmeticExpression(expression).split("");

  let currentDepth = 0;
  const depth = tokens.map((token) => {
    if (token === "(") {
      currentDepth += 1;
    } else if (token === ")") {
      currentDepth -= 1;
      return currentDepth + 1;
    }
    return currentDepth;
  });

  const depth1Start = depth.indexOf(1);
  const firstZeroAfter = depth.indexOf(0, depth1Start);
  const depth1End = firstZeroAfter === -1 ? depth.length - 1 : firstZeroAfter - 1;
  if (depth1Start !== -1) {
    const subExpr = tokens.slice(depth1Start + 1, depth1End).join("");
    const result = parseSimpleArithmeticExpression(subExpr);
    tokens.splice(depth1Start, depth1End - depth1Start + 1, result.toString());
    return parseSimpleArithmeticExpression(tokens.join(""));
  }

  let remaining = tokens.join("");

  const mulDivRegex = /(-?\d*\.?\d+) *([*/]) *(-?\d*\.?\d+)/;
  let match = remaining.match(mulDivRegex);
  while (match) {
    const [, left, op, right] = match;
    const result = op === "*" ? parseFloat(left) * parseFloat(right) : parseFloat(left) / parseFloat(right);
    const resultStr = Math.abs(result) < 0.000001 ? result.toFixed(20) : result.toString();
    remaining = remaining.replace(match[0], resultStr);
    match = remaining.match(mulDivRegex);
  }

  const addSubRegex = /(-?\d*\.?\d+) *([+-]) *(-?\d*\.?\d+)/;
  match = remaining.match(addSubRegex);
  while (match) {
    const [, left, op, right] = match;
    const result = op === "+" ? parseFloat(left) + parseFloat(right) : parseFloat(left) - parseFloat(right);
    remaining = remaining.replace(match[0], result.toString());
    match = remaining.match(addSubRegex);
  }

  const [, leftover] = remaining.match(/(-?\d*\.?\d+)/) ?? ["", ""];
  return parseFloat(leftover);
}

async function solveArithmeticExpression(ns, hostname, details) {
  if (!details.data) return null;
  const result = parseSimpleArithmeticExpression(details.data);
  if (!Number.isFinite(result)) return null;
  const pwd = String(result);
  const res = await tryAuth(ns, hostname, pwd);
  return res.success ? pwd : null;
}

// ============================================================================
// Exact Dictionary Solvers
// ============================================================================

async function solveDictionary(ns, hostname, details, dictionary) {
  const candidates = dictionary.filter((word) => {
    if (details.passwordLength >= 0 && word.length !== details.passwordLength) return false;
    if (details.passwordFormat && getPasswordType(word) !== details.passwordFormat) return false;
    return true;
  });

  for (const pwd of candidates) {
    const res = await tryAuth(ns, hostname, pwd);
    if (res.success) return pwd;
    if (isFatalAuthCode(res.code)) return null;
  }
  return null;
}

// ============================================================================
// Interactive Heartbleed Solvers
// ============================================================================

async function solveGuessNumber(ns, hostname, details) {
  const len = details.passwordLength;
  let low = len <= 1 ? 0 : 10 ** (len - 1);
  let high = 10 ** len - 1;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const pwd = String(mid);
    const step = await authAndBleed(ns, hostname, pwd);
    if (step.success) return pwd;
    if (step.aborted || !step.log) return null;

    if (step.log.data === "Higher") {
      low = mid + 1;
    } else if (step.log.data === "Lower") {
      high = mid - 1;
    } else {
      return null;
    }
  }
  return null;
}

export function romanNumeralDecoder(input) {
  const str = String(input || "").trim();
  if (str.toLowerCase() === "nulla") return 0;
  const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  let prev = 0;
  for (let i = str.length - 1; i >= 0; i--) {
    const val = map[str[i].toUpperCase()] || 0;
    if (val < prev) total -= val;
    else total += val;
    prev = val;
  }
  return total;
}

async function solveRomanNumeral(ns, hostname, details) {
  const data = String(details.data || "").trim();
  if (!data) return null;

  // Low difficulty: direct single Roman numeral (1-shot, no Heartbleed)
  if (!data.includes(",")) {
    const pwd = String(romanNumeralDecoder(data));
    const res = await tryAuth(ns, hostname, pwd);
    return res.success ? pwd : null;
  }

  // Higher difficulty: range "minRoman,maxRoman" -> binary search
  const [minRoman, maxRoman] = data.split(",");
  let low = romanNumeralDecoder(minRoman);
  let high = romanNumeralDecoder(maxRoman);

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const pwd = String(mid);
    const step = await authAndBleed(ns, hostname, pwd);
    if (step.success) return pwd;
    if (step.aborted || !step.log) return null;

    if (step.log.data === "PARUM BREVIS") {
      low = mid + 1;
    } else if (step.log.data === "ALTUS NIMIS") {
      high = mid - 1;
    } else {
      return null;
    }
  }
  return null;
}

async function solveYesnt(ns, hostname, details) {
  const len = details.passwordLength;
  const charset = getCharset(details);
  const known = Array(len).fill(null);

  for (const ch of charset) {
    const guess = known.map((k) => (k !== null ? k : ch)).join("");
    const step = await authAndBleed(ns, hostname, guess);
    if (step.success) return guess;
    if (step.aborted || !step.log?.data) return null;

    const feedback = String(step.log.data).split(",");
    for (let i = 0; i < len; i++) {
      if (feedback[i] === "yes") {
        known[i] = guess[i];
      }
    }
    if (known.every((k) => k !== null)) {
      const finalPwd = known.join("");
      const res = await tryAuth(ns, hostname, finalPwd);
      return res.success ? finalPwd : null;
    }
  }
  return null;
}

async function solveTimingAttack(ns, hostname, details) {
  const len = details.passwordLength;
  const charset = getCharset(details);
  const isNumeric = details.passwordFormat === "numeric";
  let prefix = "";

  for (let pos = 0; pos < len; pos++) {
    let matched = false;
    for (const ch of charset) {
      if (isNumeric && len > 1 && pos === 0 && ch === "0") continue;
      const guess = prefix + ch + "0".repeat(len - pos - 1);
      const step = await authAndBleed(ns, hostname, guess);
      if (step.success) return guess;
      if (step.aborted || !step.log?.message) return null;

      const m = step.log.message.match(/\((\d+)\)/);
      if (m && Number(m[1]) > pos) {
        prefix += ch;
        matched = true;
        break;
      }
    }
    if (!matched) return null;
  }
  return null;
}

async function solveExactCountModel(ns, hostname, details, parseExactCount) {
  const len = details.passwordLength;
  const charset = getCharset(details);
  const counts = new Map();
  let totalFound = 0;
  let dummy = null;

  // Phase 1: determine exact character frequencies and a 0-count dummy char
  for (const ch of charset) {
    if (totalFound >= len && dummy !== null) break;
    const guess = ch.repeat(len);
    const step = await authAndBleed(ns, hostname, guess);
    if (step.success) return guess;
    if (step.aborted || !step.log?.data) return null;

    const exact = parseExactCount(step.log.data);
    if (exact > 0) {
      counts.set(ch, exact);
      totalFound += exact;
    } else if (dummy === null) {
      dummy = ch;
    }
  }

  if (totalFound !== len) return null;

  // If every char in charset appeared (impossible unless len >= charset.length), fallback
  if (dummy === null) dummy = "~";

  // Phase 2: place each character using dummy padding
  const known = Array(len).fill(null);
  const remaining = new Map(counts);

  for (let pos = 0; pos < len; pos++) {
    const activeChars = [...remaining.entries()].filter(([, cnt]) => cnt > 0).map(([c]) => c);
    if (activeChars.length === 1) {
      known[pos] = activeChars[0];
      remaining.set(activeChars[0], remaining.get(activeChars[0]) - 1);
      continue;
    }

    let placed = false;
    for (let idx = 0; idx < activeChars.length; idx++) {
      const ch = activeChars[idx];
      if (idx === activeChars.length - 1) {
        // Last remaining candidate by elimination
        known[pos] = ch;
        remaining.set(ch, remaining.get(ch) - 1);
        placed = true;
        break;
      }

      const arr = Array(len).fill(dummy);
      arr[pos] = ch;
      const guess = arr.join("");
      const step = await authAndBleed(ns, hostname, guess);
      if (step.success) return guess;
      if (step.aborted || !step.log?.data) return null;

      if (parseExactCount(step.log.data) >= 1) {
        known[pos] = ch;
        remaining.set(ch, remaining.get(ch) - 1);
        placed = true;
        break;
      }
    }
    if (!placed) return null;
  }

  const finalPwd = known.join("");
  const res = await tryAuth(ns, hostname, finalPwd);
  return res.success ? finalPwd : null;
}

async function solveSpiceLevel(ns, hostname, details) {
  return solveExactCountModel(ns, hostname, details, (data) => (String(data).match(/🌶️/g) || []).length);
}

async function solveMastermind(ns, hostname, details) {
  return solveExactCountModel(ns, hostname, details, (data) => Number(String(data).split(",")[0]) || 0);
}

function uniquePermutations(sortedStr) {
  const chars = sortedStr.split("");
  const results = [];
  const used = Array(chars.length).fill(false);
  const current = [];

  function backtrack() {
    if (current.length === chars.length) {
      const s = current.join("");
      if (s.length <= 1 || s[0] !== "0") results.push(s);
      return;
    }
    for (let i = 0; i < chars.length; i++) {
      if (used[i]) continue;
      if (i > 0 && chars[i] === chars[i - 1] && !used[i - 1]) continue;
      used[i] = true;
      current.push(chars[i]);
      backtrack();
      current.pop();
      used[i] = false;
    }
  }
  backtrack();
  return results;
}

async function solveSortedEchoVuln(ns, hostname, details) {
  const sorted = String(details.data || "").trim();
  if (!sorted) return null;

  // Short passwords (< 5 digits): no RMSD feedback, at most 24 permutations
  if (sorted.length < 5) {
    for (const pwd of uniquePermutations(sorted)) {
      const res = await tryAuth(ns, hostname, pwd);
      if (res.success) return pwd;
      if (isFatalAuthCode(res.code)) return null;
    }
    return null;
  }

  // Length >= 5: 2-opt coordinate descent on RMS Deviation (no local minima by Rearrangement Inequality)
  const arr = sorted.split("");
  if (arr[0] === "0") {
    const nonZeroIdx = arr.findIndex((c) => c !== "0");
    if (nonZeroIdx > 0) [arr[0], arr[nonZeroIdx]] = [arr[nonZeroIdx], arr[0]];
  }

  const parseRmsd = (data) => {
    const m = String(data || "").match(/RMS Deviation:([0-9.]+)/);
    return m ? parseFloat(m[1]) : Infinity;
  };

  let init = await authAndBleed(ns, hostname, arr.join(""));
  if (init.success) return arr.join("");
  if (init.aborted || !init.log?.data) return null;
  let bestRmsd = parseRmsd(init.log.data);

  for (let pass = 0; pass < arr.length * 2; pass++) {
    let improved = false;
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[i] === arr[j]) continue;
        if (i === 0 && arr[j] === "0") continue;

        [arr[i], arr[j]] = [arr[j], arr[i]];
        const guess = arr.join("");
        const step = await authAndBleed(ns, hostname, guess);
        if (step.success) return guess;
        if (step.aborted || !step.log?.data) return null;

        const rmsd = parseRmsd(step.log.data);
        if (rmsd < bestRmsd) {
          bestRmsd = rmsd;
          improved = true;
        } else {
          // Revert swap
          [arr[i], arr[j]] = [arr[j], arr[i]];
        }
      }
    }
    if (!improved) break;
  }
  return null;
}

async function solveDivisibilityTest(ns, hostname, details) {
  let product = 1n;
  const maxSafe = BigInt(Number.MAX_SAFE_INTEGER);

  const testDivisor = async (divisorBigInt) => {
    const guess = divisorBigInt.toString();
    const step = await authAndBleed(ns, hostname, guess);
    if (step.success) return { solved: guess };
    if (step.aborted || !step.log) return { aborted: true };
    return { divisible: step.log.data === "true" };
  };

  for (const p of SMALL_PRIMES) {
    const bp = BigInt(p);
    while (product * bp <= maxSafe) {
      const r = await testDivisor(product * bp);
      if (r.solved) return r.solved;
      if (r.aborted) return null;
      if (r.divisible) {
        product *= bp;
      } else {
        break;
      }
    }
  }

  if (details.difficulty > 12) {
    const neededLarge = details.difficulty > 24 ? 2 : 1;
    let foundLarge = 0;

    for (const p of LARGE_PRIMES) {
      const bp = BigInt(p);
      while (foundLarge < neededLarge && product * bp <= maxSafe) {
        const r = await testDivisor(product * bp);
        if (r.solved) return r.solved;
        if (r.aborted) return null;
        if (r.divisible) {
          product *= bp;
          foundLarge++;
        } else {
          break;
        }
      }
      if (foundLarge >= neededLarge) break;
    }
  }

  const finalPwd = product.toString();
  const res = await tryAuth(ns, hostname, finalPwd);
  return res.success ? finalPwd : null;
}

function modInverse(a, m) {
  let [oldR, r] = [a, m];
  let [oldS, s] = [1n, 0n];
  while (r !== 0n) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  return ((oldS % m) + m) % m;
}

export function solveCRT(remainders, moduli) {
  let M = 1n;
  for (const m of moduli) M *= BigInt(m);
  let total = 0n;
  for (let i = 0; i < moduli.length; i++) {
    const mi = BigInt(moduli[i]);
    const ri = BigInt(remainders[i]);
    const Mi = M / mi;
    total = (total + ri * Mi * modInverse(Mi % mi, mi)) % M;
  }
  return total;
}

async function solveTripleModulo(ns, hostname, details) {
  // For any input n <= 32, ((n - 1) % 32) + 1 === n, so tripleModulo returns (password % n) directly.
  const targetBound = 10n ** BigInt(details.passwordLength);
  const moduli = [];
  const remainders = [];
  let prod = 1n;

  for (const m of CRT_MODULI) {
    const step = await authAndBleed(ns, hostname, String(m));
    if (step.success) return String(m);
    if (step.aborted || !step.log?.data) return null;

    const rem = Number(step.log.data);
    if (!Number.isInteger(rem)) return null;
    moduli.push(m);
    remainders.push(rem);
    prod *= BigInt(m);
    if (prod > targetBound) break;
  }

  const pwd = solveCRT(remainders, moduli).toString();
  const res = await tryAuth(ns, hostname, pwd);
  return res.success ? pwd : null;
}

async function solveKingOfTheHill(ns, hostname, details) {
  const len = details.passwordLength;
  const low = len <= 1 ? 0 : 10 ** (len - 1);
  const high = 10 ** len - 1;
  const width = 10 ** Math.max(len - 2, 0) + 1;

  if (len <= 1) {
    for (let x = low; x <= high; x++) {
      const res = await tryAuth(ns, hostname, String(x));
      if (res.success) return String(x);
      if (isFatalAuthCode(res.code)) return null;
    }
    return null;
  }

  const probe = async (x) => {
    const clamped = Math.max(low, Math.min(high, Math.round(x)));
    const pwd = String(clamped);
    const step = await authAndBleed(ns, hostname, pwd);
    if (step.success) return { solved: pwd };
    if (step.aborted || !step.log?.data) return { aborted: true };
    return { x: clamped, alt: parseFloat(step.log.data) };
  };

  // Coarse scan every 1.5 * width (~60 points) to locate the main hill
  const stepSize = Math.max(1, Math.floor(width * 1.5));
  let bestX = low;
  let bestAlt = -1;

  for (let x = low; x <= high; x += stepSize) {
    const r = await probe(x);
    if (r.solved) return r.solved;
    if (r.aborted) return null;
    if (r.alt > bestAlt) {
      bestAlt = r.alt;
      bestX = r.x;
    }
    // High enough that we are definitely on the 10,000m main peak (side hills max ~7530m)
    if (bestAlt > 8000) break;
  }

  // Golden-section refinement around bestX until inside the 3% main-hill-only zone
  let left = Math.max(low, bestX - stepSize);
  let right = Math.min(high, bestX + stepSize);
  const phi = (Math.sqrt(5) - 1) / 2;

  for (let iter = 0; iter < 30 && right - left > 2 && bestAlt <= 8500; iter++) {
    const x1 = Math.round(right - phi * (right - left));
    const x2 = Math.round(left + phi * (right - left));
    const r1 = await probe(x1);
    if (r1.solved) return r1.solved;
    if (r1.aborted) return null;
    const r2 = await probe(x2);
    if (r2.solved) return r2.solved;
    if (r2.aborted) return null;

    if (r1.alt > bestAlt) {
      bestAlt = r1.alt;
      bestX = r1.x;
    }
    if (r2.alt > bestAlt) {
      bestAlt = r2.alt;
      bestX = r2.x;
    }
    if (r1.alt < r2.alt) left = x1;
    else right = x2;
  }

  // Direct Gaussian inversion: altitude = 10000 * exp(-((x - p) / width)^2)
  if (bestAlt > 0 && bestAlt < 10000) {
    const delta = width * Math.sqrt(-Math.log(bestAlt / 10000));
    for (const base of [Math.round(bestX + delta), Math.round(bestX - delta)]) {
      for (const offset of [0, 1, -1, 2, -2]) {
        const cand = Math.max(low, Math.min(high, base + offset));
        const res = await tryAuth(ns, hostname, String(cand));
        if (res.success) return String(cand);
        if (isFatalAuthCode(res.code)) return null;
      }
    }
  }
  return null;
}

export function findCommonSubstringsOfLength(packets, len) {
  if (!packets.length || len <= 0) return [];
  const first = packets[0];
  let candidates = new Set();
  for (let i = 0; i <= first.length - len; i++) {
    candidates.add(first.slice(i, i + len));
  }
  for (let p = 1; p < packets.length; p++) {
    const next = new Set();
    const pkt = packets[p];
    for (const sub of candidates) {
      if (pkt.includes(sub)) next.add(sub);
    }
    candidates = next;
    if (candidates.size <= 1) break;
  }
  return [...candidates];
}

async function solvePacketSniffer(ns, hostname, details) {
  const len = details.passwordLength;
  const packets = [];

  for (let round = 0; round < 4; round++) {
    const step = await authAndBleed(ns, hostname, "sniff");
    if (step.success) return "sniff";
    if (step.aborted) return null;

    // Check noise logs for direct passcode leaks
    for (const raw of step.rawLogs) {
      const m1 = raw.match(/Logging in with passcode: (\S+) \.\.\./);
      if (m1 && m1[1].length === len) {
        const res = await tryAuth(ns, hostname, m1[1]);
        if (res.success) return m1[1];
        if (isFatalAuthCode(res.code)) return null;
      }
      const prefix = `${hostname}:`;
      const idx = raw.indexOf(prefix);
      if (idx !== -1) {
        const cand = raw.slice(idx + prefix.length, idx + prefix.length + len);
        if (cand.length === len) {
          const res = await tryAuth(ns, hostname, cand);
          if (res.success) return cand;
          if (isFatalAuthCode(res.code)) return null;
        }
      }
    }

    const pkt = step.log?.data;
    if (typeof pkt !== "string" || !pkt) continue;

    // For difficulty <= 16, packet contains ` ${hostname}:${password} `
    const marker = `${hostname}:`;
    const mIdx = pkt.indexOf(marker);
    if (mIdx !== -1) {
      const cand = pkt.slice(mIdx + marker.length, mIdx + marker.length + len);
      if (cand.length === len) {
        const res = await tryAuth(ns, hostname, cand);
        if (res.success) return cand;
        if (isFatalAuthCode(res.code)) return null;
      }
    }

    packets.push(pkt);
    if (packets.length >= 2) {
      const common = findCommonSubstringsOfLength(packets, len);
      if (common.length > 0 && common.length <= 5) {
        for (const cand of common) {
          const res = await tryAuth(ns, hostname, cand);
          if (res.success) return cand;
          if (isFatalAuthCode(res.code)) return null;
        }
      }
    }
  }
  return null;
}

// ============================================================================
// Automated Labyrinth Solver (DFS with backtracking via ns.dnet.labreport)
// ============================================================================

async function solveLabyrinth(ns, hostname, quiet = false) {
  const visited = new Set();
  const backtrack = [];
  const dirs = [
    { key: "north", cmd: "n", rev: "s", dx: 0, dy: -2 },
    { key: "east", cmd: "e", rev: "w", dx: 2, dy: 0 },
    { key: "south", cmd: "s", rev: "n", dx: 0, dy: 2 },
    { key: "west", cmd: "w", rev: "e", dx: -2, dy: 0 },
  ];

  while (true) {
    const report = await ns.dnet.labreport();
    if (!report || !report.success || !report.coords) {
      return null;
    }

    const [x, y] = report.coords;
    visited.add(`${x},${y}`);

    let chosen = null;
    for (const d of dirs) {
      if (report[d.key] && !visited.has(`${x + d.dx},${y + d.dy}`)) {
        chosen = d;
        break;
      }
    }

    let moveCmd = null;
    let isBacktrack = false;
    if (chosen) {
      moveCmd = chosen.cmd;
    } else if (backtrack.length > 0) {
      moveCmd = backtrack.pop();
      isBacktrack = true;
    } else {
      return null;
    }

    const res = await tryAuth(ns, hostname, moveCmd);
    if (res.success) {
      if (!quiet) ns.tprint(`Lab Labyrinth solved on ${hostname}!`);
      return res.data ?? "";
    }
    if (isFatalAuthCode(res.code)) {
      return null;
    }

    if (!isBacktrack && chosen) {
      backtrack.push(chosen.rev);
    }
  }
}
