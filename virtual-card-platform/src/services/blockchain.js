const DEFAULT_RPC = "http://127.0.0.1:8545";
let requestId = 0;

function rpcUrl() {
  const value = process.env.EVM_RPC_URL || DEFAULT_RPC;
  const url = new URL(value);
  if (!(["http:", "https:"].includes(url.protocol))) throw new Error("EVM_RPC_URL must use HTTP or HTTPS.");
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("Production blockchain RPC must use HTTPS.");
  }
  return value;
}

async function rpc(method, params = []) {
  const response = await fetch(rpcUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(process.env.RPC_GATEWAY_TOKEN ? { authorization: `Bearer ${process.env.RPC_GATEWAY_TOKEN}` } : {})
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++requestId, method, params }),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error(`Blockchain RPC returned HTTP ${response.status}.`);
  const payload = await response.json();
  if (payload.error) throw new Error(payload.error.message || "Blockchain RPC error.");
  return payload.result;
}

export async function getNetwork() {
  const [chainId, blockNumber] = await Promise.all([rpc("eth_chainId"), rpc("eth_blockNumber")]);
  return { chainId: Number(BigInt(chainId)), blockHeight: Number(BigInt(blockNumber)), rpcConnected: true };
}

export async function getNativeBalance(address) {
  if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
    const error = new Error("Provide a valid EVM wallet address.");
    error.status = 400;
    error.expose = true;
    throw error;
  }
  const [balance, chainId] = await Promise.all([rpc("eth_getBalance", [address, "latest"]), rpc("eth_chainId")]);
  const wei = BigInt(balance);
  const whole = wei / 10n ** 18n;
  const fraction = (wei % 10n ** 18n).toString().padStart(18, "0").replace(/0+$/, "");
  return { address, chainId: Number(BigInt(chainId)), balanceEth: fraction ? `${whole}.${fraction}` : whole.toString(), unit: "ETH" };
}
