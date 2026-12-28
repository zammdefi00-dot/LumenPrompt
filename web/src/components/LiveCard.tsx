'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { contractUrl, money, NET, short, page, type Prompt } from '@/lib/chain'

/** The market summary on the home page, read from the contract. */
export function LiveCard() {
  const [items, setItems] = useState<Prompt[] | null>(null)
  useEffect(() => {
    page(0, 30).then(setItems).catch(() => setItems([]))
  }, [])
  const minted = items?.[0]?.id ?? 0
  const sales = items?.reduce((n, p) => n + p.sales, 0) ?? 0
  const remixes = items?.filter((p) => p.parent !== null).length ?? 0
  const latest = items?.[0]
  const v = (n: number) => (items ? String(n) : '–')

  return (
    <div className="overflow-hidden rounded-2xl bg-ink text-white shadow-[0_40px_80px_-40px_rgba(11,16,32,0.6)]">
      <Link href={latest ? `/p/${latest.id}` : '/create'} className="group relative block aspect-[16/10] bg-[#141a2e]">
        {latest && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/img/${latest.id}`} alt={latest.title} className="h-full w-full object-cover" />
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/70 to-transparent p-5 pt-16">
          <p className="font-mono text-[11px] tracking-[0.18em] text-accent uppercase">Newest prompt · #{latest ? String(latest.id).padStart(3, '0') : '000'}</p>
          <p className="mt-1.5 flex items-center justify-between gap-3 text-xl font-semibold tracking-tight">
            <span className="truncate">{latest ? latest.title : items ? 'Mint the first prompt' : 'Reading the contract…'}</span>
            <ArrowUpRight size={20} className="shrink-0 text-accent transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </p>
          {latest && (
            <p className="mt-1 font-mono text-[12px] text-white/60">
              by {short(latest.creator)} · {latest.listed ? money(latest.price, latest.currency) : 'not for sale'}
            </p>
          )}
        </div>
      </Link>

      <div className="grid grid-cols-3 divide-x divide-white/10 border-b border-white/10">
        {[
          [v(minted), 'prompts'],
          [v(sales), 'sales'],
          [v(remixes), 'remixes'],
        ].map(([n, l]) => (
          <div key={l} className="px-5 py-4">
            <p className="text-3xl font-semibold tracking-tight">{n}</p>
            <p className="mt-0.5 font-mono text-[11px] tracking-[0.14em] text-white/50 uppercase">{l}</p>
          </div>
        ))}
      </div>

      <div className="px-5 py-4">
        <div className="flex h-2 overflow-hidden rounded-full">
          <span className="w-[95%] bg-accent" />
          <span className="w-[5%] bg-white/25" />
        </div>
        <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-white/60">
          <span><b className="font-semibold text-accent">95%</b> to the creator, every sale</span>
          <a href={contractUrl()} target="_blank" rel="noreferrer" className="hover:text-white">
            {short(NET.contract)} ↗
          </a>
        </div>
      </div>
    </div>
  )
}
