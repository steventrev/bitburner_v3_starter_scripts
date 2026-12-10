# Stock Market Automation (4S Trader + Pipelined Pumper)

Standalone stock market trading and manipulation scripts. Never auto-launched by `start.js`.

## Requirements

- **TIX API Access** + **4S Market Data TIX API** (`$25b`, purchased at the World Stock Exchange in Sector-12)

## Commands

| Goal | Command |
| :--- | :--- |
| Start 4S trader (standalone, keeps `$10m` reserve) | `run stocks/stock.js` |
| Start trader with a custom cash reserve (e.g. `$1t`) | `run stocks/stock.js --reserve=1e12` |
| Start pipelined pumper (uses spare network RAM) | `run stocks/stock-pump.js` |
| Aggressive pumper (free `core/xp.js` RAM first) | `run start.js --reset --no-xp; run stocks/stock-pump.js --pipe=1000 --targets=8` |
| Pump a specific stock symbol | `run stocks/stock-pump.js --sym=ECP` |
| Monitor trader / pumper logs | `tail stocks/stock.js` / `tail stocks/stock-pump.js` *(include exact flags if passed)* |
| Stop pumper & cash out all shares | `kill stocks/stock-pump.js; run stocks/stock.js --liquidate` |

## How it works

### `stocks/stock.js [--reserve=N] [--liquidate]`
- Long-only 4S TIX trader (safe for BitNode 1 without shorting).
- Each market tick, sells positions whose forecast drops below `0.50`, ranks bullish candidates (`forecast >= 0.60`) by `volatility * (forecast - 0.5)`, and invests available cash above `--reserve`.
- Pass `--liquidate` to stop any running `stocks/stock.js` instance and sell all open positions.

### `stocks/stock-pump.js [--targets=N] [--pipe=ms] [--sym=SYM]`
- Companion to `stocks/stock.js` that uses spare rooted network RAM (reserving `64GB` on `home`) to pipeline synchronized `H(stock:false) -> W1 -> G(stock:true) -> W2` cycles onto your top owned stocks.
- Reuses `batch/h.js`, `batch/g.js`, and `batch/w.js` workers across the network.
- Growing with `{ stock: true }` pushes forecasts and prices upward on your owned holdings.
