'use client'
import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, GitFork, Loader2, RefreshCw, Sparkles } from 'lucide-react'
import { explain, getPrompt, listPrompt, mint, type Currency, type ZkProof } from '@/lib/chain'
import { CurrencyPicker } from '@/components/CurrencyPicker'
import { revealPrompt } from '@/lib/reveal'
import { useWallet } from '@/lib/wallet'

type Draft = { preview: string; sealed: string; hash: string; zk: ZkProof }

const IDEAS = [
  'A koi fish made of stained glass swimming through a neon-lit rainy alley, cinematic, 35mm',
  'Isometric tiny greenhouse on the moon, soft morning light, pastel palette, highly detailed',
  'Portrait of an astronaut made of origami paper, studio lighting, white background',
]

export default function CreatePage() {
  return (
    <Suspense>
      <Create />
    </Suspense>
  )
}

function Create() {
  const router = useRouter()
  const params = useSearchParams()
  const remixOf = params.get('remix') ? Number(params.get('remix')) : null
  const { wallet, refreshBalance } = useWallet()

  const [prompt, setPrompt] = useState('')
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('5')
  const [currency, setCurrency] = useState<Currency>('XLM')
  const [parentCreator, setParentCreator] = useState<string | null>(null)
  const [sell, setSell] = useState(true)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [step, setStep] = useState<'idle' | 'generating' | 'minting' | 'listing'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [parentTitle, setParentTitle] = useState<string | null>(null)

  // Remix: open the original prompt (the wallet must own or have bought it).
  useEffect(() => {
    if (!remixOf || !wallet) return
    getPrompt(remixOf)
      .then((p) => {
        setParentTitle(p.title)
        setParentCreator(p.creator)
      })
      .catch(() => {})
    revealPrompt(wallet, remixOf)
      .then((r) => setPrompt((cur) => cur || r.prompt))
      .catch((e) => setError(explain(e)))
  }, [remixOf, wallet])

  async function generate() {
    setError(null)
    setStep('generating')
    setLoaded(false)
    try {
      const r = await fetch('/api/generate', { method: 'POST', body: JSON.stringify({ prompt }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error)
      setDraft(j)
      if (!title) setTitle(prompt.split(/[,.]/)[0].slice(0, 60))
    } catch (e) {
      setError(explain(e))
    } finally {
      setStep('idle')
    }
  }

  async function publish() {
    if (!wallet || !draft) return
    setError(null)
    try {
      setStep('minting')
      const { id } = await mint(wallet, {
        title: title.trim(),
        image: `lumenprompt:pollinations:flux:768`,
        hash: draft.hash,
        sealed: draft.sealed,
        parent: remixOf,
        zk: draft.zk,
      })
      if (sell && Number(price) > 0) {
        setStep('listing')
        try {
          await listPrompt(wallet, id, Number(price), currency, parentCreator)
        } catch (e) {
          // The prompt is minted either way; it can be listed from its page.
          router.push(`/p/${id}?new=1`)
          throw e
        }
      }
      refreshBalance()
      router.push(`/p/${id}?new=1`)
    } catch (e) {
      setError(explain(e))
      setStep('idle')
    }
  }

  const busy = step !== 'idle'
  const ready = prompt.trim().length >= 8

  return (
    <div className="grid-bg min-h-[calc(100vh-64px)] border-b border-line">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 lg:grid-cols-[1fr_1fr]">
        <div>
          <p className="label">{remixOf ? 'Remix' : 'Create'}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">
            {remixOf ? <>Remix <span className="mark">#{remixOf}</span></> : <>Write a prompt. <span className="mark">Own it.</span></>}
          </h1>
          {remixOf && (
            <p className="mt-3 flex items-center gap-2 text-sm text-muted">
              <GitFork size={14} /> Starting from “{parentTitle ?? '…'}”. Its creator gets 10% of every sale of your remix.
            </p>
          )}

          <div className="card mt-8 p-5">
            <label className="label" htmlFor="prompt">Your prompt</label>
            <textarea
              id="prompt"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={6}
              maxLength={1000}
              placeholder="Describe the image you want…"
              className="input mt-2 resize-none font-mono text-[14px] leading-relaxed"
            />
            <div className="mt-2 flex items-center justify-between text-[12px] text-faint">
              <span>Only you and your buyers will ever see this text.</span>
              <span className="font-mono">{prompt.length}/1000</span>
            </div>
            {!prompt && !remixOf && (
              <div className="mt-4 flex flex-wrap gap-2">
                {IDEAS.map((i) => (
                  <button key={i} onClick={() => setPrompt(i)} className="rounded-lg border border-line bg-soft px-3 py-1.5 text-left text-[12px] text-slate hover:border-faint">
                    {i.slice(0, 44)}…
                  </button>
                ))}
              </div>
            )}
            <button onClick={generate} disabled={!ready || busy} className="btn btn-dark mt-5 w-full justify-center">
              {step === 'generating' ? <Loader2 size={16} className="animate-spin" /> : draft ? <RefreshCw size={16} /> : <Sparkles size={16} />}
              {draft ? 'Generate again' : 'Generate image'}
            </button>
          </div>

          {draft && (
            <div className="card mt-4 p-5">
              <label className="label" htmlFor="title">Title (public)</label>
              <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className="input mt-2" />
              <label className="mt-5 flex items-center gap-3 text-sm text-ink">
                <input type="checkbox" checked={sell} onChange={(e) => setSell(e.target.checked)} className="h-4 w-4 accent-[#4d7c00]" />
                Put it on the market
              </label>
              {sell && (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" className="input w-28 font-mono" aria-label={`Price in ${currency}`} />
                  <CurrencyPicker value={currency} onChange={setCurrency} />
                  <span className="text-sm text-muted">you get {(Number(price || 0) * (remixOf ? 0.85 : 0.95)).toFixed(2)} {currency} per sale</span>
                </div>
              )}
              {wallet ? (
                <button onClick={publish} disabled={busy || !title.trim() || !loaded} className="btn btn-accent mt-5 w-full justify-center">
                  {busy ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                  {step === 'minting' ? 'Minting on Stellar…' : step === 'listing' ? 'Listing…' : 'Mint on Stellar'}
                </button>
              ) : (
                <p className="mt-5 rounded-lg bg-soft p-3 text-sm text-slate">Connect a wallet (top right) to mint. The demo wallet takes 5 seconds.</p>
              )}
            </div>
          )}
          {error && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </div>

        <div className="lg:pt-[92px]">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="label">Preview</p>
              <p className="label">768 × 768</p>
            </div>
            <div className="relative aspect-square bg-soft">
              {draft ? (
                <>
                  {!loaded && <div className="skeleton absolute inset-0 flex items-center justify-center"><span className="label">Rendering… about 10 seconds</span></div>}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img key={draft.preview} src={draft.preview} alt="Your generated image" onLoad={() => setLoaded(true)} className={`h-full w-full object-cover transition-opacity ${loaded ? 'opacity-100' : 'opacity-0'}`} />
                </>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                  <Sparkles className="text-faint" />
                  <p className="label">Your image appears here</p>
                </div>
              )}
            </div>
            {draft && (
              <div className="border-t border-line px-4 py-3 font-mono text-[11px] text-muted">
                PROMPT FINGERPRINT {draft.hash.slice(0, 16)}… · ZK PROOF READY: {draft.zk.words} WORDS, {draft.zk.length} CHARACTERS
              </div>
            )}
          </div>
          <p className="mt-4 text-[13px] text-muted">
            What goes on Stellar: the title, a SHA-256 fingerprint of your prompt, an encrypted copy of it, you as the creator, and a zero-knowledge proof of its length and word count that the contract checks.{' '}
            <Link href="/#split" className="underline">How you get paid</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
