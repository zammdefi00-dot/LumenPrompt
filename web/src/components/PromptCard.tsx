import Link from 'next/link'
import { GitFork, Tag } from 'lucide-react'
import { money, short, type Prompt } from '@/lib/chain'
import { Avatar } from './Avatar'

export function PromptCard({ p }: { p: Prompt }) {
  return (
    <Link href={`/p/${p.id}`} className="card group block overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-square overflow-hidden bg-soft">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/img/${p.id}`} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        <span className="label absolute left-3 top-3 rounded-md bg-white/90 px-2 py-1 text-ink">#{String(p.id).padStart(3, '0')}</span>
        {p.parent !== null && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md bg-ink/85 px-2 py-1 font-mono text-[11px] text-white">
            <GitFork size={12} /> remix of #{p.parent}
          </span>
        )}
      </div>
      <div className="p-4">
        <h3 className="truncate font-medium text-ink">{p.title}</h3>
        <div className="mt-3 flex items-center justify-between">
          <span className="flex items-center gap-2 text-[13px] text-muted">
            <Avatar address={p.creator} size={20} />
            <span className="font-mono">{short(p.creator)}</span>
          </span>
          {p.listed ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-1 font-mono text-[12px] font-semibold text-accent-ink">
              <Tag size={12} /> {money(p.price, p.currency)}
            </span>
          ) : (
            <span className="label">Not for sale</span>
          )}
        </div>
        <div className="mt-3 flex gap-4 border-t border-line pt-3 font-mono text-[11px] text-muted">
          <span>{p.sales} SOLD</span>
          <span>{p.remixes} REMIXES</span>
        </div>
      </div>
    </Link>
  )
}

export function PromptCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton aspect-square" />
      <div className="space-y-3 p-4">
        <div className="skeleton h-4 w-2/3 rounded" />
        <div className="skeleton h-4 w-1/3 rounded" />
      </div>
    </div>
  )
}
