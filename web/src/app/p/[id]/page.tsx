'use client'
import { Suspense, use, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Check, Copy, Eye, GitFork, Loader2, Lock, ShieldCheck, ShoppingCart, Tag } from 'lucide-react'
import { Avatar } from '@/components/Avatar'
import { buy, explain, getPrompt, getStable, hasAccess, isStable, listPrompt, money, short, STABLES, txUrl, unlist, type Currency, type Prompt } from '@/lib/chain'
import { CurrencyPicker } from '@/components/CurrencyPicker'
import { revealPrompt } from '@/lib/reveal'
import { useWallet } from '@/lib/wallet'

export default function PromptPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense>
      <PromptView params={params} />
    </Suspense>
  )
}

function PromptView({ params }: { params: Promise<{ id: string }> }) {
  const id = Number(use(params).id)
  const fresh = useSearchParams().get('new') === '1'
  const { wallet, balance, usdc, eurc, refreshBalance } = useWallet()
  const [p, setP] = useState<Prompt | null>(null)
  const [parent, setParent] = useState<Prompt | null>(null)
  const [missing, setMissing] = useState(false)
  const [access, setAccess] = useState<{ key: string; ok: boolean } | null>(null)
  const [text, setText] = useState<{ prompt: string; matches: boolean; zk?: boolean } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ msg: string; tx: string } | null>(null)
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState<Currency | null>(null)
  const [copied, setCopied] = useState(false)

  const load = useCallback(
    () =>
      getPrompt(id)
        .then((x) => {
          setP(x)
          setPrice((cur) => cur || String(x.price || 5))
          if (x.parent !== null) getPrompt(x.parent).then(setParent).catch(() => {})
        })
        .catch(() => setMissing(true)),
    [id],
  )
  useEffect(() => {
    getPrompt(id)
      .then((x) => {
        setP(x)
        setPrice((cur) => cur || String(x.price || 5))
        if (x.parent !== null) getPrompt(x.parent).then(setParent).catch(() => {})
      })
      .catch(() => setMissing(true))
  }, [id])
  const accessKey = wallet && p ? `${wallet.address}:${p.id}:${p.sales}` : ''
  useEffect(() => {
    if (!wallet || !p) return
    hasAccess(wallet.address, p.id)
      .then((ok) => setAccess({ key: `${wallet.address}:${p.id}:${p.sales}`, ok }))
      .catch(() => {})
  }, [wallet, p])
  const owned = !!access && access.key === accessKey && access.ok

  const isCreator = !!wallet && !!p && wallet.address === p.creator
  const stable = p && isStable(p.currency) ? p.currency : null
  const held = stable === 'USDC' ? (usdc ?? 0) : stable === 'EURC' ? (eurc ?? 0) : 0
  const short_ = stable !== null && held < (p?.price ?? 0)

  async function run(label: string, fn: () => Promise<{ hash: string }>, msg: string) {
    setError(null)
    setDone(null)
    setBusy(label)
    try {
      const r = await fn()
      setDone({ msg, tx: r.hash })
      await load()
      refreshBalance()
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(null)
    }
  }

  async function reveal() {
    if (!wallet) return
    setError(null)
    setBusy('reveal')
    try {
      setText(await revealPrompt(wallet, id))
    } catch (e) {
      setError(explain(e))
    } finally {
      setBusy(null)
    }
  }

  if (missing) {
    return (
      <div className="mx-auto max-w-6xl px-5 py-24">
        <p className="label">Not found</p>
        <h1 className="mt-3 text-3xl font-semibold text-ink">Prompt #{id} doesn&apos;t exist yet.</h1>
        <Link href="/market" className="btn btn-ghost mt-6">Back to the market</Link>
      </div>
    )
  }

  return (
    <div className="grid-bg border-b border-line">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 lg:grid-cols-[1.05fr_1fr]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="label">Prompt #{String(id).padStart(3, '0')}</p>
            <p className="label flex items-center gap-2 text-accent-deep">Minted on Stellar</p>
          </div>
          <div className="aspect-square bg-soft">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/img/${id}`} alt={p?.title ?? ''} className="h-full w-full object-cover" />
          </div>
        </div>

        <div>
          {fresh && (
            <p className="mb-5 flex items-center gap-2 rounded-lg border border-accent-deep/30 bg-accent/30 p-3 text-sm text-accent-ink">
              <Check size={16} /> Minted. This prompt is now recorded on Stellar with you as its creator.
            </p>
          )}
          {!p ? (
            <div className="space-y-4">
              <div className="skeleton h-10 w-3/4 rounded" />
              <div className="skeleton h-6 w-1/2 rounded" />
              <div className="skeleton h-40 rounded" />
            </div>
          ) : (
            <>
              <h1 className="text-4xl font-semibold tracking-tight text-ink">{p.title}</h1>
              <Link href={`/u/${p.creator}`} className="mt-4 inline-flex items-center gap-2 text-sm text-slate hover:text-ink">
                <Avatar address={p.creator} size={24} />
                Created by <span className="font-mono">{short(p.creator)}</span>
                {isCreator && <span className="label rounded bg-accent px-1.5 py-0.5 text-accent-ink">You</span>}
              </Link>
              {p.parent !== null && (
                <Link href={`/p/${p.parent}`} className="mt-3 flex items-center gap-2 text-sm text-muted hover:text-ink">
                  <GitFork size={14} /> Remix of #{p.parent}{parent ? ` “${parent.title}”` : ''}
                </Link>
              )}

              <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                {[
                  [p.listed ? (stable ? `${STABLES[stable].sign}${p.price.toFixed(2)}` : `${p.price}`) : '—', p.listed ? p.currency : 'Not for sale'],
                  [String(p.sales), 'Sold'],
                  [String(p.remixes), 'Remixes'],
                ].map(([n, l]) => (
                  <div key={l} className="card py-4">
                    <p className="text-2xl text-ink">{n}</p>
                    <p className="label mt-1">{l}</p>
                  </div>
                ))}
              </div>

              <div className="card mt-6 p-5">
                <p className="label flex items-center gap-2">{owned ? <Eye size={13} /> : <Lock size={13} />} The prompt</p>
                {text ? (
                  <>
                    <p className="mt-3 rounded-lg bg-soft p-4 font-mono text-[14px] leading-relaxed text-ink">{text.prompt}</p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className={`text-[12px] ${text.matches && text.zk !== false ? 'text-accent-deep' : 'text-red-600'}`}>
                        {text.matches ? '✓ Matches the fingerprint recorded on Stellar' : '✗ Does not match the on-chain fingerprint'}
                        {text.zk !== undefined && (text.zk ? ' and the ZK commitment' : ' ✗ but not the ZK commitment')}
                      </span>
                      <button
                        onClick={() => { navigator.clipboard.writeText(text.prompt); setCopied(true); setTimeout(() => setCopied(false), 1500) }}
                        className="inline-flex items-center gap-1 text-[13px] text-ink"
                      >
                        {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </>
                ) : owned ? (
                  <button onClick={reveal} disabled={busy !== null} className="btn btn-dark mt-4">
                    {busy === 'reveal' ? <Loader2 size={16} className="animate-spin" /> : <Eye size={16} />} Show the prompt
                  </button>
                ) : (
                  <p className="mt-3 select-none font-mono text-[14px] leading-relaxed text-faint blur-[5px]">
                    a cinematic portrait lit by neon, shot on 35mm, with soft grain and deep shadows, highly detailed
                  </p>
                )}
                <p className="mt-4 border-t border-line pt-3 font-mono text-[11px] text-muted break-all">SHA-256 {p.hash}</p>
              </div>

              {p.length > 0 && (
                <div className="card mt-4 flex items-start gap-3 p-4">
                  <ShieldCheck size={18} className="mt-0.5 shrink-0 text-accent-deep" />
                  <div>
                    <p className="text-sm text-ink">
                      Proven without showing it: <b>{p.words} words</b>, <b>{p.length} characters</b>.
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">
                      A zero-knowledge proof (Groth16) was checked by the contract on Stellar when this prompt was minted, so you know its size before you pay.
                    </p>
                    <p className="mt-2 font-mono text-[11px] text-muted break-all">Poseidon commitment {p.commitment}</p>
                  </div>
                </div>
              )}

              <div className="mt-6 space-y-3">
                {!wallet && <p className="rounded-lg bg-soft p-3 text-sm text-slate">Connect a wallet (top right) to buy or remix. The demo wallet takes 5 seconds.</p>}

                {wallet && !isCreator && !owned && p.listed && stable && short_ && (
                  <button
                    onClick={() => run('stable', () => getStable(wallet, stable, Math.ceil((p.price - held) * 100) / 100), `Swapped XLM for ${stable} on the Stellar testnet exchange.`)}
                    disabled={busy !== null}
                    className="btn btn-dark w-full justify-center"
                  >
                    {busy === 'stable' ? <Loader2 size={16} className="animate-spin" /> : <span className="font-mono">{STABLES[stable].sign}</span>}
                    Get {money(p.price - held, stable)} with XLM
                  </button>
                )}
                {wallet && !isCreator && !owned && p.listed && (
                  <button
                    onClick={() => run('buy', () => buy(wallet, id), `Bought. ${money(p.price * (p.parent !== null ? 0.85 : 0.95), p.currency)} went straight to the creator.`)}
                    disabled={busy !== null || short_}
                    className="btn btn-accent w-full justify-center"
                  >
                    {busy === 'buy' ? <Loader2 size={16} className="animate-spin" /> : <ShoppingCart size={16} />}
                    Buy for {money(p.price, p.currency)}
                  </button>
                )}
                {wallet && !isCreator && !owned && !p.listed && <p className="text-sm text-muted">The creator hasn&apos;t put this prompt up for sale.</p>}
                {wallet && !isCreator && balance !== null && !owned && p.listed && p.currency === 'XLM' && balance < p.price + 1 && <p className="text-[13px] text-red-600">You need about {p.price + 1} XLM. You have {balance.toFixed(2)}.</p>}
                {wallet && !isCreator && !owned && p.listed && stable && (
                  <p className="text-[13px] text-muted">You have {money(held, stable)}. Testnet {stable} comes from Circle&apos;s test issuer; the swap uses the Stellar exchange.</p>
                )}

                {wallet && owned && (
                  <Link href={`/create?remix=${id}`} className="btn btn-ghost w-full justify-center"><GitFork size={16} /> Remix this prompt</Link>
                )}

                {isCreator && (
                  <div className="card p-4">
                    <p className="label">Sell it</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" className="input w-28 font-mono" aria-label={`Price in ${currency ?? p.currency}`} />
                      <CurrencyPicker value={currency ?? p.currency} onChange={setCurrency} />
                      <button
                        onClick={() => run('list', () => listPrompt(wallet!, id, Number(price), currency ?? p.currency, parent?.creator), `Listed for ${money(Number(price), currency ?? p.currency)}.`)}
                        disabled={busy !== null || !(Number(price) > 0) || (p.parent !== null && !parent)}
                        className="btn btn-accent"
                      >
                        {busy === 'list' ? <Loader2 size={16} className="animate-spin" /> : <Tag size={16} />} {p.listed ? 'Change price' : 'List it'}
                      </button>
                      {p.listed && (
                        <button onClick={() => run('unlist', () => unlist(wallet!, id), 'Taken off the market.')} disabled={busy !== null} className="btn btn-ghost">
                          Take it off
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {done && (
                <p className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-accent-deep/30 bg-accent/30 p-3 text-sm text-accent-ink">
                  <span className="flex items-center gap-2"><Check size={16} /> {done.msg}</span>
                  <a href={txUrl(done.tx)} target="_blank" rel="noreferrer" className="shrink-0 font-mono text-[12px] underline">View tx ↗</a>
                </p>
              )}
              {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
