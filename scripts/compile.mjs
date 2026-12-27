import solc from 'solc'
import { readFileSync, writeFileSync } from 'node:fs'
const file = 'PinkyPromise.sol'
const input = {
  language: 'Solidity',
  sources: { [file]: { content: readFileSync(`contracts/${file}`, 'utf8') } },
  settings: {
    evmVersion: 'paris',
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
  },
}
const out = JSON.parse(solc.compile(JSON.stringify(input)))
for (const e of out.errors ?? []) console.log(e.formattedMessage)
if ((out.errors ?? []).some((e) => e.severity === 'error')) process.exit(1)
const c = out.contracts[file].PinkyPromise
writeFileSync('contracts/PinkyPromise.abi.json', JSON.stringify(c.abi, null, 1))
writeFileSync('contracts/PinkyPromise.bytecode.json', JSON.stringify({ solc: solc.version(), evmVersion: 'paris', optimizerRuns: 200, bytecode: '0x' + c.evm.bytecode.object }, null, 1))
// What to paste into the explorer's "Standard JSON input" verification form.
writeFileSync('contracts/verify-input.json', JSON.stringify(input))
console.log('compiled', solc.version(), c.evm.bytecode.object.length / 2, 'bytes')
