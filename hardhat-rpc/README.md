# KCard Multi-chain RPC Gateway

Authenticated public HTTP gateway for Ethereum Mainnet, Polygon PoS, and Base Mainnet.

| Network | Chain ID | Environment variable |
|---|---:|---|
| Ethereum | 1 | ETHEREUM_RPC_URL |
| Polygon PoS | 137 | POLYGON_RPC_URL |
| Base | 8453 | BASE_RPC_URL |

## Security model
- The gateway is publicly reachable but requires a bearer token.
- Rate-limited and method-allowlisted.
- Supports read-only JSON-RPC plus broadcasting already-signed raw transactions.
- It never accepts, stores, or uses wallet private keys.
- Sign transactions in a user-controlled wallet (e.g. MetaMask) or a separately audited managed signer/HSM. Never put seed phrases or private keys in Render environment variables.
- Use provider-issued HTTPS RPC endpoints; keep provider API credentials in Render secret environment variables.
- Do not treat RPC confirmation as payment settlement. Verify transaction receipt, successful status, expected chain, recipient, token contract, amount, and required confirmations; reconcile independently before crediting any card balance.

## Render setup
Set these secrets in the Render service:
- RPC_GATEWAY_TOKEN: long random secret (at least 32 bytes)
- ETHEREUM_RPC_URL: provider HTTPS endpoint for chain ID 1
- POLYGON_RPC_URL: provider HTTPS endpoint for chain ID 137
- BASE_RPC_URL: provider HTTPS endpoint for chain ID 8453

Routes:
- POST /rpc/ethereum
- POST /rpc/polygon
- POST /rpc/base
- GET /health

Example KCard backend variables after deployment:
- ETHEREUM_RPC_URL=https://<gateway-host>/rpc/ethereum
- POLYGON_RPC_URL=https://<gateway-host>/rpc/polygon
- BASE_RPC_URL=https://<gateway-host>/rpc/base
- RPC_GATEWAY_TOKEN=<same bearer token>

Never expose the gateway token in browser/mobile code. Browser wallets should sign locally; send only signed raw transactions through a trusted backend. This gateway is not a card issuer, custodian, fiat on/off-ramp, or payment processor. On-chain assets do not automatically become spendable debit-card funds.
