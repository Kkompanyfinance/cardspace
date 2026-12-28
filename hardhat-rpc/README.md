# KCard Hardhat RPC (private)

This service runs a private Hardhat development chain on Render. It is reachable only from services on the same Render workspace/region private network.

- Chain ID: `31337`
- RPC port: `8545`
- Bind address: `0.0.0.0`
- Internal URL after deployment: `http://kcard-hardhat-rpc:8545` (confirm the exact address in Render Connect > Internal)

## Important

This is an ephemeral development/test chain, not a production Ethereum network. The default Hardhat accounts and funds are publicly known test credentials. Never use them for real assets. Chain state and block height reset when the process restarts or redeploys. Do not use this RPC for card funding, settlement, or real-money balances.

Only KCard services in the same Render workspace and region can reach the private endpoint. Do not expose this node publicly.
