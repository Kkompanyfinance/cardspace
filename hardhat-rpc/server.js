const express = require("express");
const rateLimit = require("express-rate-limit");
const app = express();
app.use(express.json({ limit: "256kb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));

const PORT = process.env.PORT || 10000;
const TOKEN = process.env.RPC_GATEWAY_TOKEN;
const NETWORKS = {
  ethereum: { chainId: "0x1", env: "ETHEREUM_RPC_URL" },
  polygon: { chainId: "0x89", env: "POLYGON_RPC_URL" },
  base: { chainId: "0x2105", env: "BASE_RPC_URL" }
};
const READ_METHODS = new Set([
  "eth_chainId", "net_version", "eth_blockNumber", "eth_getBalance",
  "eth_getCode", "eth_call", "eth_estimateGas", "eth_gasPrice",
  "eth_maxPriorityFeePerGas", "eth_feeHistory", "eth_getBlockByNumber",
  "eth_getBlockByHash", "eth_getTransactionByHash", "eth_getTransactionReceipt",
  "eth_getTransactionCount", "eth_getLogs", "web3_clientVersion"
]);

app.get("/health", (_req, res) => res.json({ ok: true, service: "kcard-multichain-rpc" }));

app.post("/rpc/:network", async (req, res) => {
  if (!TOKEN || req.get("authorization") !== `Bearer ${TOKEN}`) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const network = NETWORKS[req.params.network];
  if (!network) return res.status(404).json({ error: "Unsupported network" });
  const upstream = process.env[network.env];
  if (!upstream) return res.status(503).json({ error: "Network RPC is not configured" });

  const payload = req.body;
  if (!payload || typeof payload.method !== "string" || !Array.isArray(payload.params)) {
    return res.status(400).json({ error: "Invalid JSON-RPC request" });
  }
  // Only pre-signed raw transactions may be broadcast. Private keys and signing APIs
  // are deliberately not accepted by this gateway.
  if (!READ_METHODS.has(payload.method) && payload.method !== "eth_sendRawTransaction") {
    return res.status(403).json({ error: "RPC method not allowed" });
  }
  try {
    const upstreamResponse = await fetch(upstream, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000)
    });
    const data = await upstreamResponse.json();
    if (payload.method === "eth_chainId" && data.result?.toLowerCase() !== network.chainId) {
      return res.status(502).json({ error: "Upstream chain ID mismatch", expected: network.chainId });
    }
    return res.status(upstreamResponse.ok ? 200 : 502).json(data);
  } catch (_error) {
    return res.status(502).json({ error: "Upstream RPC unavailable" });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`KCard RPC gateway listening on ${PORT}`);
});
