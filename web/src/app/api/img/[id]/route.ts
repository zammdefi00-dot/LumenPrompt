import { getPrompt } from '@/lib/chain'
import { renderImage } from '@/lib/image'
import { open } from '@/lib/seal'

export const maxDuration = 60

/** The image of a minted prompt, rebuilt from what is recorded on Stellar. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  if (!Number.isInteger(id) || id < 1) return new Response('Bad id', { status: 400 })
  try {
    const p = await getPrompt(id)
    return await renderImage(open(Buffer.from(p.sealed, 'base64')))
  } catch {
    return new Response('Not found', { status: 404 })
  }
}
