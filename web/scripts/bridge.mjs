// Bring testnet USDC from Base Sepolia to a Stellar testnet account with Circle CCTP V2, from the command line.
//   EVM_KEY=0x… STELLAR_SECRET=S… node scripts/bridge.mjs 1            # burn 1 USDC, wait, mint
//   EVM_KEY=0x… STELLAR_SECRET=S… node scripts/bridge.mjs resume 0x…   # finish an earlier burn
// Same steps as /bridge in the app: burn with hook → Circle attestation → mint_and_forward on Stellar.
import { Asset, BASE_FEE, Contract, Horizon, Keypair, Operation, StrKey, TransactionBuilder, rpc, xdr } from '@stellar/stellar-sdk'
import { concatHex, createPublicClient, createWalletClient, http, pad, parseAbi, stringToHex, toHex } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { baseSepolia } from 'viem/chains'

const USDC_EVM = '0x036CbD53842c5426634e7929541eC2318f3dCF7e'
const MESSENGER = '0x8FE6B999Dc680CcFDD5Bf7EB0974218be2542DAA'
const FORWARDER = 'CA66Q2WFBND6V4UEB7RD4SAXSVIWMD6RA4X3U32ELVFGXV5PJK4T4VSZ'
const USDC = new Asset('USDC', 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5')
const PASS = 'Test SDF Network ; September 2015'
const abi = parseAbi([
  'function approve(address spender, uint256 amount) returns (bool)',
  'function balanceOf(address owner) view returns (uint256)',
  'function depositForBurnWithHook(uint256 amount, uint32 destinationDomain, bytes32 mintRecipient, address burnToken, bytes32 destinationCaller, uint256 maxFee, uint32 minFinalityThreshold, bytes hookData)',
])
const say = (...a) => console.log('›', ...a)
const kp = Keypair.fromSecret(process.env.STELLAR_SECRET)
const h = new Horizon.Server('https://horizon-testnet.stellar.org')
const s = new rpc.Server('https://soroban-testnet.stellar.org')

let burnTx = process.argv[2] === 'resume' ? process.argv[3] : null
if (!burnTx) {
  const account = privateKeyToAccount(process.env.EVM_KEY)
  const pub = createPublicClient({ chain: baseSepolia, transport: http() })
  const wal = createWalletClient({ account, chain: baseSepolia, transport: http() })
  const units = BigInt(Math.round(Number(process.argv[2] ?? 1) * 1e6))
  say('Base Sepolia', account.address, 'has', Number(await pub.readContract({ address: USDC_EVM, abi, functionName: 'balanceOf', args: [account.address] })) / 1e6, 'USDC')
  // the Stellar side must be able to hold USDC before it arrives
  const acct = await h.loadAccount(kp.publicKey())
  if (!acct.balances.some((b) => b.asset_code === 'USDC' && b.asset_issuer === USDC.getIssuer())) {
    const tx = new TransactionBuilder(acct, { fee: '1000', networkPassphrase: PASS }).addOperation(Operation.changeTrust({ asset: USDC })).setTimeout(60).build()
    tx.sign(kp)
    say('USDC trustline on Stellar', (await h.submitTransaction(tx)).hash)
  }
  const ap = await wal.writeContract({ address: USDC_EVM, abi, functionName: 'approve', args: [MESSENGER, units] })
  await pub.waitForTransactionReceipt({ hash: ap })
  say('approved', ap)
  const fwd = toHex(StrKey.decodeContract(FORWARDER))
  const r = stringToHex(kp.publicKey())
  const hook = concatHex([pad('0x', { size: 24 }), pad(toHex(0), { size: 4 }), pad(toHex((r.length - 2) / 2), { size: 4 }), r])
  burnTx = await wal.writeContract({ address: MESSENGER, abi, functionName: 'depositForBurnWithHook', args: [units, 27, fwd, USDC_EVM, fwd, 500n, 2000, hook] })
  await pub.waitForTransactionReceipt({ hash: burnTx })
  say('burned on Base Sepolia', burnTx)
}

let m
for (;;) {
  const j = await (await fetch(`https://iris-api-sandbox.circle.com/v2/messages/6?transactionHash=${burnTx}`)).json().catch(() => ({}))
  m = j.messages?.[0]
  if (m?.status === 'complete' && m.attestation?.startsWith('0x')) break
  say('waiting for Circle:', m?.status ?? 'not seen yet', new Date().toISOString())
  await new Promise((x) => setTimeout(x, 30_000))
}
say('attested')
const bytes = (hex) => xdr.ScVal.scvBytes(Buffer.from(hex.slice(2), 'hex'))
const tx = new TransactionBuilder(await s.getAccount(kp.publicKey()), { fee: BASE_FEE, networkPassphrase: PASS })
  .addOperation(new Contract(FORWARDER).call('mint_and_forward', bytes(m.message), bytes(m.attestation)))
  .setTimeout(60)
  .build()
const p = await s.prepareTransaction(tx)
p.sign(kp)
const sent = await s.sendTransaction(p)
for (let i = 0; i < 40; i++) {
  const r = await s.getTransaction(sent.hash)
  if (r.status === 'SUCCESS') break
  if (r.status === 'FAILED') throw new Error('mint failed')
  await new Promise((x) => setTimeout(x, 1000))
}
say('minted on Stellar', sent.hash)
const after = await h.loadAccount(kp.publicKey())
say('Stellar USDC balance', after.balances.find((b) => b.asset_code === 'USDC')?.balance)
