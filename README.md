# Sightline — On-Chain Intel & Bounty Exchange for Gno.land

**Think of Sightline as Truecaller + Arkham Intel Exchange for the Gno.land blockchain.**

On a blockchain, every wallet, validator, DAO, and scammer looks like a random string such as `g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48`. Sightline turns raw `g1...` addresses into human-readable identities with **reputation-weighted trust scores**, **deadline-protected `GNOT` investigation bounties**, and a **zero-backend live transaction radar** — running on-chain on the **Onyx testnet (`onyx-1`)**.

---

## Live Links

- **Live Web App (Radar & Bounty Exchange):** https://h30h30.github.io/sightline/
- **Direct Risk Profile Deep Link (`test1`):** https://h30h30.github.io/sightline/?addr=g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5
- **Sightline v3 Realm (`gnoweb`):** https://onyx.testnets.gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline_v3
- **On-Chain SVG Library (`svgkit`):** `gno.land/p/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/svgkit`
- **Demo Video:** _Link to be added before final submission_

---

## For Judges: 2-Minute Tour

1. **Explore the Live Web App:** Open [h30h30.github.io/sightline](https://h30h30.github.io/sightline/). It streams live `onyx-1` blocks, transactions, and validator data directly from the browser (no backend server) and overlays Sightline identities, trust scores, and risk alerts.
2. **Test a High-Risk Deep Link:** Open [`?addr=g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5`](https://h30h30.github.io/sightline/?addr=g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5) to inspect the publicly compromised Gno `test1` dev key, flagged as **`High Risk`** with weighted risk flags and community intel notes.
3. **Inspect Live On-Chain Bounties & Payouts:** Open the [Sightline v3 `gnoweb` dashboard](https://onyx.testnets.gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline_v3) (deployed at block `#1601958`) to view **Bounty #1** (a completed `1 GNOT` on-chain escrow payout on Validator #5) and **Bounty #2** (an active `0.5 GNOT` open bounty with a `100,000`-block deadline on Validator #6).
   > **Transparency Note on Seed Data:** To demonstrate the full multi-wallet bounty payout and weighted-voting lifecycle live on `onyx-1`, Bounty #1 was seeded using a **secondary demo wallet controlled by the builder** (`g1nstzuk48pw5ha8p3l8tywl9yg46ez96a0ls9nk`) alongside 7 real `onyx-1` addresses (5 active RPC-verified validators, the builder wallet, and `test1`). This is demonstration data, not organic third-party usage.
4. **Review On-Chain Composability:** Inspect [`gno/r/sightline_guard_demo/guard.gno`](./gno/r/sightline_guard_demo/guard.gno) to see how downstream Gno realms import `r/sightline_v3` and block `High Risk` callers on both `unsafe.OriginCaller()` and `runtime.PreviousRealm().Address()`.
5. **Run the Unit Test Suite:** Execute `gno test -v ./gno/r/sightline_v3` to verify all **7 unit tests** covering label auth, weighted voting (`1x`–`4x`), bounty escrow payout, deadline expiry refunds, and rendering/JSON endpoints.

---

## Core Architecture & Features

### 1. Reputation-Weighted Address Registry (`gno/r/sightline_v3/registry.gno`)

- **Author-Protected Labeling:** Register and update identities across 8 categories (`Faucet`, `Validator`, `Builder`, `DAO`, `DEX`, `Bot`, `Risk`, `Other`) plus block-stamped `IntelNote` reports.
- **Sybil-Mitigating Weighted Voting (`VoteWeight`):** Each address may vote (`Endorse` or `Flag`) at most once per target. Voting power scales with on-chain Analyst Tier to raise the cost of fresh-account spam:
  - **Scout (`0–9` pts):** `1x` weight (`+1` endorse / `-2` flag)
  - **Investigator (`10–24` pts):** `2x` weight (`+2` endorse / `-4` flag)
  - **Senior Analyst (`25–59` pts):** `3x` weight (`+3` endorse / `-6` flag)
  - **Lead Sleuth (`60+` pts):** `4x` weight (`+4` endorse / `-8` flag)
- **Top Analysts Leaderboard:** Tracks points (`+10` label, `+5` endorsement received, `+3` intel note, `+25` bounty win), tier, vote power, and `GNOT` earned.

### 2. Deadline-Protected On-Chain Bounty Escrow (`gno/r/sightline_v3/bounty.gno`)

- **Non-Custodial On-Chain Escrow:** `PostBounty` locks `ugnot` (minimum `0.1 GNOT`) directly inside the `r/sightline_v3` realm along with a `durationBlocks` parameter (default `100,000` blocks, max `5,000,000`).
- **Automated Payout & Label Publishing:** Analysts submit evidence via `SubmitBountyIntel`. When the creator calls `ApproveBounty`, the realm automatically transfers the escrowed `ugnot` to the winning hunter and publishes the label to the registry.
- **Anti-Lockup Expiry Refunds:** Once `DeadlineBlock` passes, late submissions are rejected and the creator can reclaim the full `ugnot` deposit via `CancelBounty` even if low-quality or spam submissions exist.

### 3. Composable On-Chain API & Reference Guard (`gno/r/sightline_guard_demo/guard.gno`)

Other Gno realms can query `IsRegistered`, `GetCategory`, `TrustScore`, `TrustStatus`, `IsRisky`, `AnalystPoints`, and `VoteWeight` directly on-chain. To prevent a flagged user from bypassing the guard through an intermediary contract, the reference guard checks **both** the transaction origin signer and the direct calling realm:

```go
package sightline_guard_demo

import (
	"chain/runtime"
	"chain/runtime/unsafe"

	"gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline_v3"
)

// assertSafeCaller checks both the direct caller realm/address and the original tx signer
// against Sightline v3 so a High Risk user cannot bypass the guard through a proxy realm.
func assertSafeCaller() (address, address) {
	origin := unsafe.OriginCaller()
	prev := runtime.PreviousRealm().Address()
	if sightline_v3.IsRisky(origin) {
		panic("blocked by Sightline: origin caller is flagged High Risk")
	}
	if prev.IsValid() && sightline_v3.IsRisky(prev) {
		panic("blocked by Sightline: previous realm/caller is flagged High Risk")
	}
	return origin, prev
}
```

### 4. Zero-Backend Live Onyx Radar (`docs/`)

- Connects directly from the browser to the Onyx RPC node and GraphQL indexer (`access-control-allow-origin: *`).
- Streams live transactions, decodes `MsgCall` / `BankMsgSend` / `MsgAddPackage`, highlights labeled/risky entities, and supports JSON/CSV registry export and shareable `?addr=g1...` deep links.
- Dual interaction model: 1-click signing via Adena Wallet or auto-generated copy-pasteable `gnokey` CLI commands.

---

## How Sightline Complements Block Explorers (e.g., Gnoscan)

| Question | Block Explorer (Gnoscan) | Sightline |
| --- | --- | --- |
| **Core Focus** | *"What happened?"* (blocks, tx hashes, gas, raw balances) | *"Who is behind this address, and is it safe?"* (identity, trust, risk alerts) |
| **Unknown Addresses** | Displays raw `g1...` strings | Lets anyone label addresses or fund `GNOT` bounties to investigate them |
| **Smart Contract Use** | Off-chain web UI only | **On-chain composable API** — other Gno realms call `IsRisky(addr)` and `VoteWeight(addr)` directly |

Every address and transaction in Sightline links directly to **Gnoscan** for deep transaction history inspection.

---

## Quick Start

### Option A: Interactive Web App (Adena Wallet)

1. Install the Adena Wallet browser extension and switch/add the Onyx Testnet (`onyx-1`) network (`https://rpc.onyx.testnets.gno.land:443`).
2. Fund your `g1...` address with testnet `ugnot` via the official Gno.land Onyx faucet.
3. Open [h30h30.github.io/sightline](https://h30h30.github.io/sightline/), click **Connect Wallet**, and label, endorse, flag, or post bounties in one click.

### Option B: Command Line (`gnokey`)

**1. Post an investigation bounty (`0.5 GNOT`, 100,000-block deadline):**

```bash
gnokey maketx call \
  -pkgpath "gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline_v3" \
  -func "PostBounty" \
  -send "500000ugnot" \
  -args "g1re5g2h0mzwg8keladjvqu75l7ee8c0a6qc985v" \
  -args "Verify operator identity and linked realms for this onyx-1 validator" \
  -args "100000" \
  -gas-fee 200000ugnot \
  -gas-wanted 10000000 \
  -broadcast \
  -chainid "onyx-1" \
  -remote "https://rpc.onyx.testnets.gno.land:443" \
  mywallet
```

**2. Query an address risk profile (read-only, no gas required):**

```bash
gnokey query vm/qeval \
  -remote "https://rpc.onyx.testnets.gno.land:443" \
  -data 'gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline_v3.GetLabelJSON("g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5")'
```

---

## Security Model & Known Limitations

Sightline v3 is an audited-by-tests testnet release with explicit trade-offs that downstream integrators should understand before mainnet deployment:

- **Sybil Mitigation vs. Full Sybil Resistance:** Tier-weighted voting (`1x`–`4x`) raises the cost of brand-new account spam, but it does not eliminate Sybil farming on its own. Because each new label currently grants `+10` points, a single actor could still submit 6 arbitrary labels (or use colluding wallets to cross-endorse) to reach 60 points (Lead Sleuth, `4x`).
- **Flag Griefing / False-Positive Blocking:** High-tier accounts carry `3x`–`4x` flag weight, meaning a single coordinated group could flag a legitimate address into High Risk (`IsRisky() == true`) without a cooldown or dispute-appeal window yet. Downstream realms using `IsRisky()` should treat it as a soft warning or combine it with their own allowlists until dispute resolution ships.
- **Creator-Arbitrated Bounty Payouts:** While `ugnot` funds are held in a non-custodial on-chain escrow (the Sightline developer cannot withdraw them), winner selection in `ApproveBounty` is currently controlled by the bounty creator rather than an independent oracle or DAO. A dishonest creator could decline to approve valid work and wait until `DeadlineBlock` to reclaim funds.
- **Demo Data Disclosure:** As noted in the 2-Minute Tour, the initial `onyx-1` state (including Bounty #1's `1 GNOT` payout and `3x`/`4x` votes) was populated using two builder-controlled testnet wallets to make all on-chain flows immediately verifiable.

---

## Roadmap & Path to Mainnet

- **Hardened Reputation Economics:** Award label points only after independent endorsement by another ranked analyst, cap unverified label points, and introduce time/stake decay for inactive tiers.
- **Dispute & Appeal Mechanism for `IsRisky()`:** Add stake-backed risk challenges, timelocked transitions into High Risk, and a community/DAO appeal path to neutralize false-flag griefing.
- **Arbitrated Bounties:** Optional third-party or council arbitration for high-value bounties so hunters are protected against creators stalling until expiry.
- **Ecosystem Integrations:** Browser/wallet risk-alert plugin (Adena integration) and standardized `p/` interface package for Gno mainnet DeFi/DAO realms.

---

## Repository Structure & Local Unit Tests

| Path | Description |
| --- | --- |
| `gno/r/sightline_v3/` | Production Onyx realm (`types.gno`, `registry.gno`, `bounty.gno`, `render.gno`, plus 7 unit tests in `sightline_test.gno` & `v3_test.gno`) |
| `gno/r/sightline_guard_demo/` | Reference downstream realm importing `r/sightline_v3` with dual-caller `IsRisky()` protection (`guard.gno`) |
| `gno/p/svgkit/` | Pure Gno on-chain SVG library for badges, sparklines, bar charts, and identicons |
| `docs/` | Zero-backend Live Onyx Radar & Bounty Exchange web app (GitHub Pages) |
| `gno/r/sightline/`, `gno/r/sightline_v2/` | Archived earlier iterations kept for history |

Run all 7 unit tests locally on Gno v0.9 (ensure `gno/p/svgkit` is available in your local Gno module cache if testing offline from Onyx):

```bash
gno test -v ./gno/r/sightline_v3
```

---

## Version History

- **v3 (`r/sightline_v3`, current):** Added tier-weighted voting (`1x`–`4x` via `VoteWeight`), bounty `DeadlineBlock` expiry & anti-lockup refunds, weighted JSON/`gnoweb` fields, reference guard realm (`sightline_guard_demo`), web app JSON/CSV export, and `?addr=` deep links.
- **v2 (`r/sightline_v2`):** Added on-chain `ugnot` bounty escrow, `IntelNote` reports, analyst leaderboard, trust trend sparklines, and the zero-backend live web radar.
- **v1 (`r/sightline`):** Initial on-chain address registry with `p/svgkit` badges and basic Endorse/Flag scoring.

---

## License

Released under the MIT License.