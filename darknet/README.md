# Darknet Automation (Bitburner v3)

Standalone automation for Bitburner v3's Darknet mechanic. Never auto-launched by `start.js` — run it whenever you want to crawl and farm the Darknet.

## Requirements

- `DarkscapeNavigator.exe` (purchased via TOR router)

## Quick start

```text
run darknet/DarkServer.js
```

To suppress toast popups while running:

```text
run darknet/DarkServer.js --quiet
```

`darknet/DarkServer.js` checks that `DarkscapeNavigator.exe` is owned on `home`, loads any cached passwords from `DarkServer.txt`, and automatically launches `darknet/Darkweb.js` on `home` (forwarding `--quiet` if passed).

## Scripts

| File | Role |
| :--- | :--- |
| `darknet/DarkServer.js [--quiet]` | Central coordinator on `home`. Verifies `DarkscapeNavigator.exe`, launches `darknet/Darkweb.js`, caches server details & solved passwords in `DarkServer.txt` (via Ports 1 & 2), logs solve progress by `modelId`, and frees shallow stasis links. |
| `darknet/Darkweb.js [--quiet]` | Self-spreading crawler and puzzle solver covering all 25 Bitburner v3 Darknet models. Reallocates blocked RAM, opens `.cache` files, places stasis links on deepest servers, and runs `phishingAttack` for passive income. |
| `darknet/setStasisLink.js` | Minimal helper copied onto Darknet servers to set or clear stasis links with low RAM overhead. |
