import { randomUUID } from "node:crypto";
const sandboxBase = "https://sandbox.lithic.com/v1";
const productionBase = "https://api.lithic.com/v1";
export function issuerConfigured() {
  const base = Boolean(process.env.LITHIC_API_KEY) && process.env.ISSUER_PROVIDER === "lithic";
  return process.env.LITHIC_ENV === "production"
    ? base && process.env.LITHIC_PROGRAM_APPROVED === "true" && process.env.ENABLE_LIVE_ISSUING === "true"
    : base && (process.env.LITHIC_ENV || "sandbox") === "sandbox";
}
function baseUrl() { return process.env.LITHIC_ENV === "production" ? productionBase : sandboxBase; }
export async function lithicRequest(path, { method = "GET", body, idempotencyKey, headers = {} } = {}) {
  if (!issuerConfigured()) { const e = new Error("Lithic is disabled until sandbox credentials or approved production settings are configured."); e.status = 503; e.expose = true; throw e; }
  const response = await fetch(`${baseUrl()}${path}`, {
    method,
    headers: { Authorization: process.env.LITHIC_API_KEY, Accept: "application/json", "Content-Type": "application/json", ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}), ...headers },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) { const e = new Error(data.message || data.error || `Lithic request failed (${response.status})`); e.status = response.status >= 500 ? 502 : response.status; e.expose = true; throw e; }
  return data;
}
export async function createVirtualCard({ accountToken, memo, spendLimit, spendLimitDuration, userId, idempotencyKey }) {
  const payload = { type: "VIRTUAL", state: "OPEN", account_token: accountToken, memo, tags: { cardspace: "true", cardspace_user: String(userId) } };
  if (Number.isInteger(spendLimit) && spendLimit > 0) { payload.spend_limit = spendLimit; payload.spend_limit_duration = spendLimitDuration || "MONTHLY"; }
  return lithicRequest("/cards", { method: "POST", body: payload, idempotencyKey: idempotencyKey || randomUUID() });
}
export async function updateCardState(cardToken, state) { return lithicRequest(`/cards/${encodeURIComponent(cardToken)}`, { method: "PATCH", body: { state } }); }
export async function listIssuerCards() { return lithicRequest("/cards"); }
export async function listIssuerTransactions() { return lithicRequest("/transactions"); }
export async function listFinancialAccounts(accountToken) {
  const q = accountToken ? `?account_token=${encodeURIComponent(accountToken)}` : "";
  return lithicRequest(`/financial_accounts${q}`);
}
export async function createExternalBankAccount(payload, idempotencyKey) { return lithicRequest("/external_bank_accounts", { method: "POST", body: payload, idempotencyKey: idempotencyKey || randomUUID() }); }
export async function verifyExternalBankAccount(token, deposits) { return lithicRequest(`/external_bank_accounts/${encodeURIComponent(token)}/micro_deposits`, { method: "POST", body: { micro_deposits: deposits } }); }
export async function createAchCollection(payload, idempotencyKey) { return lithicRequest("/payments", { method: "POST", body: payload, idempotencyKey: idempotencyKey || randomUUID() }); }
export async function getPayment(token) { return lithicRequest(`/payments/${encodeURIComponent(token)}`); }
export async function getFinancialAccountBalance(token) { return lithicRequest(`/financial_accounts/${encodeURIComponent(token)}/balances`); }


// Read-only connectivity check for deployment diagnostics. This never creates or changes resources.
export async function checkLithicConnection() {
  const result = await lithicRequest("/accounts?page_size=1");
  return { ok: true, sampleCount: Array.isArray(result.data) ? result.data.length : null };
}
