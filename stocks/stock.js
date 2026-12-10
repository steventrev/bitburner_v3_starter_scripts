/**
 * Bitburner v3 Starter Scripts
 * https://github.com/steventrev/bitburner_v3_starter_scripts
 */

// Standalone 4S TIX Stock Market trader (long-only, BN1-safe, Bitburner v3 native).
// Ranks bullish stocks by expected return (volatility * (forecast - 0.5)) and compounds each tick.
// Usage:
//   run stocks/stock.js                 -> trade continuously (keeps $10m cash reserve)
//   run stocks/stock.js --reserve=1e12  -> keep a custom cash reserve (e.g. $1t)
//   run stocks/stock.js --liquidate     -> stop any running stocks/stock.js and sell all positions

const COMMISSION = 100_000;
const DEFAULT_RESERVE = 10_000_000;
const MIN_BUY_SPEND = 5_000_000;
const BUY_FORECAST = 0.60;
const SELL_FORECAST = 0.50;

/** @param {NS} ns */
export async function main(ns) {
  ns.disableLog("ALL");

  if (!ns.stock.hasTixApiAccess()) {
    ns.tprint("ERROR: TIX API Access is required (buy at World Stock Exchange in Sector-12).");
    return;
  }

  if (ns.args.includes("--liquidate")) {
    liquidateAll(ns);
    return;
  }

  if (!ns.stock.has4SDataTixApi()) {
    ns.tprint("ERROR: 4S Market Data TIX API ($25b) is required (buy at World Stock Exchange in Sector-12).");
    return;
  }

  const reserveFlag = ns.args.find((a) => String(a).startsWith("--reserve="));
  const cashReserve = reserveFlag ? Math.max(0, Number(String(reserveFlag).split("=")[1]) || 0) : DEFAULT_RESERVE;

  const startValue = getPortfolioValue(ns);
  ns.tprint(
    `Started stocks/stock.js (4S long-only) | Reserve: $${ns.format.number(cashReserve, 1)} | Starting net worth: $${ns.format.number(startValue, 2)}. Run 'run stocks/stock.js --liquidate' to cash out.`
  );

  let realizedProfit = 0;

  while (true) {
    const symbols = ns.stock.getSymbols();

    // 1. Sell bearish positions first to free up capital
    for (const sym of symbols) {
      const [shares, avgPx] = ns.stock.getPosition(sym);
      if (shares <= 0) continue;

      const forecast = ns.stock.getForecast(sym);
      if (forecast < SELL_FORECAST) {
        const sellPrice = ns.stock.sellStock(sym, shares);
        if (sellPrice > 0) {
          const net = shares * (sellPrice - avgPx) - 2 * COMMISSION;
          realizedProfit += net;
          ns.print(
            `SELL ${sym.padEnd(5)} ${ns.format.number(shares, 1)} @ $${ns.format.number(sellPrice, 2)} (f=${forecast.toFixed(2)}, ${net >= 0 ? "+" : "-"}$${ns.format.number(Math.abs(net), 2)})`
          );
        }
      }
    }

    // 2. Rank bullish candidates by expected return per tick: volatility * (forecast - 0.5)
    const candidates = symbols
      .map((sym) => {
        const forecast = ns.stock.getForecast(sym);
        const vol = ns.stock.getVolatility(sym);
        return { sym, forecast, vol, score: vol * (forecast - 0.5) };
      })
      .filter((c) => c.forecast >= BUY_FORECAST)
      .sort((a, b) => b.score - a.score);

    // 3. Buy top-ranked stocks with available cash above reserve
    for (const c of candidates) {
      const cash = ns.getServerMoneyAvailable("home");
      const budget = cash - cashReserve - COMMISSION;
      if (budget < MIN_BUY_SPEND) break;

      const [owned] = ns.stock.getPosition(c.sym);
      const maxShares = ns.stock.getMaxShares(c.sym);
      const room = maxShares - owned;
      if (room <= 0) continue;

      const ask = ns.stock.getAskPrice(c.sym);
      const sharesToBuy = Math.min(room, Math.floor(budget / ask));
      if (sharesToBuy <= 0 || sharesToBuy * ask < MIN_BUY_SPEND) continue;

      const paid = ns.stock.buyStock(c.sym, sharesToBuy);
      if (paid > 0) {
        ns.print(
          `BUY  ${c.sym.padEnd(5)} ${ns.format.number(sharesToBuy, 1)} @ $${ns.format.number(paid, 2)} (f=${c.forecast.toFixed(2)}, v=${(c.vol * 100).toFixed(1)}%)`
        );
      }
    }

    const totalVal = getPortfolioValue(ns);
    const cash = ns.getServerMoneyAvailable("home");
    const equity = totalVal - cash;
    const totalGain = totalVal - startValue;
    let statsStock = "";
    try {
      const stockNet = ns.getMoneySources().sinceInstall.stock;
      statsStock = ` | Stats(stock): ${stockNet >= 0 ? "+" : "-"}$${ns.format.number(Math.abs(stockNet), 2)}`;
    } catch {}
    ns.print(
      `--- Cash: $${ns.format.number(cash, 2)} | Equity: $${ns.format.number(equity, 2)} | Total: $${ns.format.number(totalVal, 2)} (${totalGain >= 0 ? "+" : "-"}$${ns.format.number(Math.abs(totalGain), 2)}, realized: ${realizedProfit >= 0 ? "+" : "-"}$${ns.format.number(Math.abs(realizedProfit), 2)})${statsStock} ---`
    );

    await ns.stock.nextUpdate();
  }
}

function liquidateAll(ns) {
  const selfPid = ns.pid;
  for (const p of ns.ps("home")) {
    if (p.filename === ns.getScriptName() && p.pid !== selfPid) {
      ns.kill(p.pid);
    }
  }

  let soldPositions = 0;
  let totalProceeds = 0;
  let totalProfit = 0;

  for (const sym of ns.stock.getSymbols()) {
    const [shares, avgPx] = ns.stock.getPosition(sym);
    if (shares <= 0) continue;

    const sellPrice = ns.stock.sellStock(sym, shares);
    if (sellPrice > 0) {
      soldPositions++;
      totalProceeds += shares * sellPrice - COMMISSION;
      totalProfit += shares * (sellPrice - avgPx) - 2 * COMMISSION;
    }
  }

  ns.tprint(
    `Liquidated ${soldPositions} position(s) for $${ns.format.number(totalProceeds, 2)} (net ${totalProfit >= 0 ? "+" : "-"}$${ns.format.number(Math.abs(totalProfit), 2)}). Cash: $${ns.format.number(ns.getServerMoneyAvailable("home"), 2)}`
  );
}

function getPortfolioValue(ns) {
  let total = ns.getServerMoneyAvailable("home");
  for (const sym of ns.stock.getSymbols()) {
    const [shares] = ns.stock.getPosition(sym);
    if (shares > 0) {
      total += shares * ns.stock.getBidPrice(sym);
    }
  }
  return total;
}
