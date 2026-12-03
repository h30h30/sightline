# Sightline — On-Chain Intel & Bounty Exchange for Gno.land

**Think of Sightline as Truecaller + Arkham Intel Exchange for the Gno.land blockchain.**

On a blockchain, every wallet, validator, DAO, and scammer looks like a random string such as `g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48`. Sightline turns raw `g1...` addresses into human-readable identities with community trust scores, crowd-funded `GNOT` investigation bounties, and a live transaction radar — all powered on-chain on the **Onyx testnet (`onyx-1`)**.

---

## Live Links

- **Live Web App (Radar & Bounty Exchange):** https://h30h30.github.io/sightline/
- **Sightline v2 Realm (`gnoweb`):** https://onyx.testnets.gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline_v2
- **Sightline v1 Registry (`gnoweb`):** https://onyx.testnets.gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline
- **On-Chain SVG Package (`svgkit`):** `gno.land/p/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/svgkit`

---

## How Sightline Complements Block Explorers (e.g., Gnoscan)

A block explorer and Sightline solve two different problems and work best together:

| Question | Block Explorer (Gnoscan) | Sightline |
| --- | --- | --- |
| **Core Focus** | *"What happened?"* (blocks, tx hashes, gas, raw balances) | *"Who is behind this address, and is it safe?"* (identity, trust, risk alerts) |
| **Unknown Addresses** | Displays raw `g1...` strings | Lets anyone label addresses or post `GNOT` bounties to investigate them |
| **Smart Contract Use** | Off-chain web UI only | **On-chain composable API** — other Gno realms can call `IsRisky(addr)` directly |

Every address and transaction in Sightline links directly to **Gnoscan** when you want to inspect deep transaction history.

---

## Real-World Examples

### Example 1: Spotting a Risky Address Before Sending Funds

Suppose you are about to interact with `g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5`.

1. Paste the address into the **Sightline Live Web App** search bar (or open its `gnoweb` profile).
2. Sightline immediately flags it as **`High Risk`** (`Public Dev Key (test1)`) along with community intel notes explaining that its mnemonic is publicly known in Gno docs.
3. You avoid sending real funds to a compromised address.

### Example 2: Crowdsourcing an Investigation with a `GNOT` Bounty

Suppose you see an active, unlabeled validator or whale on the **Live Onyx Radar** and want to know who operates it:

1. Click **Bounty** next to the address and lock a reward (e.g., `1 GNOT`) via `PostBounty`. The `ugnot` is held safely inside the `r/sightline_v2` realm escrow.
2. On-chain analysts investigate the address and submit their findings + evidence using `SubmitBountyIntel`.
3. Once you verify the best report, call `ApproveBounty`. The contract **automatically pays the escrowed `GNOT`** to the winning analyst, publishes the verified label to the registry, and awards leaderboard points (`+25` for winning a bounty).
4. If no one submits a report, you can call `CancelBounty` to get a full refund.

### Example 3: Protecting Another Gno Realm in 3 Lines of Code

Any DeFi pool, DAO, or faucet on Gno.land can import Sightline to block flagged addresses on-chain:

```go
import "gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline_v2"

func Deposit(cur realm) {
    caller := unsafe.OriginCaller()
    if sightline_v2.IsRisky(caller) {
        panic("blocked: address flagged as High Risk on Sightline")
    }
    // proceed safely...
}
```

---

## What's Inside This Repository

### 1. On-Chain Intel & Bounty Realm (`gno/r/sightline_v2/`)

- **Address Registry (`registry.gno`):** Author-protected labeling across 8 categories (Faucet, Validator, Builder, DAO, DEX, Bot, Risk, Other), one-vote-per-user Endorse (+1) / Flag (-2) trust scoring, trust trend sparklines, and block-stamped IntelNote reports.
- **Bounty Escrow (`bounty.gno`):** Trustless `ugnot` escrow (`PostBounty`, `SubmitBountyIntel`, `ApproveBounty`, `CancelBounty`).
- **Top Analysts Leaderboard:** Tracks contributor points (+10 label, +5 endorsement received, +3 intel note, +25 bounty win), tiers (Scout → Lead Sleuth), and total GNOT earned.
- **Composable & JSON APIs:** `IsRegistered`, `GetCategory`, `TrustScore`, `TrustStatus`, `IsRisky`, `AnalystPoints`, `GetLabelJSON`, `ListLabelsJSON`, `ListBountiesJSON`, `ListAnalystsJSON`, and `ListActivityJSON`.
- **Rich gnoweb UI (`render.gno`):** Server-rendered Markdown dashboard with inline SVG badges, category bar charts, identicons, and trust sparklines powered by `p/svgkit`.

### 2. Live Onyx Radar Web App (`docs/`)

- **Zero-Backend Architecture:** Connects directly from the browser to the Onyx RPC node and GraphQL indexer (`access-control-allow-origin: *`).
- **Live Transaction Radar:** Streams recent Onyx transactions, decodes called realm functions (`MsgCall`, `BankMsgSend`, `MsgAddPackage`), highlights known/risky entities, and provides 1-click + Label and Bounty actions.
- **Wallet + CLI Support:** Supports 1-click signing via Adena Wallet, and automatically generates copy-pasteable `gnokey` CLI commands for terminal users.

---

## Running Unit Tests Locally

All 5 unit tests (including label auth, trust scoring, bounty escrow payout, cancel refund, and rendering/JSON endpoints) pass on Gno v0.9:

```bash
gno test -v ./gno/r/sightline_v2
```