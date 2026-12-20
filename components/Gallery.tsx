'use client'

import { useEffect } from 'react'

import type { SiteData } from '@/sanity/fetch'

// Starts a gallery page's gallery (lib/gallery/) on the markup the page has
// rendered (see GalleryPage): the homepage's, or with projectSlug, that
// project's page; with mobileFlat, a start page whose rows on a phone all
// stay full width (see startGallery). The gallery is plain DOM code that works on the whole
// page, as it did on the static site, so it's only loaded in the browser,
// and starts once per page load (see startSite).
export function Gallery({
  data,
  projectSlug,
  mobileFlat = false,
}: {
  data: Pick<SiteData, 'categories' | 'projects'>
  projectSlug?: string
  mobileFlat?: boolean
}) {
  useEffect(() => {
    import('@/lib/gallery').then(({ startSite }) => startSite(data, projectSlug, { mobileFlat }))
  }, [data, projectSlug, mobileFlat])

  return null
}
