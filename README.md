# Sightline — On-Chain Address Intelligence & SVG Visualizer for Gno.land

Sightline is a decentralized address labeling registry and deterministic SVG visualization toolkit built in **Gno (v0.9)** for the **Onyx testnet** (`onyx-1`).

## Live Deployment (Onyx Testnet)
- **Registry Realm:** `gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/intel`
- **SVG Visualization Package:** `gno.land/p/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/svgkit`
- **Live gnoweb URL:** https://onyx.testnets.gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/intel

## Architecture
- **`gno/p/svgkit`**: Pure-integer, XSS-safe SVG generator producing deterministic 5x5 Identicons, horizontal Bar Charts, Sparklines, Status Badges, and `data:image/svg+xml;utf8` URIs for `gnoweb` Markdown rendering.
- **`gno/r/intel`**: AVL-backed on-chain registry supporting author-owned address labels, category tagging (`Faucet`, `Validator`, `Builder`, `DAO`, `DEX`, `Bot`, `Risk`, `Other`), one-vote-per-address `Endorse`/`Flag` reputation, live `ugnot` balance inspection, and RFC-8259 JSON RPC query endpoints (`GetLabelJSON`, `ListLabelsJSON`).

## Verification
All 11 unit tests pass via `gno test -v` (6 tests in `p/svgkit`, 5 tests in `r/intel`).
