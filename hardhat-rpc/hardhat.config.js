/**
 * KCard private development chain.
 * Chain ID 31337; accounts and balances are test-only.
 */
module.exports = {
  solidity: "0.8.24",
  networks: {
    hardhat: {
      chainId: 31337,
      mining: { auto: true, interval: 0 }
    }
  }
};
