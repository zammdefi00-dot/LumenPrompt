'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Wallet as WalletIcon, Sparkles, LogOut, User, X } from 'lucide-react'
import { short } from '@/lib/chain'
import { useWallet } from '@/lib/wallet'

export function WalletButton() {
  const { wallet, balance, usdc, busy, error, startDemo, connectKit, disconnect } = useWallet()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false)
    addEventListener('mousedown', close)
    return () => removeEventListener('mousedown', close)
  }, [])

  if (wallet) {
    return (
      <div className="relative" ref={box}>
        <button className="btn btn-ghost h-10" onClick={() => setOpen((o) => !o)}>
          <span className="dot" />
          <span className="font-mono text-[13px]">{short(wallet.address)}</span>
          {balance !== null && <span className="text-muted text-[13px]">{balance.toFixed(0)} XLM{usdc !== null ? ` · $${usdc.toFixed(2)}` : ''}</span>}
        </button>
        {open && (
          <div className="card absolute right-0 mt-2 w-60 p-2 shadow-lg">
            <p className="label px-3 pt-2 pb-1">{wallet.kind === 'demo' ? 'Demo wallet · this browser' : 'Your wallet'}</p>
            <Link href={`/u/${wallet.address}`} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-soft">
              <User size={16} /> My prompts
            </Link>
            <button onClick={() => { disconnect(); setOpen(false) }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-soft">
              <LogOut size={16} /> Disconnect
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="relative" ref={box}>
      <button className="btn btn-accent h-10" onClick={() => setOpen(true)}>
        <WalletIcon size={16} /> Connect
      </button>
      {open && (
        <div className="card absolute right-0 mt-2 w-80 p-4 shadow-xl">
          <div className="mb-3 flex items-center justify-between">
            <p className="label">Connect</p>
            <button onClick={() => setOpen(false)} aria-label="Close" className="text-muted hover:text-ink"><X size={16} /></button>
          </div>
          <button disabled={busy} onClick={async () => { await startDemo(); setOpen(false) }} className="mb-2 flex w-full items-start gap-3 rounded-xl border border-line p-3 text-left hover:border-faint">
            <Sparkles size={18} className="mt-0.5 text-accent-deep" />
            <span>
              <b className="block text-sm text-ink">{busy ? 'Setting up…' : 'Use a demo wallet'}</b>
              <span className="text-[13px] text-muted">No install. Funded with test XLM in about 5 seconds.</span>
            </span>
          </button>
          <button disabled={busy} onClick={async () => { await connectKit(); setOpen(false) }} className="flex w-full items-start gap-3 rounded-xl border border-line p-3 text-left hover:border-faint">
            <WalletIcon size={18} className="mt-0.5 text-ink" />
            <span>
              <b className="block text-sm text-ink">Freighter or another wallet</b>
              <span className="text-[13px] text-muted">Switch your wallet to Testnet first.</span>
            </span>
          </button>
          {error && <p className="mt-3 text-[13px] text-red-600">{error}</p>}
        </div>
      )}
    </div>
  )
}
