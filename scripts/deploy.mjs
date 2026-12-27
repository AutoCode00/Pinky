// Deploys PinkyPromise from your own MetaMask. No private key ever touches this project.
//   npm run deploy            mainnet (677)
//   npm run deploy testnet    testnet (968)
// It opens a small local page, you confirm in the wallet, and the address lands in src/config.js.
import { createServer } from 'node:http'
import { readFileSync, writeFileSync } from 'node:fs'

const which = process.argv[2] ?? 'mainnet'
const NETS = {
  mainnet: { id: 677, name: 'BOT Chain', rpc: 'https://rpc.botchain.ai', scan: 'https://scan.botchain.ai' },
  testnet: { id: 968, name: 'BOT Chain Testnet', rpc: 'https://rpc.bohr.life', scan: 'https://scan.bohr.life' },
  local: { id: 31337, name: 'Local chain', rpc: 'http://127.0.0.1:8545', scan: '' },
}
const net = NETS[which]
if (!net) { console.error('Use: npm run deploy [mainnet|testnet]'); process.exit(1) }
const { bytecode } = JSON.parse(readFileSync('contracts/PinkyPromise.bytecode.json', 'utf8'))

async function check(address) {
  const r = await fetch(net.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify([
    { jsonrpc: '2.0', id: 1, method: 'eth_getCode', params: [address, 'latest'] },
    { jsonrpc: '2.0', id: 2, method: 'eth_call', params: [{ to: address, data: '0x2ddbd13a' }, 'latest'] }, // total()
  ]) })
  const j = await r.json()
  return j.find((x) => x.id === 1).result?.length > 4 && BigInt(j.find((x) => x.id === 2).result ?? '0x1') === 0n
}

const page = `<!doctype html><meta charset="utf-8"><title>Deploy PinkyPromise</title>
<style>body{font:17px/1.5 system-ui;max-width:520px;margin:18vh auto;padding:0 20px;color:#191919}button{font:inherit;padding:14px 26px;border-radius:99px;border:0;background:#191919;color:#fff;cursor:pointer}p{color:#666}</style>
<h1>Deploy PinkyPromise</h1><p>To <b>${net.name}</b> (chain ${net.id}). Costs roughly 0.06 BOT in gas on mainnet.</p><button>Deploy with my wallet</button><p id="s" role="status"></p>
<script>
const net=${JSON.stringify(net)},data=${JSON.stringify(bytecode)},s=document.getElementById('s'),b=document.querySelector('button'),id='0x'+net.id.toString(16);
b.onclick=async()=>{b.disabled=true;try{
const e=window.ethereum;if(!e)throw new Error('Open this page in the browser that has MetaMask.');
const [from]=await e.request({method:'eth_requestAccounts'});
try{await e.request({method:'wallet_switchEthereumChain',params:[{chainId:id}]})}catch(x){if(x.code!==4902&&x.data?.originalError?.code!==4902)throw x;await e.request({method:'wallet_addEthereumChain',params:[{chainId:id,chainName:net.name,rpcUrls:[net.rpc],blockExplorerUrls:net.scan?[net.scan]:undefined,nativeCurrency:{name:'BOT',symbol:'BOT',decimals:18}}]})}
if(Number(await e.request({method:'eth_chainId'}))!==net.id)throw new Error('The wallet is still on another network.');
s.textContent='Confirm in your wallet…';const hash=await e.request({method:'eth_sendTransaction',params:[{from,data}]});
s.textContent='Waiting for the block… '+hash;let r;while(!(r=await e.request({method:'eth_getTransactionReceipt',params:[hash]})))await new Promise(f=>setTimeout(f,1500));
if(Number(r.status)!==1)throw new Error('The deploy was reverted.');
const o=await fetch('/done',{method:'POST',body:r.contractAddress});s.textContent=await o.text();
}catch(x){s.textContent=x.message||'Something went wrong';b.disabled=false}}
</script>`

const server = createServer(async (req, res) => {
  if (req.method !== 'POST') return res.setHeader('content-type', 'text/html').end(page)
  if (req.headers.origin !== `http://localhost:${server.address().port}`) return res.writeHead(403).end()
  let address = ''
  for await (const c of req) address += c
  if (!/^0x[0-9a-fA-F]{40}$/.test(address) || !(await check(address).catch(() => false))) return res.writeHead(400).end('That address does not hold a fresh PinkyPromise.')
  if (which !== 'local') {
    const file = 'src/config.js', src = readFileSync(file, 'utf8')
    writeFileSync(file, src.replace(new RegExp(`(  ${which}: )'[^']*'`), `$1'${address}'`))
  }
  res.end(`Deployed: ${address}. You can close this page.`)
  console.log(`\nPinkyPromise is live on ${net.name}: ${address}\n${net.scan && `${net.scan}/address/${address}\nSaved in src/config.js. Add it to the README, then commit and push.`}`)
  console.log('To verify the source, upload contracts/verify-input.json on the explorer (Standard JSON input, solc 0.8.24, paris).')
  server.close(); server.closeAllConnections?.()
})
server.listen(Number(process.env.PORT ?? 4677), 'localhost', () => console.log(`Open http://localhost:${server.address().port} in the browser that has MetaMask.`))
