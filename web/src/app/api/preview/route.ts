import { renderImage } from '@/lib/image'
import { open } from '@/lib/seal'

export const maxDuration = 60

/** Renders the image for a sealed prompt that hasn't been minted yet. */
export async function GET(req: Request) {
  const t = new URL(req.url).searchParams.get('t') ?? ''
  try {
    return await renderImage(open(Buffer.from(t, 'base64url')))
  } catch {
    return new Response('Not a valid preview', { status: 400 })
  }
}
