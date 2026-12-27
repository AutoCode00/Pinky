// The one place contract addresses live. `npm run deploy` fills these in.
const DEPLOYED = {
  mainnet: '',
  testnet: '',
}
export const NETWORK = import.meta.env.VITE_NETWORK || 'mainnet' // 'mainnet' | 'testnet' | 'local'
export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || DEPLOYED[NETWORK] || ''
export const HELPER_URL = import.meta.env.VITE_HELPER_URL || '' // e.g. https://pinky-helper.you.workers.dev

const NETWORKS = {
  mainnet: { id: 677, name: 'BOT Chain', rpc: 'https://rpc.botchain.ai', scan: 'https://scan.botchain.ai' },
  testnet: { id: 968, name: 'BOT Chain Testnet', rpc: 'https://rpc.bohr.life', scan: 'https://scan.bohr.life' },
  local: { id: 31337, name: 'Local chain', rpc: 'http://127.0.0.1:8545', scan: 'https://scan.botchain.ai' },
}
export const CHAIN = NETWORKS[NETWORK]
export const EXPLORER_URL = CONTRACT_ADDRESS ? `${CHAIN.scan}/address/${CONTRACT_ADDRESS}` : ''

export const LINKS = {
  botchain: 'https://botchain.ai',
  docs: 'https://dev-docs.botchain.ai',
  faucet: 'https://faucet.botchain.ai/basic',
  telegram: 'https://t.me/BOTChainNetwork',
}
export const MAX_TEXT = 200
export const MAX_REPLY = 100
export const len = (s) => [...s].length
