/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Downloads or updates all scripts in this repository onto home.
// First-time install in Bitburner terminal:
//   wget https://raw.githubusercontent.com/steventrev/bitburner_v3_starter_scripts/main/pull.js pull.js; run pull.js

const VERSION = "1.0.0";
const BASE_URL = "https://raw.githubusercontent.com/steventrev/bitburner_v3_starter_scripts/main/";

const FILES = [
  "pull.js",
  "start.js",
  "status.js",
  "eta.js",
  "path.js",
  "core/deploy.js",
  "core/EHT.js",
  "core/buyservers.js",
  "core/share.js",
  "core/xp.js",
  "batch/batch.js",
  "batch/h.js",
  "batch/w.js",
  "batch/g.js",
  "stocks/stock.js",
  "stocks/stock-pump.js",
  "darknet/DarkServer.js",
  "darknet/Darkweb.js",
  "darknet/setStasisLink.js",
  "bn2/gang.js",
];

/** @param {NS} ns */
export async function main(ns) {
  if (ns.args.includes("--clean")) {
    let removed = 0;
    for (const file of ns.ls("home", ".js")) {
      if (file === "pull.js") continue;
      if (ns.rm(file, "home")) removed++;
    }
    ns.tprint(`Removed ${removed} existing script(s) from home.`);
  }

  let ok = 0;
  let failed = 0;

  const cacheBust = `?t=${Date.now()}`;
  for (const file of FILES) {
    const success = await ns.wget(BASE_URL + file + cacheBust, file, "home");
    if (success) {
      ok++;
    } else {
      failed++;
      ns.tprint(`ERROR: Failed to download ${file}`);
    }
  }

  ns.tprint(`Done! Downloaded ${ok}/${FILES.length} scripts (v${VERSION})${failed > 0 ? ` (${failed} failed)` : ""}. Run 'run start.js' to begin.`);
}
