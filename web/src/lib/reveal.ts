'use client'
import { revealMessage } from './messages'
import type { Wallet } from './wallet'

/** Ask the server to open a prompt. The wallet signs a short message to prove who is asking. */
export async function revealPrompt(wallet: Wallet, id: number): Promise<{ prompt: string; matches: boolean; zk?: boolean; salt?: string }> {
  const at = new Date().toISOString()
  const signature = await wallet.signMessage(revealMessage(id, wallet.address, at))
  const r = await fetch('/api/reveal', {
    method: 'POST',
    body: JSON.stringify({ id, address: wallet.address, at, signature }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(j.error ?? 'Could not open the prompt.')
  return j
}
