'use client'
import { useCallback, useEffect, useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import type { Hex } from 'viem'
import { explain, hasUsdcTrust, sendOp, trustUsdc, txUrl } from '@/lib/chain'
import { allowanceData, approveData, attestation, BASE_SEPOLIA, balanceData, burnData, evmTxUrl, mintOp, toUnits } from '@/lib/cctp'
import { useWallet } from '@/lib/wallet'

type Eth = { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> }
const eth = () => (globalThis as { ethereum?: Eth }).ethereum
const KEY = 'lp.bridge'
type Saved = { burnTx: string; stellar: string; amount: number; minted?: string }

async function ensureBase(e: Eth) {
  try {
    await e.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: BASE_SEPOLIA.hexChainId }] })
  } catch {
    await e.request({
      method: 'wallet_addEthereumChain',
      params: [{ chainId: BASE_SEPOLIA.hexChainId, chainName: BASE_SEPOLIA.name, rpcUrls: [BASE_SEPOLIA.rpc], nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }, blockExplorerUrls: [BASE_SEPOLIA.explorer] }],
    })
  }
}
const call = async (e: Eth, to: Hex, data: Hex) => BigInt((await e.request({ method: 'eth_call', params: [{ to, data }, 'latest'] })) as string)
async function waitReceipt(e: Eth, hash: string) {
  for (let i = 0; i < 90; i++) {
    const r = (await e.request({ method: 'eth_getTransactionReceipt', params: [hash] })) as { status: string } | null
    if (r) {
      if (r.status !== '0x1') throw new Error('The Base Sepolia transaction failed.')
      return
    }
    await new Promise((res) => setTimeout(res, 2000))
  }
  throw new Error('Base Sepolia is slow. Check the transaction in the explorer.')
}

export function Bridge() {
  const { wallet, refreshBalance } = useWallet()
  const [evm, setEvm] = useState<Hex | null>(null)
  const [evmUsdc, setEvmUsdc] = useState<number | null>(null)
  const [amount, setAmount] = useState('1')
  const [saved, setSaved] = useState<Saved | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [ready, setReady] = useState<{ message: Hex; attestation: Hex } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [resume, setResume] = useState('')

  useEffect(() => {
    const s = localStorage.getItem(KEY)
    if (s) Promise.resolve().then(() => setSaved(JSON.parse(s) as Saved))
  }, [])
  const save = (s: Saved | null) => {
    setSaved(s)
    if (s) localStorage.setItem(KEY, JSON.stringify(s))
    else localStorage.removeItem(KEY)
  }

  // Poll Circle for the attestation while a burn is waiting.
  useEffect(() => {
    if (!saved || saved.minted) return
    let alive = true
    const tick = async () => {
      const a = await attestation(saved.burnTx).catch(() => null)
      if (!alive || !a) return
      if (a.status === 'complete') {
        setReady({ message: a.message, attestation: a.attestation })
        setStatus('Circle has attested the burn. Mint it on Stellar.')
      } else setStatus(a.detail)
    }
    tick()
    const t = setInterval(tick, 15_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [saved])

  const refreshEvm = useCallback(async (addr: Hex) => {
    const e = eth()
    if (!e) return
    setEvmUsdc(Number(await call(e, BASE_SEPOLIA.usdc, balanceData(addr))) / 1e6)
  }, [])

  async function step(label: string, fn: () => Promise<void>) {
    setError(null)
    setBusy(label)
    try {
      await fn()
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(null)
    }
  }

  const connectEvm = () =>
    step('evm', async () => {
      const e = eth()
      if (!e) throw new Error('No EVM wallet found. Install MetaMask (or another browser wallet) to burn on Base Sepolia.')
      const [a] = (await e.request({ method: 'eth_requestAccounts' })) as Hex[]
      await ensureBase(e)
      setEvm(a)
      await refreshEvm(a)
    })

  const burn = () =>
    step('burn', async () => {
      const e = eth()!
      if (!wallet || !evm) return
      await ensureBase(e)
      // The forwarder can only hand USDC to a Stellar account that can hold it.
      if (!(await hasUsdcTrust(wallet.address))) await trustUsdc(wallet)
      const units = toUnits(Number(amount))
      if ((await call(e, BASE_SEPOLIA.usdc, allowanceData(evm))) < units) {
        const approve = (await e.request({ method: 'eth_sendTransaction', params: [{ from: evm, to: BASE_SEPOLIA.usdc, data: approveData(units) }] })) as string
        setStatus('Approving USDC on Base Sepolia…')
        await waitReceipt(e, approve)
      }
      const tx = (await e.request({ method: 'eth_sendTransaction', params: [{ from: evm, to: BASE_SEPOLIA.tokenMessenger, data: burnData(units, wallet.address) }] })) as string
      setStatus('Burning on Base Sepolia…')
      await waitReceipt(e, tx)
      save({ burnTx: tx, stellar: wallet.address, amount: Number(amount) })
      await refreshEvm(evm)
    })

  const mint = () =>
    step('mint', async () => {
      if (!wallet || !ready || !saved) return
      const r = await sendOp(wallet, mintOp(ready.message, ready.attestation))
      save({ ...saved, minted: r.hash })
      setReady(null)
      refreshBalance()
    })

  const n = Number(amount)
  const canBurn = !!wallet && !!evm && n > 0 && (evmUsdc ?? 0) >= n

  return (
    <div className="card p-5">
      {!saved ? (
        <div className="space-y-4">
          <p className="label">1 · Burn on Base Sepolia</p>
          <p className="text-sm text-slate">
            To: {wallet ? <span className="font-mono">{wallet.address.slice(0, 6)}…{wallet.address.slice(-4)}</span> : 'connect a Stellar wallet (top right) first'}
          </p>
          {!evm ? (
            <button onClick={connectEvm} disabled={busy !== null} className="btn btn-dark">
              {busy === 'evm' && <Loader2 size={16} className="animate-spin" />} Connect an EVM wallet
            </button>
          ) : (
            <p className="text-sm text-slate">
              From <span className="font-mono">{evm.slice(0, 6)}…{evm.slice(-4)}</span> on Base Sepolia · {evmUsdc === null ? '…' : `${evmUsdc.toFixed(2)} USDC`}
            </p>
          )}
          <div className="flex items-center gap-3">
            <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" className="input w-28 font-mono" aria-label="USDC to bring over" />
            <span className="font-mono text-sm text-muted">USDC</span>
            <button onClick={burn} disabled={busy !== null || !canBurn} className="btn btn-accent">
              {busy === 'burn' && <Loader2 size={16} className="animate-spin" />} Burn and send to Stellar
            </button>
          </div>
          <div className="border-t border-line pt-4">
            <p className="label">Already burned?</p>
            <div className="mt-2 flex gap-2">
              <input value={resume} onChange={(e) => setResume(e.target.value.trim())} placeholder="0x… burn transaction on Base Sepolia" className="input flex-1 font-mono text-[12px]" />
              <button onClick={() => wallet && /^0x[0-9a-fA-F]{64}$/.test(resume) && save({ burnTx: resume, stellar: wallet.address, amount: 0 })} disabled={!wallet || !/^0x[0-9a-fA-F]{64}$/.test(resume)} className="btn btn-ghost">
                Resume
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="label">{saved.minted ? 'Done' : ready ? '3 · Mint on Stellar' : '2 · Circle is attesting'}</p>
          <p className="text-sm text-slate">
            Burn: <a href={evmTxUrl(saved.burnTx)} target="_blank" rel="noreferrer" className="font-mono underline">{saved.burnTx.slice(0, 10)}…</a>
            {saved.amount > 0 && <> · {saved.amount} USDC</>} → <span className="font-mono">{saved.stellar.slice(0, 6)}…{saved.stellar.slice(-4)}</span>
          </p>
          {saved.minted ? (
            <p className="flex items-center gap-2 rounded-lg border border-accent-deep/30 bg-accent/30 p-3 text-sm text-accent-ink">
              <Check size={16} /> Minted on Stellar.{' '}
              <a href={txUrl(saved.minted)} target="_blank" rel="noreferrer" className="font-mono text-[12px] underline">View tx ↗</a>
            </p>
          ) : (
            <>
              <p className="flex items-center gap-2 text-sm text-slate">{!ready && <Loader2 size={14} className="animate-spin" />} {status ?? 'Asking Circle…'}</p>
              <button onClick={mint} disabled={!ready || !wallet || busy !== null} className="btn btn-accent">
                {busy === 'mint' && <Loader2 size={16} className="animate-spin" />} Mint USDC on Stellar
              </button>
            </>
          )}
          <button onClick={() => { save(null); setReady(null); setStatus(null) }} className="text-[13px] text-muted underline">Start another transfer</button>
        </div>
      )}
      {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  )
}
