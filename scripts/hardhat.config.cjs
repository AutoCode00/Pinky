// Only used as a local JSON-RPC node for tests; contracts are compiled by scripts/compile.mjs.
module.exports = { solidity: '0.8.24', networks: { hardhat: { chainId: 31337, hardfork: 'merge' } } }
