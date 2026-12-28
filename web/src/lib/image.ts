import 'server-only'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Secret } from './seal'

/**
 * Images are made off-chain by Pollinations (free, no API key). The same prompt and seed give
 * the same picture, so only the sealed prompt and seed are stored, never a file.
 * If the service is down, a placeholder is drawn so the demo still works.
 */
const SIZE = 768

// The free service refuses bursts, so ask it for at most two images at a time, and keep
// what it returns in memory so the same picture is fetched once per server instance.
const MAX_AT_ONCE = 2
let running = 0
const waiting: (() => void)[] = []
const cache = new Map<string, { type: string; bytes: ArrayBuffer }>()

async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= MAX_AT_ONCE) await new Promise<void>((r) => waiting.push(r))
  running++
  try {
    return await fn()
  } finally {
    running--
    waiting.shift()?.()
  }
}

const HIT = { 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable' }

export async function renderImage({ p, s }: Secret): Promise<Response> {
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(p)}?width=${SIZE}&height=${SIZE}&seed=${s}&nologo=true&model=flux`
  const kept = cache.get(url) ?? (await fromDisk(url))
  if (kept) {
    cache.set(url, kept)
    return new Response(kept.bytes, { headers: { 'content-type': kept.type, ...HIT } })
  }

  const got = await slot(async () => {
    const started = Date.now()
    for (let attempt = 0; attempt < 4 && Date.now() - started < 45_000; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, 2_500 * attempt))
      try {
        const key = process.env.POLLINATIONS_KEY
        const res = await fetch(url, {
          headers: key ? { authorization: `Bearer ${key}` } : undefined,
          signal: AbortSignal.timeout(50_000 - (Date.now() - started)),
        })
        const type = res.headers.get('content-type') ?? ''
        if (res.ok && type.startsWith('image/')) return { type, bytes: await res.arrayBuffer() }
        // 402/429 mean "busy", 5xx a hiccup: both are worth another try
        if (res.status !== 429 && res.status !== 402 && res.status < 500) break
      } catch {
        // timed out or network error: try again while time remains
      }
    }
    return null
  })
  if (got) {
    if (cache.size > 300) cache.delete(cache.keys().next().value!)
    cache.set(url, got)
    await toDisk(url, got.bytes)
    return new Response(got.bytes, { headers: { 'content-type': got.type, ...HIT } })
  }
  // not cached, so the next visit tries the real image again
  return new Response(placeholder(s), {
    headers: { 'content-type': 'image/svg+xml', 'cache-control': 'no-store', 'x-lp-fallback': '1' },
  })
}

// Rendered images are also kept as files in public/renders, named by a hash of the request
// (which can't be turned back into the prompt). They ship with the site, so the images of
// prompts already minted load even when the free service is at its limit
// (one image every 45 seconds per network without a key).
const RENDERS = path.join(process.cwd(), 'public', 'renders')
const fileOf = (url: string) => path.join(RENDERS, createHash('sha256').update(url).digest('hex').slice(0, 32) + '.jpg')

async function fromDisk(url: string) {
  try {
    const b = await readFile(fileOf(url))
    return { type: 'image/jpeg', bytes: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer }
  } catch {
    return null
  }
}

async function toDisk(url: string, bytes: ArrayBuffer) {
  // Only while developing: a deployed site's files are read-only.
  if (process.env.NODE_ENV === 'production') return
  await mkdir(RENDERS, { recursive: true }).catch(() => {})
  await writeFile(fileOf(url), Buffer.from(bytes)).catch(() => {})
}

function placeholder(seed: number): string {
  const h = seed % 360
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 70% 60%)"/><stop offset="1" stop-color="hsl(${(h + 80) % 360} 70% 35%)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="50%" y="50%" text-anchor="middle" font-family="monospace" font-size="22" fill="#fff" opacity=".85">image is still rendering</text></svg>`
}
