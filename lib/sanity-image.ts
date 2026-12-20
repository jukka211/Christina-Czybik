// A photo as the site uses it: its address on the site (/img/..., see
// toSiteImageUrl) and its width / height.
export type Photo = {
  url: string
  aspect: number | null
}

const SANITY_IMAGES = 'https://cdn.sanity.io/images/'

// A photo's address on Sanity's image CDN as the site's own: /img/ fetches it
// from Sanity on the server (app/img/[...path]/route.ts), so a visitor's
// browser never talks to Sanity.
export function toSiteImageUrl(url: string) {
  return url.startsWith(SANITY_IMAGES) ? `/img/${url.slice(SANITY_IMAGES.length)}` : url
}

// Sanity's image CDN scales and converts a photo on request, from parameters
// on its URL (https://www.sanity.io/docs/image-urls). Always as WebP, which
// every current browser takes: Sanity's auto=format picks the format from
// the browser's own request, which /img/ doesn't pass on. /img/ takes only
// the parameters the site uses, within the sizes it uses (see its route).
export function sanityImageUrl(url: string, params: Record<string, string | number>) {
  const query = new URLSearchParams({ fm: 'webp' })
  Object.entries(params).forEach(([key, value]) => query.set(key, String(value)))
  return `${url}?${query}`
}
