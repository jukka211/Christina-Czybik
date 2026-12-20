import type { NextRequest } from 'next/server'

import { dataset, projectId } from '@/sanity/env'

// The site's photos, from the site's own address: /img/<path>?<query> is
// Sanity's https://cdn.sanity.io/images/<path>?<query>, fetched here on the
// server, so a visitor's browser never talks to Sanity. Nothing of the
// visitor's request (address, cookies, browser, referrer) goes along: the
// request to Sanity is the server's own.
//
// Only this project's photos, and only in the sizes and formats the site asks
// for (see lib/sanity-image.ts and lib/site.ts): anything else is turned away,
// so this is no proxy for anything else, nor a way to have the server make
// copies at every size there is.

const ASSET_PATH = new RegExp(
  `^${escapeRegExp(projectId)}/${escapeRegExp(dataset)}/[a-f0-9]{40}-\\d+x\\d+\\.(jpg|jpeg|png|webp|gif|avif|svg)$`,
)

// The largest a photo is ever asked for: fullscreen on a large screen (see
// LARGE_PHOTO_BOX in lib/gallery/sketch.js).
const MAX_EDGE_PX = 2400

const SIZE = /^[1-9]\d{0,3}$/
const PARAMS: Record<string, (value: string) => boolean> = {
  w: (value) => SIZE.test(value) && Number(value) <= MAX_EDGE_PX,
  h: (value) => SIZE.test(value) && Number(value) <= MAX_EDGE_PX,
  fit: (value) => value === 'max' || value === 'crop',
  q: (value) => /^[1-9]\d{0,2}$/.test(value) && Number(value) <= 100,
  fm: (value) => value === 'webp' || value === 'jpg',
}

// Sanity's URLs are named after the photo's content, so a copy never goes
// out of date. An error is kept a minute, so a photo that's just been
// published isn't turned away for long.
const CACHE_FOREVER = 'public, max-age=31536000, s-maxage=31536000, immutable'
const CACHE_ERROR = 'public, max-age=60, s-maxage=60'

export async function GET(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join('/')
  if (!ASSET_PATH.test(path)) return error(404)

  const query = request.nextUrl.searchParams
  const keys = [...query.keys()]
  const valid =
    keys.length === new Set(keys).size &&
    keys.every((key) => key in PARAMS && PARAMS[key](query.get(key)!)) &&
    (query.has('w') || query.has('h')) &&
    query.has('fm')
  if (!valid) return error(400)

  let upstream: Response
  try {
    // No headers of the visitor's, and not kept in Next's data cache: the
    // response's Cache-Control has Vercel's CDN keep it.
    upstream = await fetch(`https://cdn.sanity.io/images/${path}?${query}`, { cache: 'no-store' })
  } catch {
    return error(502)
  }
  if (!upstream.ok || !upstream.body) {
    // Not waited for: inside Next, an error's body can keep the request
    // hanging until it's let go of.
    upstream.body?.cancel().catch(() => {})
    return error(upstream.ok ? 502 : upstream.status)
  }

  const contentType = upstream.headers.get('content-type') ?? 'application/octet-stream'
  const headers = new Headers({ 'Content-Type': contentType, 'Cache-Control': CACHE_FOREVER })
  // An SVG can hold scripts: never run as a page of the site's own.
  if (contentType.startsWith('image/svg')) {
    headers.set('X-Content-Type-Options', 'nosniff')
    headers.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox")
  }
  return new Response(upstream.body, { status: 200, headers })
}

function error(status: number) {
  return new Response(null, { status, headers: { 'Cache-Control': CACHE_ERROR } })
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
