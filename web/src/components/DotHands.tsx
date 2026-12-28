'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { page, type Prompt } from '@/lib/chain'
import { LogoGlyph } from './Logo'
import { BuiltOnStellar } from './Stellar'

// A dot-matrix picture: the creator's hand and the buyer's hand reaching for the prompt.
// The hands are painted once into a hidden canvas (sleeve in red, skin in green, shadow in blue),
// then sampled on a grid of short rows and redrawn as dots.

const W = 1500
const H = 360

type Ctx = CanvasRenderingContext2D

function stroke(c: Ctx, w: number, pts: [number, number][]) {
  c.lineWidth = w
  c.beginPath()
  c.moveTo(...pts[0])
  for (const p of pts.slice(1)) c.lineTo(...p)
  c.stroke()
}

function poly(c: Ctx, pts: [number, number][]) {
  c.beginPath()
  c.moveTo(...pts[0])
  for (const p of pts.slice(1)) c.lineTo(...p)
  c.closePath()
  c.fill()
}

/** One hand, drawn for the left side, reaching right toward the middle. */
function hand(c: Ctx) {
  c.lineCap = c.lineJoin = 'round'
  // sleeve, entering broad from the top left
  c.fillStyle = c.strokeStyle = 'rgb(255,0,0)'
  poly(c, [
    [-40, 10],
    [120, 30],
    [300, 92],
    [430, 168],
    [418, 236],
    [300, 228],
    [150, 196],
    [-40, 178],
  ])
  // folds in the sleeve
  c.fillStyle = c.strokeStyle = 'rgb(0,0,255)'
  stroke(c, 7, [
    [40, 60],
    [210, 118],
    [330, 176],
  ])
  stroke(c, 6, [
    [20, 120],
    [180, 160],
    [300, 206],
  ])
  // wrist and hand
  c.fillStyle = c.strokeStyle = 'rgb(0,255,0)'
  stroke(c, 56, [
    [410, 196],
    [492, 214],
  ])
  c.beginPath()
  c.ellipse(536, 216, 60, 36, 0.06, 0, Math.PI * 2)
  c.fill()
  // thumb, resting along the top
  stroke(c, 19, [
    [518, 192],
    [566, 184],
    [598, 190],
  ])
  // pointing finger, two joints, almost touching the mark
  stroke(c, 21, [
    [572, 204],
    [636, 200],
  ])
  stroke(c, 18, [
    [636, 200],
    [688, 204],
  ])
  // curled fingers underneath
  stroke(c, 20, [
    [580, 226],
    [626, 236],
    [634, 254],
  ])
  stroke(c, 19, [
    [566, 240],
    [606, 256],
    [610, 272],
  ])
  stroke(c, 16, [
    [548, 250],
    [578, 268],
    [580, 282],
  ])
  // shadow line between thumb and finger
  c.strokeStyle = 'rgb(0,0,255)'
  stroke(c, 4, [
    [560, 196],
    [600, 197],
  ])
}

/** Paints one hand (left, or mirrored for the right) into its own hidden canvas. */
function paint(side: 'left' | 'right'): Uint8ClampedArray {
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const c = cv.getContext('2d')!
  c.save()
  // scaled up so the hands, not the sleeves, fill the frame; fingertips rest on the portrait's edges
  if (side === 'left') {
    c.translate(-250, -58)
    c.scale(1.3, 1.3)
  } else {
    c.translate(W + 250, -40)
    c.scale(-1.3, 1.3)
  }
  hand(c)
  c.restore()
  return c.getImageData(0, 0, W, H).data
}

const rand = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}

type Dot = { x: number; y: number; a: number; lime: boolean }

function dotsOf(data: Uint8ClampedArray): Dot[] {
  const at = (x: number, y: number) => {
    const i = (Math.floor(Math.min(H - 1, Math.max(0, y))) * W + Math.floor(x)) * 4
    return [data[i], data[i + 1], data[i + 2]]
  }
  const DX = 5
  const DY = 8
  const dots: Dot[] = []
  for (let y = DY / 2; y < H; y += DY) {
    for (let x = DX / 2; x < W; x += DX) {
      const [r, g, b] = at(x, y)
      const n = rand(x, y)
      let a = 0
      if (g > 128)
        a = 0.62 + 0.38 * n // skin: bright
      else if (b > 128)
        a = n < 0.6 ? 0 : 0.18 // folds: gaps
      else if (r > 128)
        a = n < 0.14 ? 0 : 0.32 + 0.3 * rand(y, x) // sleeve: dimmer, broken rows
      else {
        // a faint haze just under the shapes, like the dust in a dot print
        const [, g2] = at(x, y - DY * 2)
        const [r3] = at(x, y - DY * 3)
        if ((g2 > 128 || r3 > 128) && n > 0.55) a = 0.12 + 0.12 * rand(y, x)
      }
      if (a > 0) dots.push({ x, y, a, lime: g > 128 && Math.abs(x - W / 2) < 420 })
    }
  }
  return dots
}

export function DotHands() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [shots, setShots] = useState<Prompt[]>([])
  const [i, setI] = useState(0)

  // Real prompts from the contract fill the portrait, one after another.
  useEffect(() => {
    page(0, 8)
      .then((ps) => setShots(ps))
      .catch(() => {})
  }, [])
  useEffect(() => {
    if (shots.length < 2) return
    const t = setInterval(() => setI((n) => (n + 1) % shots.length), 3800)
    return () => clearInterval(t)
  }, [shots.length])

  useEffect(() => {
    const cv = ref.current!
    const ctx = cv.getContext('2d')!
    const hands = (['left', 'right'] as const).map((side) => ({
      side,
      dots: dotsOf(paint(side)),
      layer: document.createElement('canvas'),
    }))
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const prepare = () => {
      const scale = cv.clientWidth / W
      const dpr = window.devicePixelRatio || 1
      cv.width = Math.round(cv.clientWidth * dpr)
      cv.height = Math.round(H * scale * dpr)
      for (const h of hands) {
        h.layer.width = cv.width
        h.layer.height = cv.height
        const c = h.layer.getContext('2d')!
        c.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0)
        for (const { x, y, a, lime } of h.dots) {
          c.fillStyle = lime ? `rgba(214,244,120,${a})` : `rgba(236,232,182,${a})`
          c.beginPath()
          c.arc(x, y, 1.7, 0, Math.PI * 2)
          c.fill()
        }
      }
    }

    let raf = 0
    let t0 = 0
    const frame = (t: number) => {
      if (!t0) t0 = t
      const s = (t - t0) / 1000
      // slide in over 1.3s, then a slow reach toward the portrait and back
      const enter = still ? 1 : 1 - Math.pow(1 - Math.min(1, s / 1.3), 3)
      const reach = still ? 0 : Math.sin(Math.max(0, s - 1.3) * 1.6) * 0.5 + 0.5
      const off = ((1 - enter) * -140 + reach * 12) * (cv.width / W)
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.drawImage(hands[0].layer, off, 0)
      ctx.drawImage(hands[1].layer, -off, 0)
      if (!still) raf = requestAnimationFrame(frame)
    }
    prepare()
    raf = requestAnimationFrame(frame)
    const ro = new ResizeObserver(() => {
      prepare()
      if (still) requestAnimationFrame(frame)
    })
    ro.observe(cv)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  const cur = shots[i]
  return (
    <div className="relative overflow-hidden bg-black">
      {/* on phones the scene is drawn wider than the screen and cropped, so the hands and portrait stay big */}
      <div className="relative -ml-[45%] w-[190%] sm:ml-0 sm:w-full">
        <canvas ref={ref} className="block w-full" style={{ aspectRatio: `${W} / ${H}` }} aria-hidden />
        <Link
          href={cur ? `/p/${cur.id}` : '/market'}
          className="portrait absolute block overflow-hidden rounded-[6px] bg-[#11151f] ring-1 ring-accent/70 shadow-[0_0_60px_-10px_rgba(197,240,74,0.55)]"
          style={{
            left: '50%',
            top: '60%',
            width: '10.4%',
            aspectRatio: '3 / 4',
          }}
        >
          {shots.map((p, k) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={p.id}
              src={`/api/img/${p.id}`}
              alt={k === i ? p.title : ''}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${k === i ? 'opacity-100' : 'opacity-0'}`}
            />
          ))}
          {!cur && (
            <span className="absolute inset-0 flex items-center justify-center">
              <LogoGlyph size={40} />
            </span>
          )}
          {cur && (
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-2 pt-6 pb-1.5 font-mono text-[10px] leading-tight text-white/85">
              <span className="text-accent">#{String(cur.id).padStart(3, '0')}</span>
              <span className="hidden sm:inline"> {cur.title}</span>
            </span>
          )}
        </Link>
      </div>
      <div className="flex justify-center pb-4 md:absolute md:right-4 md:bottom-4 md:pb-0">
        <BuiltOnStellar dark />
      </div>
      <p className="sr-only">
        Two hands drawn in dots, a creator and a buyer, holding up a prompt&apos;s image between them.
      </p>
    </div>
  )
}
