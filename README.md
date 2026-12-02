# Sightline — On-Chain Address Intelligence & SVG Visualizer for Gno.land

Sightline is a decentralized address identity, trust scoring, and risk intelligence layer built in **Gno (v0.9)** for the **Onyx testnet** (`onyx-1`), paired with a reusable pure-Gno SVG visualization library (`p/svgkit`).

## Live Deployment (Onyx Testnet)
- **Live gnoweb Dashboard:** https://onyx.testnets.gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline
- **Sightline Realm:** `gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline`
- **SVG Visualization Package:** `gno.land/p/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/svgkit`

## What Sightline Solves
Block explorers show raw `g1...` addresses and transactions, but leave identity and risk assessment off-chain or centralized. Sightline turns address intelligence into an on-chain public good that both humans (via rich `gnoweb` dashboards) and other Gno realms (via composable Go/Gno imports) can rely on directly.

## Key Features
- **Interactive `gnoweb` Dashboard (`gno/r/sightline`)**: Live SVG summary badges, category breakdown bar chart, URL-driven category filters (`?cat=...`) and sorting (`Top Endorsed`, `Most Flagged`, `Latest`), plus a `Recent Intel Activity` feed.
- **Trust Scoring & Trend Sparklines**: Community `Endorse` (+1) and `Flag` (-2) voting with strict one-vote-per-caller enforcement, security status badges (`Verified`, `Neutral`, `Caution`, `High Risk`), and historical SVG `Sparkline` charts on every profile.
- **Community Intel Notes & Explorer Bridge**: Anyone can attach block-stamped notes (`AddIntelNote`) to registered entities, with live `ugnot` balance lookups and direct links to inspect raw history on Gnoscan.
- **On-Chain Composability**: Other realms (DEXs, DAOs, treasuries) can import Sightline and call `IsRisky(addr)`, `TrustScore(addr)`, `TrustStatus(addr)`, `GetCategory(addr)`, or `IsRegistered(addr)` directly on-chain.
- **Wallet & Indexer JSON Endpoints**: Manual RFC-8259 escaped `GetLabelJSON` and paginated `ListLabelsJSON` query helpers.
- **Reusable SVG Toolkit (`gno/p/svgkit`)**: Pure-integer, XSS-safe generator for deterministic 5x5 Identicons, Bar Charts, Sparklines, Status Badges, and `data:image/svg+xml;utf8` URIs.

## Verification
All 12 unit tests pass via `gno test -v` (6 tests in `p/svgkit`, 6 tests in `r/sightline`).
