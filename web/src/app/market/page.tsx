'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { Feed } from '@/components/Feed'
import { PromptCard, PromptCardSkeleton } from '@/components/PromptCard'
import { page, type Prompt } from '@/lib/chain'

const TABS = [
  ['all', 'All'],
  ['sale', 'For sale'],
  ['remix', 'Remixes'],
  ['top', 'Most sold'],
] as const

export default function Market() {
  const [items, setItems] = useState<Prompt[] | null>(null)
  const [more, setMore] = useState(true)
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('all')
  const [error, setError] = useState(false)

  useEffect(() => {
    page(0, 30)
      .then((x) => { setItems(x); setMore(x.length === 30) })
      .catch(() => setError(true))
  }, [])

  async function loadMore() {
    if (!items?.length) return
    const next = await page(items[items.length - 1].id, 30)
    setItems([...items, ...next])
    setMore(next.length === 30)
  }

  const shown = useMemo(() => {
    if (!items) return null
    if (tab === 'sale') return items.filter((p) => p.listed)
    if (tab === 'remix') return items.filter((p) => p.parent !== null)
    if (tab === 'top') return [...items].sort((a, b) => b.sales - a.sales || b.remixes - a.remixes)
    return items
  }, [items, tab])

  return (
    <div className="grid-bg border-b border-line">
      <div className="mx-auto max-w-6xl px-5 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="label">Market</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-ink">
              Prompts worth <span className="mark">paying for.</span>
            </h1>
          </div>
          <Link href="/create" className="btn btn-accent"><Plus size={16} /> New prompt</Link>
        </div>

        <div className="mt-8 flex gap-1 rounded-xl border border-line bg-white p-1 w-fit">
          {TABS.map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-4 py-2 text-sm ${tab === k ? 'bg-ink text-white' : 'text-slate hover:text-ink'}`}>
              {l}
            </button>
          ))}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
          <div>
            {error && <p className="text-muted">Couldn&apos;t reach the network. Refresh to try again.</p>}
            {shown && shown.length === 0 && <p className="card p-6 text-muted">Nothing here yet.</p>}
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {shown ? shown.map((p) => <PromptCard key={p.id} p={p} />) : Array.from({ length: 6 }, (_, i) => <PromptCardSkeleton key={i} />)}
            </div>
            {items && more && (
              <button onClick={loadMore} className="btn btn-ghost mx-auto mt-8 flex">Load more</button>
            )}
          </div>
          <div className="space-y-4">
            <Feed />
            <div className="card p-5 text-[13px] leading-relaxed text-muted">
              <p className="label mb-2">What you buy</p>
              The exact prompt text, the right to use it, and the right to remix it. The creator keeps the credit, and earns 10% of every remix sale.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
