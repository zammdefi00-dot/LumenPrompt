'use client'
import { useEffect, useState } from 'react'
import { page, type Prompt } from '@/lib/chain'
import { PromptCard, PromptCardSkeleton } from './PromptCard'

export function Latest({ limit = 6 }: { limit?: number }) {
  const [items, setItems] = useState<Prompt[] | null>(null)
  useEffect(() => {
    page(0, limit).then(setItems).catch(() => setItems([]))
  }, [limit])
  if (items && items.length === 0) return <p className="text-muted">No prompts yet. Be the first creator.</p>
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items ? items.map((p) => <PromptCard key={p.id} p={p} />) : Array.from({ length: limit }, (_, i) => <PromptCardSkeleton key={i} />)}
    </div>
  )
}
