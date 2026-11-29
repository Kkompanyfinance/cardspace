const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem("cardspace_token");
let isRegister = false;

async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

function message(el, text, error = false) {
  el.textContent = text;
  el.style.color = error ? "#fca5a5" : "#a1a1aa";
}

async function health() {
  try {
    const h = await api("/health");
    $("apiStatus").textContent = h.database === "connected" ? "● API + database online" : "● API online · database disconnected";
    $("apiStatus").style.color = h.database === "connected" ? "#6ee7b7" : "#fbbf24";
    $("environment").textContent = h.environment.toUpperCase();
  } catch { $("apiStatus").textContent = "Service unavailable"; }
}

function showAuth() {
  $("authPanel").classList.remove("hidden");
  $("appPanel").classList.add("hidden");
  $("logoutBtn").classList.add("hidden");
}
function showApp() {
  $("authPanel").classList.add("hidden");
  $("appPanel").classList.remove("hidden");
  $("logoutBtn").classList.remove("hidden");
}

$("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const endpoint = isRegister ? "/auth/register" : "/auth/login";
    const data = await api(endpoint, { method: "POST", body: JSON.stringify({ email: $("email").value, password: $("password").value }) });
    token = data.token;
    sessionStorage.setItem("cardspace_token", token);
    showApp();
    await loadDashboard();
  } catch (e) { message($("authMessage"), e.message, true); }
});
$("registerBtn").addEventListener("click", () => {
  isRegister = !isRegister;
  $("authSubmit").textContent = isRegister ? "Create account" : "Sign in";
  $("registerBtn").textContent = isRegister ? "Back to sign in" : "Create account";
  $("password").autocomplete = isRegister ? "new-password" : "current-password";
  message($("authMessage"), isRegister ? "Use a unique password with at least 12 characters." : "");
});
$("logoutBtn").addEventListener("click", () => {
  token = null; sessionStorage.removeItem("cardspace_token"); showAuth();
});

async function loadDashboard() {
  showApp();
  try {
    await loadBlockchain();
    const { cards } = await api("/cards");
    $("activeCount").textContent = cards.filter(c => c.state === "OPEN").length;
    $("frozenCount").textContent = cards.filter(c => c.state === "PAUSED").length;
    renderCards(cards);
  } catch (e) {
    if (e.message.includes("session") || e.message.includes("Authentication")) { token = null; sessionStorage.removeItem("cardspace_token"); showAuth(); }
    else $("cardGrid").innerHTML = `<div class="empty">${escapeHtml(e.message)}</div>`;
  }
  try {
    const { transactions } = await api("/transactions");
    renderTransactions(transactions);
  } catch (e) { $("transactionList").textContent = e.message; }
}

function renderCards(cards) {
  if (!cards.length) {
    $("cardGrid").innerHTML = '<div class="empty">No cards yet. Create a virtual card after issuer verification is complete.</div>';
    return;
  }
  $("cardGrid").innerHTML = cards.map(card => {
    const state = card.state || "UNKNOWN";
    const controls = state === "OPEN"
      ? `<button class="ghost" data-action="freeze" data-id="${card.id}">Freeze</button><button class="danger" data-action="close" data-id="${card.id}">Close</button>`
      : state === "PAUSED"
      ? `<button class="ghost" data-action="unfreeze" data-id="${card.id}">Unfreeze</button><button class="danger" data-action="close" data-id="${card.id}">Close</button>`
      : `<span class="muted small">Permanently closed</span>`;
    return `<article class="virtual-card">
      <div class="card-top"><span class="network">VIRTUAL · PAYMENT CARD</span><span class="card-state">${escapeHtml(state)}</span></div>
      <div class="card-name">${escapeHtml(card.memo || "Virtual card")}</div>
      <div class="card-number">•••• •••• •••• ${escapeHtml(card.lastFour || "••••")}</div>
      <div class="card-meta"><span>Provider-issued</span><span>${escapeHtml(card.type || "VIRTUAL")}</span></div>
      <div class="card-bottom"><span class="muted small">Card controls</span><div class="card-actions">${controls}</div></div>
    </article>`;
  }).join("");
}

function renderTransactions(items) {
  if (!items.length) { $("transactionList").innerHTML = '<div class="empty">No transactions yet.</div>'; return; }
  $("transactionList").innerHTML = items.map(t => `<div class="table-row">
    <span>${escapeHtml(t.merchant || "Card transaction")}</span>
    <span>${t.occurredAt ? new Date(t.occurredAt).toLocaleDateString() : "—"}</span>
    <span>${escapeHtml(t.status || "—")}</span>
    <span>${t.amount == null ? "—" : `${escapeHtml(t.currency || "USD")} ${(t.amount / 100).toFixed(2)}`}</span>
  </div>`).join("");
}

$("cardGrid").addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === "close" && !confirm("Closing a card is permanent and cannot be undone. Continue?")) return;
  try {
    if (action === "freeze") await api(`/cards/${id}/freeze`, { method: "POST" });
    if (action === "unfreeze") await api(`/cards/${id}/unfreeze`, { method: "POST" });
    if (action === "close") await api(`/cards/${id}`, { method: "DELETE" });
    await loadDashboard();
  } catch (e) { alert(e.message); }
});

$("newCardBtn").addEventListener("click", () => $("createDialog").showModal());
$("createForm").addEventListener("submit", async (event) => {
  if (event.submitter?.value === "cancel") return;
  event.preventDefault();
  const limit = $("spendLimit").value;
  try {
    $("createSubmit").disabled = true;
    const body = { memo: $("cardMemo").value };
    if (limit) body.spendLimit = Number(limit);
    await api("/cards", { method: "POST", headers: { "Idempotency-Key": crypto.randomUUID() }, body: JSON.stringify(body) });
    $("createDialog").close();
    await loadDashboard();
  } catch (e) { message($("createMessage"), e.message, true); }
  finally { $("createSubmit").disabled = false; }
});

async function loadBlockchain() {
  try {
    const network = await api("/blockchain/network");
    $("chainStatus").textContent = "● Connected";
    $("chainStatus").style.color = "#6ee7b7";
    $("chainId").textContent = network.chainId;
    $("blockHeight").textContent = Number(network.blockHeight).toLocaleString();
  } catch (error) {
    $("chainStatus").textContent = "Not connected";
    $("chainStatus").style.color = "#fbbf24";
    $("walletBalance").textContent = "Configure EVM_RPC_URL on the backend to connect your network.";
  }
}

$("walletLookupForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const address = $("walletAddress").value.trim();
    const result = await api(`/blockchain/balance/${encodeURIComponent(address)}`);
    $("walletBalance").textContent = `${result.balanceEth} ${result.unit} · Chain ${result.chainId}`;
  } catch (error) {
    $("walletBalance").textContent = error.message;
  }
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

health();
if (token) loadDashboard().catch(showAuth); else showAuth();
