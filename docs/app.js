const CONFIG = {
  rpc: "https://rpc.onyx.testnets.gno.land",
  indexer: "https://indexer.onyx.testnets.gno.land/graphql/query",
  chainId: "onyx-1",
  pkgPath: "gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline_v3",
  gnowebBase: "https://onyx.testnets.gno.land/r/g12848hvh262qgmqtq9jp2sx3e82k2za4hzfpm48/sightline_v3",
  gnoscanAccount: "https://gnoscan.io/account/",
  gnoscanTx: "https://gnoscan.io/transactions/details?txhash=",
};

const CATEGORIES = ["Faucet", "Validator", "Builder", "DAO", "DEX", "Bot", "Risk", "Other"];
const CAT_COLORS = {
  Faucet: "#38bdf8",
  Validator: "#a78bfa",
  Builder: "#34d399",
  DAO: "#fbbf24",
  DEX: "#f472b6",
  Bot: "#94a3b8",
  Risk: "#ef4444",
  Other: "#64748b",
};

const STATE = {
  walletAddr: null,
  latestHeight: 0,
  labels: [],
  labelMap: new Map(),
  bounties: [],
  analysts: [],
  activity: [],
  validators: [],
  radarTxs: [],
  activeTab: "radar",
  catFilter: "",
  sortBy: "top",
  bountyFilter: "",
  autoRefresh: true,
  gqlOrderField: null,
  gqlOrderChecked: false,
};

function escHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function shortAddr(addr) {
  if (!addr || addr.length <= 16) return addr || "";
  return addr.slice(0, 10) + "..." + addr.slice(-6);
}

function formatGnot(ugnot) {
  const n = Number(ugnot || 0);
  const g = n / 1e6;
  return (Number.isInteger(g) ? g.toString() : g.toFixed(2).replace(/\.?0+$/, "")) + " GNOT";
}

function utf8ToB64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function b64ToUtf8(b64) {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function parseQevalString(raw) {
  const s = raw.trim();
  const start = s.indexOf('"');
  const end = s.lastIndexOf('"');
  if (start === -1 || end <= start) return "";
  return JSON.parse(s.slice(start, end + 1));
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove("show"), 3200);
}

function copyText(txt, label = "Copied to clipboard") {
  navigator.clipboard?.writeText(txt).then(() => showToast(label)).catch(() => showToast(txt));
}

function identiconSVG(seed, size = 20) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hue = Math.abs(h) % 360;
  const fg = `hsl(${hue}, 78%, 62%)`;
  const cell = size / 5;
  let rects = `<rect width="${size}" height="${size}" rx="${Math.round(size * 0.22)}" fill="#0b1220"/>`;
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      const bit = (h >>> ((y * 3 + x) % 31)) & 1;
      if (bit) {
        rects += `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}" fill="${fg}"/>`;
        if (x < 2) {
          rects += `<rect x="${(4 - x) * cell}" y="${y * cell}" width="${cell}" height="${cell}" fill="${fg}"/>`;
        }
      }
    }
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="border-radius:4px;flex-shrink:0">${rects}</svg>`;
}

function categoryBadge(cat) {
  const c = CAT_COLORS[cat] || "#64748b";
  return `<span class="badge" style="color:${c};background:${c}20;border-color:${c}55">${escHtml(cat)}</span>`;
}

function statusBadge(status) {
  const map = {
    Verified: "#22c55e",
    Neutral: "#94a3b8",
    Caution: "#f59e0b",
    "High Risk": "#ef4444",
    Open: "#fbbf24",
    Resolved: "#22c55e",
    Cancelled: "#64748b",
  };
  const c = map[status] || "#94a3b8";
  return `<span class="badge" style="color:${c};background:${c}1f;border-color:${c}55">${escHtml(status)}</span>`;
}

function addressChip(addr, showName = true) {
  const ent = STATE.labelMap.get(addr);
  const isRisk = ent && (ent.status === "High Risk" || ent.category === "Risk");
  const labelText = showName && ent ? `${escHtml(ent.name)}` : shortAddr(addr);
  const tag = ent ? ` ${categoryBadge(ent.category)}` : "";
  const riskIcon = isRisk ? "⚠️ " : "";
  return `<span class="addr-chip ${isRisk ? "risk" : ""}" onclick="inspectAddress('${escHtml(addr)}')" title="${escHtml(addr)}">
    ${identiconSVG(addr, 18)}
    <span>${riskIcon}${labelText}</span>
  </span>${tag}`;
}

async function abciQuery(path, dataStr = "") {
  const res = await fetch(CONFIG.rpc + "/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "abci_query",
      params: { path, data: dataStr ? utf8ToB64(dataStr) : "" },
    }),
  });
  const json = await res.json();
  const resp = json?.result?.response;
  const b64 = resp?.ResponseBase?.Data ?? resp?.value ?? null;
  if (!b64) return "";
  return b64ToUtf8(b64);
}

async function qevalJSON(expr) {
  const raw = await abciQuery("vm/qeval", `${CONFIG.pkgPath}.${expr}`);
  if (!raw) return null;
  const inner = parseQevalString(raw);
  return inner ? JSON.parse(inner) : null;
}

async function getUgnotBalance(addr) {
  try {
    const raw = await abciQuery(`bank/balances/${addr}`);
    const match = raw.match(/(\d+)ugnot/);
    return match ? Number(match[1]) : 0;
  } catch {
    return 0;
  }
}

async function fetchStatusAndValidators() {
  try {
    const [stRes, valRes] = await Promise.all([
      fetch(`${CONFIG.rpc}/status`).then((r) => r.json()),
      fetch(`${CONFIG.rpc}/validators`).then((r) => r.json()),
    ]);
    const h = Number(stRes?.result?.sync_info?.latest_block_height || 0);
    if (h > 0) STATE.latestHeight = h;
    const vals = valRes?.result?.validators || [];
    STATE.validators = vals
      .map((v) => ({
        address: v.address,
        votingPower: Number(v.voting_power || 0),
      }))
      .filter((v) => v.address && v.address.startsWith("g1"))
      .slice(0, 8);
  } catch (err) {
    console.warn("RPC status/validators error:", err);
  }
}

async function fetchRealmData() {
  const [labels, bounties, analysts, activity] = await Promise.all([
    qevalJSON("ListLabelsJSON(0,100)").catch(() => []),
    qevalJSON('ListBountiesJSON("",50)').catch(() => []),
    qevalJSON("ListAnalystsJSON(50)").catch(() => []),
    qevalJSON("ListActivityJSON(20)").catch(() => []),
  ]);

  STATE.labels = Array.isArray(labels) ? labels : [];
  STATE.labelMap = new Map(STATE.labels.map((e) => [e.address, e]));
  STATE.bounties = Array.isArray(bounties) ? bounties : [];
  STATE.analysts = Array.isArray(analysts) ? analysts : [];
  STATE.activity = Array.isArray(activity) ? activity : [];
}

async function detectIndexerOrder() {
  if (STATE.gqlOrderChecked) return;
  STATE.gqlOrderChecked = true;
  try {
    const res = await fetch(CONFIG.indexer, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: `{ __type(name: "TransactionOrder") { inputFields { name } } }`,
      }),
    }).then((r) => r.json());
    const fields = res?.data?.__type?.inputFields || [];
    if (fields.length > 0) {
      STATE.gqlOrderField = fields[0].name;
    }
  } catch (err) {
    console.warn("Indexer introspection skipped:", err);
  }
}

function decodeTxMetadata(tx) {
  const msgs = Array.isArray(tx.messages) ? tx.messages : [];
  const addrSet = new Set();
  const actions = [];

  for (const m of msgs) {
    const v = m?.value || {};
    const kind = v.__typename || "";
    if (kind === "BankMsgSend") {
      if (v.from_address) addrSet.add(v.from_address);
      if (v.to_address) addrSet.add(v.to_address);
      actions.push("GNOT Transfer");
    } else if (kind === "MsgCall") {
      if (v.caller) addrSet.add(v.caller);
      if (Array.isArray(v.args)) {
        for (const a of v.args) {
          if (typeof a === "string" && /^g1[a-z0-9]{38}$/.test(a)) addrSet.add(a);
        }
      }
      const pkg = v.pkg_path || "";
      const fn = v.func || "Call";
      if (pkg.includes("sightline")) {
        actions.push(`Sightline • ${fn}`);
      } else {
        const shortPkg = pkg.split("/").slice(-1)[0] || pkg;
        actions.push(`${shortPkg}.${fn}()`);
      }
    } else if (kind === "MsgAddPackage") {
      if (v.creator) addrSet.add(v.creator);
      actions.push("Deploy Package");
    } else if (kind === "MsgRun") {
      if (v.caller) addrSet.add(v.caller);
      actions.push("Run Gno Script");
    }
  }

  return {
    hash: tx.hash,
    height: tx.block_height,
    success: tx.success !== false,
    gasUsed: tx.gas_used || 0,
    action: actions[0] || "Transaction",
    addrs: Array.from(addrSet).filter((a) => a.startsWith("g1")).slice(0, 4),
  };
}

async function fetchLiveRadar() {
  await detectIndexerOrder();
  try {
    const orderArg = STATE.gqlOrderField ? `, order: { ${STATE.gqlOrderField}: DESC }` : "";
    const query = `{
      latestBlockHeight
      getTransactions(where: {}${orderArg}, limit: 15) {
        hash
        success
        block_height
        gas_used
        messages {
          value {
            __typename
            ... on BankMsgSend { from_address to_address }
            ... on MsgCall { caller pkg_path func args }
            ... on MsgAddPackage { creator }
            ... on MsgRun { caller }
          }
        }
      }
    }`;
    const res = await fetch(CONFIG.indexer, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    }).then((r) => r.json());

    if (res?.data?.latestBlockHeight) {
      STATE.latestHeight = Math.max(STATE.latestHeight, Number(res.data.latestBlockHeight));
    }
    const txs = res?.data?.getTransactions || [];
    if (txs.length > 0) {
      STATE.radarTxs = txs.map(decodeTxMetadata);
      document.getElementById("radarSourceTag").textContent = "Live Onyx Indexer";
      return;
    }
  } catch (err) {
    console.warn("Indexer tx fetch fallback:", err);
  }

  STATE.radarTxs = STATE.activity.map((ev) => ({
    hash: "",
    height: ev.blockHeight,
    success: true,
    gasUsed: 0,
    action: `${ev.kind}: ${ev.detail}`,
    addrs: Array.from(new Set([ev.target, ev.actor].filter(Boolean))),
  }));
  document.getElementById("radarSourceTag").textContent = "Sightline On-Chain Feed";
}

function renderAll() {
  renderHeaderAndKPIs();
  renderRadar();
  renderValidators();
  renderActivityFeed();
  renderBounties();
  renderRegistry();
  renderLeaderboard();
}

function renderHeaderAndKPIs() {
  document.getElementById("blockHeightText").textContent = STATE.latestHeight
    ? `onyx-1 • Block #${STATE.latestHeight.toLocaleString()}`
    : "onyx-1 • connected";

  const totalEndorse = STATE.labels.reduce((s, e) => s + (e.endorsements || 0), 0);
  const totalFlags = STATE.labels.reduce((s, e) => s + (e.flags || 0), 0);
  const riskCount = STATE.labels.filter((e) => e.status === "High Risk" || e.category === "Risk").length;
  const openBounties = STATE.bounties.filter((b) => b.status === "Open");
  const openPool = openBounties.reduce((s, b) => s + (b.amountUgnot || 0), 0);
  const totalPaid = STATE.analysts.reduce((s, a) => s + (a.ugnotEarned || 0), 0);

  document.getElementById("kpiLabeled").textContent = STATE.labels.length;
  document.getElementById("kpiVotes").textContent = `${totalEndorse} endorsements • ${totalFlags} risk flags`;
  document.getElementById("kpiBountyPool").textContent = formatGnot(openPool);
  document.getElementById("kpiBountyCount").textContent = `${openBounties.length} open / ${STATE.bounties.length} total cases`;
  document.getElementById("kpiRiskCount").textContent = riskCount;
  document.getElementById("kpiAnalysts").textContent = STATE.analysts.length;
  document.getElementById("kpiPaidTotal").textContent = `${formatGnot(totalPaid)} paid to hunters`;
}

function renderRadar() {
  const tbody = document.getElementById("radarTbody");
  if (!STATE.radarTxs.length) {
    tbody.innerHTML = `<tr><td colspan="4" class="empty">No recent transactions detected yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = STATE.radarTxs
    .map((tx) => {
      const unknownAddr = tx.addrs.find((a) => !STATE.labelMap.has(a));
      const chips = tx.addrs.length
        ? tx.addrs.map((a) => `<div style="margin:3px 0">${addressChip(a, true)}</div>`).join("")
        : `<span class="muted">System / No g1 address</span>`;

      const quickBtns = unknownAddr
        ? `<div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-sm btn-emerald" onclick="openRegisterModal('${escHtml(unknownAddr)}')">+ Label</button>
            <button class="btn btn-sm btn-amber" onclick="openPostBountyModal('${escHtml(unknownAddr)}')">Bounty</button>
           </div>`
        : tx.addrs[0]
          ? `<button class="btn btn-sm" onclick="inspectAddress('${escHtml(tx.addrs[0])}')">Inspect</button>`
          : "—";

      const txLink = tx.hash
        ? `<a href="${CONFIG.gnoscanTx}${encodeURIComponent(tx.hash)}&chainId=onyx-1" target="_blank" rel="noopener" class="mono" style="font-size:0.75rem">${escHtml(tx.hash.slice(0, 12))}... ↗</a>`
        : "";

      return `<tr>
        <td class="mono muted">#${tx.height || "—"}</td>
        <td>
          <div style="font-weight:600;font-size:0.84rem">${escHtml(tx.action)}</div>
          <div>${tx.success ? '<span style="color:var(--emerald);font-size:0.74rem">● Success</span>' : '<span style="color:var(--rose);font-size:0.74rem">● Failed</span>'} ${txLink}</div>
        </td>
        <td>${chips}</td>
        <td>${quickBtns}</td>
      </tr>`;
    })
    .join("");
}

function renderValidators() {
  const box = document.getElementById("validatorsBox");
  if (!STATE.validators.length) {
    box.innerHTML = `<div class="empty">Validator set unavailable.</div>`;
    return;
  }
  document.getElementById("valCountTag").textContent = `${STATE.validators.length} active`;
  box.innerHTML = STATE.validators
    .map((v) => {
      const ent = STATE.labelMap.get(v.address);
      const hasBounty = STATE.bounties.some((b) => b.target === v.address && b.status === "Open");
      let actionHtml = "";
      if (ent) {
        actionHtml = statusBadge(ent.status);
      } else if (hasBounty) {
        actionHtml = `<span class="badge" style="color:var(--amber);background:#fbbf2420;border-color:#fbbf2455">Bounty Open</span>`;
      } else {
        actionHtml = `<button class="btn btn-sm btn-amber" onclick="openPostBountyModal('${escHtml(v.address)}')">Post Bounty</button>`;
      }
      return `<div class="feed-item">
        <div class="feed-row">
          ${addressChip(v.address, true)}
          ${actionHtml}
        </div>
        <div class="muted" style="font-size:0.75rem">Voting Power: ${v.votingPower}</div>
      </div>`;
    })
    .join("");
}

function renderActivityFeed() {
  const box = document.getElementById("activityFeedBox");
  if (!STATE.activity.length) {
    box.innerHTML = `<div class="empty">No Sightline events recorded yet.</div>`;
    return;
  }
  box.innerHTML = STATE.activity
    .slice(0, 7)
    .map(
      (ev) => `<div class="feed-item">
        <div class="feed-row">
          <span class="badge" style="color:var(--cyan);background:#38bdf820;border-color:#38bdf844">${escHtml(ev.kind)}</span>
          <span class="mono muted" style="font-size:0.75rem">#${ev.blockHeight}</span>
        </div>
        <div style="font-size:0.84rem">${escHtml(ev.detail)}</div>
        <div class="muted" style="font-size:0.76rem">Target: <a href="javascript:void(0)" onclick="inspectAddress('${escHtml(ev.target)}')">${shortAddr(ev.target)}</a></div>
      </div>`
    )
    .join("");
}

function renderBounties() {
  const grid = document.getElementById("bountyGrid");
  const list = STATE.bounties.filter((b) => !STATE.bountyFilter || b.status === STATE.bountyFilter);
  if (!list.length) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1">No bounties match this filter. Be the first to post an investigation bounty!</div>`;
    return;
  }

  grid.innerHTML = list
    .map((b) => {
      const isCreator = STATE.walletAddr && STATE.walletAddr === b.creator;
      return `<div class="bounty-card">
        <div class="bounty-top">
          <div style="display:flex;align-items:center;gap:8px">
            <span class="mono" style="font-weight:700">Case #${b.id}</span>
            ${statusBadge(b.status)}
          </div>
          <div class="bounty-reward">${formatGnot(b.amountUgnot)}</div>
        </div>

        <div>${addressChip(b.target, true)}</div>
        <p class="bounty-prompt">${escHtml(b.prompt)}</p>

        <div class="bounty-meta">
          <span>Submissions: <strong>${b.submissionCount}</strong></span>
          <span>Posted by <a href="javascript:void(0)" onclick="inspectAddress('${escHtml(b.creator)}')">${shortAddr(b.creator)}</a></span>
          <span>Block #${b.createdBlock}${b.deadlineBlock ? ` • Expires #${b.deadlineBlock}` : ""}</span>
        </div>

        <div class="bounty-actions">
          ${
            b.status === "Open"
              ? `<button class="btn btn-sm btn-primary" onclick="openSubmitIntelModal(${b.id}, '${escHtml(b.target)}')">Submit Intel</button>`
              : ""
          }
          ${
            b.status === "Open" && b.submissionCount > 0
              ? `<button class="btn btn-sm btn-emerald" onclick="openApproveBountyModal(${b.id})">${isCreator ? "Approve Winner" : "Approve (Creator)"}</button>`
              : ""
          }
          ${
            b.status === "Open" && isCreator
              ? `<button class="btn btn-sm" style="color:#f87171;border-color:#f8717144" onclick="openCancelBountyModal(${b.id})">Cancel &amp; Refund</button>`
              : ""
          }
          <a class="btn btn-sm" href="${CONFIG.gnowebBase}:bounty/${b.id}" target="_blank" rel="noopener">Case File ↗</a>
        </div>
      </div>`;
    })
    .join("");
}

function renderRegistry() {
  const filterBar = document.getElementById("catFilterBar");
  filterBar.innerHTML =
    `<button class="pill ${STATE.catFilter === "" ? "active" : ""}" onclick="setCatFilter('')">All (${STATE.labels.length})</button>` +
    CATEGORIES.map((cat) => {
      const count = STATE.labels.filter((e) => e.category === cat).length;
      return `<button class="pill ${STATE.catFilter === cat ? "active" : ""}" onclick="setCatFilter('${cat}')">${cat}${count ? ` (${count})` : ""}</button>`;
    }).join("");

  let list = STATE.labels.filter((e) => !STATE.catFilter || e.category === STATE.catFilter);
  list = [...list].sort((a, b) => {
    if (STATE.sortBy === "flagged") return b.flags - a.flags || a.trustScore - b.trustScore;
    if (STATE.sortBy === "latest") return b.blockHeight - a.blockHeight;
    return b.trustScore - a.trustScore || b.endorsements - a.endorsements;
  });

  const tbody = document.getElementById("registryTbody");
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="empty">No addresses found for this category.</td></tr>`;
    return;
  }

  tbody.innerHTML = list
    .map((e) => {
      const sign = e.trustScore > 0 ? `+${e.trustScore}` : String(e.trustScore);
      return `<tr>
        <td>${addressChip(e.address, false)}</td>
        <td style="font-weight:600">${escHtml(e.name)}</td>
        <td>${categoryBadge(e.category)}</td>
        <td class="mono" style="font-weight:700">${sign}</td>
        <td>${statusBadge(e.status)}</td>
        <td>${e.noteCount || 0}</td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-sm btn-emerald" onclick="quickTx('Endorse', ['${escHtml(e.address)}'])">👍 ${e.endorsements}</button>
            <button class="btn btn-sm btn-rose" onclick="quickTx('Flag', ['${escHtml(e.address)}'])">🚩 ${e.flags}</button>
            <button class="btn btn-sm" onclick="inspectAddress('${escHtml(e.address)}')">Inspect</button>
          </div>
        </td>
      </tr>`;
    })
    .join("");
}

function renderLeaderboard() {
  const tbody = document.getElementById("leaderboardTbody");
  if (!STATE.analysts.length) {
    tbody.innerHTML = `<tr><td colspan="10" class="empty">No analysts ranked yet. Register a label or solve a bounty to appear here!</td></tr>`;
    return;
  }
  const tierColors = {
    "Lead Sleuth": "#fbbf24",
    "Senior Analyst": "#a78bfa",
    Investigator: "#38bdf8",
    Scout: "#94a3b8",
  };
  tbody.innerHTML = STATE.analysts
    .map((a, i) => {
      const tc = tierColors[a.rank] || "#94a3b8";
      return `<tr>
        <td class="mono" style="font-weight:700">#${i + 1}</td>
        <td>${addressChip(a.address, true)}</td>
        <td><span class="badge" style="color:${tc};background:${tc}20;border-color:${tc}55">${escHtml(a.rank)}</span></td>
        <td class="mono" style="font-weight:700;color:${tc}">${a.voteWeight || 1}x</td>
        <td class="mono" style="font-weight:800;color:var(--cyan)">${a.points}</td>
        <td>${a.labelsCreated}</td>
        <td>${a.endorsementsReceived}</td>
        <td>${a.notesSubmitted}</td>
        <td>${a.bountiesWon}</td>
        <td style="color:var(--amber);font-weight:600">${formatGnot(a.ugnotEarned)}</td>
      </tr>`;
    })
    .join("");
}

function buildGnokeyCmd(func, args, sendUgnot = "") {
  const argFlags = args.map((a) => `-args "${String(a).replace(/"/g, '\\"')}"`).join(" ");
  const sendFlag = sendUgnot ? `-send "${sendUgnot}" ` : "";
  return `gnokey maketx call -pkgpath "${CONFIG.pkgPath}" -func "${func}" ${sendFlag}${argFlags} -gas-fee 1000000ugnot -gas-wanted 15000000 -broadcast -chainid "${CONFIG.chainId}" -remote "${CONFIG.rpc}:443" mywallet`;
}

async function connectWallet() {
  if (!window.adena) {
    openModal(`
      <div class="modal-header">
        <h2>Connect Adena Wallet</h2>
        <button class="close-btn" onclick="closeModal()">&times;</button>
      </div>
      <p class="muted">Adena Wallet browser extension was not detected. You can install Adena for one-click transactions, or use the built-in <strong>gnokey CLI</strong> commands available inside every action modal.</p>
      <div style="display:flex;gap:10px;margin-top:16px">
        <a class="btn btn-primary" href="https://adena.app" target="_blank" rel="noopener">Install Adena Wallet ↗</a>
        <button class="btn" onclick="closeModal()">Continue Read-Only</button>
      </div>
    `);
    return;
  }

  try {
    await window.adena.AddEstablish("Sightline Intel");
    const acc = await window.adena.GetAccount();
    const addr = acc?.data?.address;
    if (addr) {
      STATE.walletAddr = addr;
      const btn = document.getElementById("walletBtn");
      btn.textContent = shortAddr(addr);
      btn.classList.remove("btn-primary");
      btn.classList.add("btn-emerald");
      showToast(`Connected: ${shortAddr(addr)}`);
      renderBounties();
    }
  } catch (err) {
    showToast("Wallet connection cancelled");
  }
}

async function executeContract(func, args, sendUgnot = "") {
  const cli = buildGnokeyCmd(func, args, sendUgnot);
  if (!window.adena) {
    copyText(cli, "Adena not found — copied gnokey command!");
    return false;
  }

  if (!STATE.walletAddr) {
    await connectWallet();
    if (!STATE.walletAddr) return false;
  }

  try {
    const res = await window.adena.DoContract({
      messages: [
        {
          type: "/vm.m_call",
          value: {
            caller: STATE.walletAddr,
            send: sendUgnot,
            pkg_path: CONFIG.pkgPath,
            func,
            args: args.map(String),
          },
        },
      ],
      gasFee: 1000000,
      gasWanted: 15000000,
      memo: "Sightline On-Chain Intel",
    });
    if (res?.status === "success" || res?.code === 0) {
      showToast(`${func} broadcast succeeded! Refreshing...`);
      closeModal();
      setTimeout(refreshAll, 2500);
      return true;
    }
    showToast(res?.message || "Transaction rejected");
    return false;
  } catch (err) {
    showToast("Tx failed — check Adena network (onyx-1)");
    return false;
  }
}

function quickTx(func, args) {
  if (window.adena && STATE.walletAddr) {
    executeContract(func, args);
    return;
  }
  const cli = buildGnokeyCmd(func, args);
  openModal(`
    <div class="modal-header">
      <h2>Execute ${escHtml(func)}</h2>
      <button class="close-btn" onclick="closeModal()">&times;</button>
    </div>
    <p class="muted">Connect Adena Wallet for 1-click signing, or run this <span class="mono">gnokey</span> command in your terminal:</p>
    <div class="cli-box">${escHtml(cli)}</div>
    <div style="display:flex;gap:10px;margin-top:16px;flex-wrap:wrap">
      <button class="btn btn-primary" onclick='executeContract(${JSON.stringify(func)}, ${JSON.stringify(args)})'>Sign with Adena</button>
      <button class="btn" onclick='copyText(${JSON.stringify(cli)}, "Copied gnokey command!")'>Copy CLI Command</button>
      <a class="btn" href="${CONFIG.gnowebBase}$help&func=${encodeURIComponent(func)}" target="_blank" rel="noopener">Open on gnoweb ↗</a>
    </div>
  `);
}

function openModal(html) {
  document.getElementById("modalContent").innerHTML = html;
  document.getElementById("modalBackdrop").classList.add("open");
}

function closeModal() {
  document.getElementById("modalBackdrop").classList.remove("open");
}

async function inspectAddress(addr) {
  const clean = addr.trim();
  const ent = STATE.labelMap.get(clean);
  const analyst = STATE.analysts.find((a) => a.address === clean);
  const relatedBounties = STATE.bounties.filter((b) => b.target === clean);

  openModal(`
    <div class="modal-header">
      <div style="display:flex;align-items:center;gap:10px">
        ${identiconSVG(clean, 34)}
        <div>
          <h2 style="margin:0">${ent ? escHtml(ent.name) : "Unlabeled Address"}</h2>
          <div class="mono muted" style="font-size:0.76rem">${escHtml(clean)}</div>
        </div>
      </div>
      <button class="close-btn" onclick="closeModal()">&times;</button>
    </div>

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
      ${ent ? `${statusBadge(ent.status)} ${categoryBadge(ent.category)}` : statusBadge("Neutral")}
      <span class="badge" style="color:var(--cyan);background:#38bdf818;border-color:#38bdf844" id="modalBalBadge">Balance: loading...</span>
      ${analyst ? `<span class="badge" style="color:var(--violet);background:#a78bfa20;border-color:#a78bfa55">${escHtml(analyst.rank)} (${analyst.points} pts • ${analyst.voteWeight || 1}x vote)</span>` : ""}
    </div>

    ${
      ent
        ? `<div class="panel" style="padding:12px 14px;margin-bottom:14px">
            <div style="font-size:0.88rem;margin-bottom:8px">${escHtml(ent.note || "No author note.")}</div>
            <div class="muted" style="font-size:0.78rem">
              Trust Score: <strong>${ent.trustScore}</strong> • Endorsements: <strong>${ent.endorsements}</strong>${ent.weightedEndorsements != null ? ` (${ent.weightedEndorsements}w)` : ""} • Flags: <strong>${ent.flags}</strong>${ent.weightedFlags != null ? ` (${ent.weightedFlags}w)` : ""} • Block #${ent.blockHeight}
            </div>
          </div>`
        : `<p class="muted" style="font-size:0.88rem">This address has not been identified in Sightline yet. You can label it directly or post a <span class="mono">ugnot</span> investigation bounty.</p>`
    }

    ${
      relatedBounties.length
        ? `<div style="margin-bottom:14px">
            <div style="font-size:0.8rem;font-weight:700;color:var(--amber);margin-bottom:6px">Investigation Bounties on This Address</div>
            ${relatedBounties.map((b) => `<div class="cli-box" style="color:#fde68a">Case #${b.id} (${b.status}) — ${formatGnot(b.amountUgnot)}: ${escHtml(b.prompt)}</div>`).join("")}
          </div>`
        : ""
    }

    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
      ${
        ent
          ? `<button class="btn btn-sm btn-emerald" onclick="quickTx('Endorse',['${escHtml(clean)}'])">👍 Endorse</button>
             <button class="btn btn-sm btn-rose" onclick="quickTx('Flag',['${escHtml(clean)}'])">🚩 Flag</button>
             <button class="btn btn-sm" onclick="openNoteModal('${escHtml(clean)}')">+ Intel Note</button>`
          : `<button class="btn btn-sm btn-emerald" onclick="openRegisterModal('${escHtml(clean)}')">+ Register Label</button>`
      }
      <button class="btn btn-sm btn-amber" onclick="openPostBountyModal('${escHtml(clean)}')">🎯 Post Bounty</button>
      <button class="btn btn-sm" onclick="copyText('${escHtml(clean)}','Address copied!')">Copy</button>
      <button class="btn btn-sm" onclick="copyShareLink('${escHtml(clean)}')">Share Link</button>
      <a class="btn btn-sm" href="${CONFIG.gnowebBase}:${encodeURIComponent(clean)}" target="_blank" rel="noopener">gnoweb ↗</a>
      <a class="btn btn-sm" href="${CONFIG.gnoscanAccount}${encodeURIComponent(clean)}?chainId=onyx-1" target="_blank" rel="noopener">Gnoscan ↗</a>
    </div>
  `);

  const bal = await getUgnotBalance(clean);
  const balEl = document.getElementById("modalBalBadge");
  if (balEl) balEl.textContent = `Balance: ${formatGnot(bal)} (${bal.toLocaleString()} ugnot)`;
}

function openRegisterModal(prefillAddr = "") {
  openModal(`
    <div class="modal-header">
      <h2>Register Address Label</h2>
      <button class="close-btn" onclick="closeModal()">&times;</button>
    </div>
    <div class="form-group">
      <label>Target Address (g1...)</label>
      <input class="form-control mono" id="regTarget" value="${escHtml(prefillAddr)}" placeholder="g1..." />
    </div>
    <div class="form-group">
      <label>Entity Name (1-40 chars)</label>
      <input class="form-control" id="regName" placeholder="e.g. Onyx Validator #3" />
    </div>
    <div class="form-group">
      <label>Category</label>
      <select class="form-control" id="regCat">
        ${CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join("")}
      </select>
    </div>
    <div class="form-group">
      <label>Intelligence Note (max 200 chars)</label>
      <textarea class="form-control" id="regNote" placeholder="Evidence, role, or security context..."></textarea>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn btn-primary" onclick="submitRegisterForm(false)">Sign with Adena</button>
      <button class="btn" onclick="submitRegisterForm(true)">Copy gnokey CLI</button>
    </div>
  `);
}

function submitRegisterForm(copyOnly) {
  const target = document.getElementById("regTarget").value.trim();
  const name = document.getElementById("regName").value.trim();
  const cat = document.getElementById("regCat").value;
  const note = document.getElementById("regNote").value.trim();
  if (!target.startsWith("g1") || !name) return showToast("Enter a valid g1... address and name");
  const args = [target, name, cat, note];
  if (copyOnly) copyText(buildGnokeyCmd("RegisterLabel", args), "Copied RegisterLabel CLI!");
  else executeContract("RegisterLabel", args);
}

function openPostBountyModal(prefillAddr = "") {
  openModal(`
    <div class="modal-header">
      <h2>Post Investigation Bounty</h2>
      <button class="close-btn" onclick="closeModal()">&times;</button>
    </div>
    <p class="muted" style="font-size:0.84rem;margin-top:0">Lock <span class="mono">ugnot</span> in the Sightline escrow realm. You approve the winning analyst's report to release the reward automatically.</p>
    <div class="form-group">
      <label>Target Address to Investigate (g1...)</label>
      <input class="form-control mono" id="btyTarget" value="${escHtml(prefillAddr)}" placeholder="g1..." />
    </div>
    <div class="form-group">
      <label>Reward Amount in GNOT (min 0.1 GNOT)</label>
      <input class="form-control" id="btyGnot" type="number" step="0.1" min="0.1" value="1" />
    </div>
    <div class="form-group">
      <label>Expiry Duration in Blocks (0 = default 100,000 blocks)</label>
      <input class="form-control mono" id="btyDuration" type="number" min="0" max="5000000" value="100000" />
    </div>
    <div class="form-group">
      <label>Investigation Prompt (what should analysts find?)</label>
      <textarea class="form-control" id="btyPrompt" placeholder="e.g. Identify the operator, funding source, or linked realms behind this address"></textarea>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn btn-amber" onclick="submitPostBountyForm(false)">Lock Bounty via Adena</button>
      <button class="btn" onclick="submitPostBountyForm(true)">Copy gnokey CLI</button>
    </div>
  `);
}

function submitPostBountyForm(copyOnly) {
  const target = document.getElementById("btyTarget").value.trim();
  const gnot = parseFloat(document.getElementById("btyGnot").value || "0");
  const prompt = document.getElementById("btyPrompt").value.trim();
  if (!target.startsWith("g1") || !prompt || gnot < 0.1) {
    return showToast("Enter valid address, prompt, and >= 0.1 GNOT");
  }
  const durRaw = parseInt(document.getElementById("btyDuration")?.value || "100000", 10);
  const duration = Number.isFinite(durRaw) && durRaw >= 0 ? String(durRaw) : "100000";
  const ugnot = `${Math.round(gnot * 1e6)}ugnot`;
  const args = [target, prompt, duration];
  if (copyOnly) copyText(buildGnokeyCmd("PostBounty", args, ugnot), "Copied PostBounty CLI!");
  else executeContract("PostBounty", args, ugnot);
}

function openSubmitIntelModal(bountyId, target) {
  openModal(`
    <div class="modal-header">
      <h2>Submit Intel for Case #${bountyId}</h2>
      <button class="close-btn" onclick="closeModal()">&times;</button>
    </div>
    <div class="muted mono" style="font-size:0.78rem;margin-bottom:12px">Target: ${escHtml(target)}</div>
    <div class="form-group">
      <label>Proposed Identity / Name</label>
      <input class="form-control" id="subName" placeholder="e.g. Onyx Foundation Validator" />
    </div>
    <div class="form-group">
      <label>Category</label>
      <select class="form-control" id="subCat">
        ${CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join("")}
      </select>
    </div>
    <div class="form-group">
      <label>Evidence &amp; Proof (max 240 chars)</label>
      <textarea class="form-control" id="subEvidence" placeholder="Cite tx hashes, validator memo, or linked realms..."></textarea>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn btn-primary" onclick="submitBountyIntelForm(${bountyId}, false)">Submit via Adena</button>
      <button class="btn" onclick="submitBountyIntelForm(${bountyId}, true)">Copy gnokey CLI</button>
    </div>
  `);
}

function submitBountyIntelForm(bountyId, copyOnly) {
  const name = document.getElementById("subName").value.trim();
  const cat = document.getElementById("subCat").value;
  const ev = document.getElementById("subEvidence").value.trim();
  if (!name || !ev) return showToast("Enter proposed name and evidence");
  const args = [String(bountyId), name, cat, ev];
  if (copyOnly) copyText(buildGnokeyCmd("SubmitBountyIntel", args), "Copied SubmitBountyIntel CLI!");
  else executeContract("SubmitBountyIntel", args);
}

function openApproveBountyModal(bountyId) {
  openModal(`
    <div class="modal-header">
      <h2>Approve Winning Submission — Case #${bountyId}</h2>
      <button class="close-btn" onclick="closeModal()">&times;</button>
    </div>
    <p class="muted" style="font-size:0.85rem">Check all submitted reports on the <a href="${CONFIG.gnowebBase}:bounty/${bountyId}" target="_blank" rel="noopener">gnoweb Case File ↗</a>, then enter the winning Submission # to release the escrowed GNOT.</p>
    <div class="form-group">
      <label>Winning Submission ID</label>
      <input class="form-control" id="winSubId" type="number" min="1" value="1" />
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn btn-emerald" onclick="submitApproveForm(${bountyId}, false)">Approve &amp; Pay via Adena</button>
      <button class="btn" onclick="submitApproveForm(${bountyId}, true)">Copy gnokey CLI</button>
    </div>
  `);
}

function submitApproveForm(bountyId, copyOnly) {
  const subId = document.getElementById("winSubId").value.trim();
  if (!subId) return showToast("Enter submission ID");
  const args = [String(bountyId), subId];
  if (copyOnly) copyText(buildGnokeyCmd("ApproveBounty", args), "Copied ApproveBounty CLI!");
  else executeContract("ApproveBounty", args);
}

function openCancelBountyModal(bountyId) {
  const b = STATE.bounties.find((x) => x.id === bountyId);
  const amountLabel = b ? formatGnot(b.amountUgnot) : "the escrowed GNOT";
  const hasSubs = b && b.submissionCount > 0;
  const deadlineNote = hasSubs
    ? `<p style="color:#fbbf24;font-size:0.84rem">This case already has ${b.submissionCount} submission(s). On-chain cancellation is only permitted after deadline block #${b.deadlineBlock}.</p>`
    : `<p class="muted" style="font-size:0.85rem">This case has no submissions yet. Cancelling will close Case #${bountyId} and refund <strong>${amountLabel}</strong> directly back to the creator wallet.</p>`;

  openModal(`
    <div class="modal-header">
      <h2>Cancel &amp; Refund — Case #${bountyId}</h2>
      <button class="close-btn" onclick="closeModal()">&times;</button>
    </div>
    ${deadlineNote}
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
      <button class="btn" style="color:#f87171;border-color:#f8717166" onclick="submitCancelForm(${bountyId}, false)">Cancel &amp; Refund via Adena</button>
      <button class="btn" onclick="submitCancelForm(${bountyId}, true)">Copy gnokey CLI</button>
    </div>
  `);
}

function submitCancelForm(bountyId, copyOnly) {
  const args = [String(bountyId)];
  if (copyOnly) copyText(buildGnokeyCmd("CancelBounty", args), "Copied CancelBounty CLI!");
  else executeContract("CancelBounty", args);
}

function openNoteModal(target) {
  openModal(`
    <div class="modal-header">
      <h2>Add Community Intel Note</h2>
      <button class="close-btn" onclick="closeModal()">&times;</button>
    </div>
    <div class="muted mono" style="font-size:0.78rem;margin-bottom:12px">${escHtml(target)}</div>
    <div class="form-group">
      <label>Intel Note (max 200 chars)</label>
      <textarea class="form-control" id="noteText" placeholder="Share verified observations about this address..."></textarea>
    </div>
    <div style="display:flex;gap:10px;flex-wrap:wrap">
      <button class="btn btn-primary" onclick="submitNoteForm('${escHtml(target)}', false)">Post via Adena</button>
      <button class="btn" onclick="submitNoteForm('${escHtml(target)}', true)">Copy gnokey CLI</button>
    </div>
  `);
}

function submitNoteForm(target, copyOnly) {
  const txt = document.getElementById("noteText").value.trim();
  if (!txt) return showToast("Enter a note");
  const args = [target, txt];
  if (copyOnly) copyText(buildGnokeyCmd("AddIntelNote", args), "Copied AddIntelNote CLI!");
  else executeContract("AddIntelNote", args);
}

function setTab(name) {
  STATE.activeTab = name;
  document.querySelectorAll(".tab").forEach((el) => el.classList.toggle("active", el.dataset.tab === name));
  ["radar", "bounties", "registry", "leaderboard"].forEach((t) => {
    document.getElementById(`tab-${t}`).classList.toggle("hidden", t !== name);
  });
}

function setCatFilter(cat) {
  STATE.catFilter = cat;
  renderRegistry();
}

async function refreshAll() {
  await Promise.all([fetchStatusAndValidators(), fetchRealmData()]);
  await fetchLiveRadar();
  renderAll();
}

document.getElementById("mainTabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".tab");
  if (btn) setTab(btn.dataset.tab);
});

document.getElementById("bountyFilterBar").addEventListener("click", (e) => {
  const btn = e.target.closest(".pill");
  if (!btn) return;
  STATE.bountyFilter = btn.dataset.bstatus;
  document.querySelectorAll("#bountyFilterBar .pill").forEach((p) => p.classList.remove("active"));
  btn.classList.add("active");
  renderBounties();
});

document.getElementById("sortSelect").addEventListener("change", (e) => {
  STATE.sortBy = e.target.value;
  renderRegistry();
});

document.getElementById("searchForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = document.getElementById("searchInput").value.trim();
  if (!q) return;
  if (q.startsWith("g1") && q.length >= 38) {
    inspectAddress(q);
    return;
  }
  const match = STATE.labels.find(
    (ent) => ent.name.toLowerCase().includes(q.toLowerCase()) || ent.address.toLowerCase().includes(q.toLowerCase())
  );
  if (match) inspectAddress(match.address);
  else showToast("No matching label found — paste a full g1... address to inspect");
});

const _walletBtnEl = document.getElementById("walletBtn");
const _walletBtnInitHtml = _walletBtnEl.innerHTML;
const _walletBtnInitClass = _walletBtnEl.className;

function disconnectWallet() {
  STATE.walletAddr = "";
  _walletBtnEl.innerHTML = _walletBtnInitHtml;
  _walletBtnEl.className = _walletBtnInitClass;
  closeModal();
  renderBounties();
  showToast("Wallet disconnected");
}

function openWalletModal() {
  const addr = STATE.walletAddr;
  openModal(`
    <div class="modal-header">
      <h2>Connected Wallet</h2>
      <button class="close-btn" onclick="closeModal()">&times;</button>
    </div>
    <div class="panel" style="padding:12px 14px;margin-bottom:14px">
      <div class="muted" style="font-size:0.78rem;margin-bottom:6px">Adena Wallet • ${escHtml(CONFIG.chainId)}</div>
      <div class="mono" style="font-size:0.86rem;word-break:break-all">${escHtml(addr)}</div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-sm btn-primary" onclick="inspectAddress('${escHtml(addr)}')">Inspect Profile</button>
      <button class="btn btn-sm" onclick="copyText('${escHtml(addr)}','Address copied!')">Copy Address</button>
      <button class="btn btn-sm btn-rose" onclick="disconnectWallet()">Disconnect</button>
    </div>
  `);
}

_walletBtnEl.addEventListener("click", () => {
  if (STATE.walletAddr) openWalletModal();
  else connectWallet();
});
document.getElementById("openPostBountyBtn").addEventListener("click", () => openPostBountyModal());
document.getElementById("openRegisterBtn").addEventListener("click", () => openRegisterModal());
document.getElementById("refreshAllBtn").addEventListener("click", () => {
  showToast("Refreshing live Onyx data...");
  refreshAll();
});
document.getElementById("toggleAutoBtn").addEventListener("click", (e) => {
  STATE.autoRefresh = !STATE.autoRefresh;
  e.target.textContent = `Auto: ${STATE.autoRefresh ? "ON" : "OFF"}`;
});
document.getElementById("modalBackdrop").addEventListener("click", (e) => {
  if (e.target.id === "modalBackdrop") closeModal();
});

function copyShareLink(addr) {
  const url = new URL(window.location.href);
  url.searchParams.set("addr", addr);
  copyText(url.toString(), "Copied direct profile link!");
}

function exportRegistry(format) {
  const rows = STATE.labels.filter((e) => !STATE.catFilter || e.category === STATE.catFilter);
  if (!rows.length) return showToast("No registry entries to export");
  let content = "";
  let mime = "application/json;charset=utf-8";
  let ext = "json";
  if (format === "csv") {
    const header = ["address", "name", "category", "trustScore", "status", "endorsements", "weightedEndorsements", "flags", "weightedFlags", "noteCount", "blockHeight", "author", "note"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    content = [header.join(","), ...rows.map((r) => header.map((k) => esc(r[k])).join(","))].join("\n");
    mime = "text/csv;charset=utf-8";
    ext = "csv";
  } else {
    content = JSON.stringify({ protocol: CONFIG.pkgPath, chainId: CONFIG.chainId, exportedAt: new Date().toISOString(), count: rows.length, entities: rows }, null, 2);
  }
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `sightline-v3-registry.${ext}`;
  a.click();
  URL.revokeObjectURL(a.href);
  showToast(`Exported ${rows.length} entries as ${ext.toUpperCase()}`);
}

Promise.resolve(refreshAll()).then(() => {
  const initialAddr = new URLSearchParams(window.location.search).get("addr");
  if (initialAddr && initialAddr.startsWith("g1")) {
    inspectAddress(initialAddr.trim());
  }
});
setInterval(() => {
  if (STATE.autoRefresh) refreshAll();
}, 12000);