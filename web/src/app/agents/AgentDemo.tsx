'use client'
import { useState } from 'react'
import { Bot, Loader2, Play } from 'lucide-react'
import { Keypair, TransactionBuilder } from '@stellar/stellar-sdk'
import { explain, getUsdc, NET, signBuy, txUrl, type Signer } from '@/lib/chain'

type Line = { t: 'say' | 'http' | 'ok' | 'err' | 'prompt'; text: string; href?: string }

const b64 = (s: string) => btoa(unescape(encodeURIComponent(s)))
const unb64 = (s: string) => decodeURIComponent(escape(atob(s)))

/** Runs a real agent in this browser: its own new wallet, a 402, a payment, a prompt. */
export function AgentDemo() {
  const [lines, setLines] = useState<Line[]>([])
  const [busy, setBusy] = useState(false)
  const log = (l: Line) => setLines((cur) => [...cur, l])

  async function run() {
    setLines([])
    setBusy(true)
    try {
      const kp = Keypair.random()
      const agent: Signer = {
        address: kp.publicKey(),
        signTx: async (x) => {
          const tx = TransactionBuilder.fromXDR(x, NET.passphrase)
          tx.sign(kp)
          return tx.toXDR()
        },
      }
      log({ t: 'say', text: `New agent wallet ${kp.publicKey().slice(0, 6)}…${kp.publicKey().slice(-4)}, funding it with test XLM` })
      await fetch(`https://friendbot.stellar.org/?addr=${kp.publicKey()}`)

      const catalog = await (await fetch('/api/agent/prompts')).json()
      type Item = { id: number; title: string; price: number; currency: string; url: string; proven?: { words: number; length: number } }
      const items = catalog.prompts as Item[]
      // Only prompts with at least 10 words, as proven in zero knowledge: the agent checks before it pays.
      const usdc = items.filter((p) => p.currency === 'USDC' && (p.proven?.words ?? 0) >= 10)
      const pick = usdc[Math.floor(Math.random() * usdc.length)] ?? items[0]
      log({ t: 'http', text: `GET /api/agent/prompts → ${items.length} prompts for sale` })
      log({ t: 'say', text: `Wants #${pick.id} “${pick.title}”: ${pick.proven?.words} words, ${pick.proven?.length} characters (ZK-proven, so no need to trust the seller)` })

      const first = await fetch(`/api/agent/prompts/${pick.id}`)
      const need = await first.json()
      const req = need.accepts[0]
      log({ t: 'http', text: `GET /api/agent/prompts/${pick.id} → ${first.status} Payment Required: ${Number(req.maxAmountRequired) / 1e7} ${req.assetSymbol}, call ${req.extra.method}() on ${req.payTo.slice(0, 6)}…` })

      if (req.assetSymbol === 'USDC') {
        const swap = await getUsdc(agent, Number(req.maxAmountRequired) / 1e7)
        log({ t: 'ok', text: `Swapped XLM for ${Number(req.maxAmountRequired) / 1e7} USDC on the Stellar exchange`, href: txUrl(swap.hash) })
      }

      const signed = await signBuy(agent, pick.id)
      log({ t: 'say', text: 'Signed buy() and resent the request with X-PAYMENT' })
      const payment = b64(JSON.stringify({ x402Version: 1, scheme: 'exact', network: 'stellar-testnet', payload: { transaction: signed } }))
      const paid = await fetch(`/api/agent/prompts/${pick.id}`, { headers: { 'x-payment': payment } })
      const body = await paid.json()
      if (!paid.ok) throw new Error(body.error)
      const receipt = JSON.parse(unb64(paid.headers.get('x-payment-response') ?? ''))
      log({ t: 'http', text: `→ ${paid.status} OK, X-PAYMENT-RESPONSE success=${receipt.success}` })
      log({ t: 'ok', text: `Paid ${body.paid.amount} ${body.paid.currency}; ${body.paid.toCreator} went to the creator`, href: txUrl(receipt.transaction) })
      log({ t: 'prompt', text: body.prompt })
      log({ t: body.matchesOnChainFingerprint ? 'ok' : 'err', text: body.matchesOnChainFingerprint ? 'Prompt matches the fingerprint recorded on Stellar' : 'Prompt does not match the on-chain fingerprint' })
    } catch (e) {
      log({ t: 'err', text: explain(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-ink text-white shadow-[0_40px_80px_-40px_rgba(11,16,32,0.6)]">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
        <p className="flex items-center gap-2 font-mono text-[12px] tracking-[0.14em] text-white/60 uppercase"><Bot size={14} className="text-accent" /> Live agent</p>
        <button onClick={run} disabled={busy} className="btn btn-accent py-1.5 text-[14px]">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />} {busy ? 'Running…' : lines.length ? 'Run again' : 'Run an agent'}
        </button>
      </div>
      <div className="min-h-[340px] space-y-2.5 p-5 font-mono text-[13px] leading-relaxed">
        {lines.length === 0 && (
          <p className="text-white/50">
            Press <span className="text-accent">Run an agent</span>. A new agent wallet is made in this browser, asks for a prompt, gets 402, pays on Stellar testnet, and reads the prompt. About 20 seconds.
          </p>
        )}
        {lines.map((l, i) => (
          <p
            key={i}
            className={
              l.t === 'http' ? 'text-signal' : l.t === 'ok' ? 'text-accent' : l.t === 'err' ? 'text-red-400' : l.t === 'prompt' ? 'rounded-lg bg-white/5 p-3 text-white' : 'text-white/75'
            }
          >
            {l.t === 'prompt' ? '' : l.t === 'http' ? '⇄ ' : l.t === 'ok' ? '✓ ' : l.t === 'err' ? '✗ ' : '› '}
            {l.text}
            {l.href && (
              <a href={l.href} target="_blank" rel="noreferrer" className="ml-2 text-white/50 underline hover:text-white">tx ↗</a>
            )}
          </p>
        ))}
        {busy && <p className="text-white/40">…</p>}
      </div>
    </div>
  )
}
