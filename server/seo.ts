// Search engines: the one public page is /about. The admin site (/) stays noindex.

/** One address per page. Vercel does the same through cleanUrls and trailingSlash in vercel.json. */
export const MOVED: Record<string, string> = { '/index.html': '/', '/about.html': '/about', '/about/': '/about' }

export const ABOUT_DESCRIPTION = 'Sathi is a voice helper that banks add to their own websites. Customers ask in Hindi or English to open a page, read a figure or fill a form. Prototype.'

/** What the build writes from the public address (SATHI_PUBLIC_URL). With no address nothing absolute is made up. */
export function seo(url?: string) {
  const robots = `User-agent: *\nDisallow: /api/\n${url ? `\nSitemap: ${url}/sitemap.xml\n` : ''}`
  if (!url) return { robots, sitemap: null, tags: [] }
  const page = `${url}/about`
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${page}</loc></url>\n</urlset>\n`
  const graph = [
    { '@type': 'WebSite', '@id': `${url}/#website`, name: 'Sathi', url: page, inLanguage: 'en' },
    { '@type': 'SoftwareApplication', name: 'Sathi', url: page, description: ABOUT_DESCRIPTION, applicationCategory: 'BusinessApplication', operatingSystem: 'Web browser', inLanguage: ['en', 'hi'] },
  ]
  const meta = (property: string, content: string) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' as const })
  const tags = [
    { tag: 'link', attrs: { rel: 'canonical', href: page }, injectTo: 'head' as const },
    meta('og:url', page),
    meta('og:image', `${url}/og.png`),
    meta('og:image:width', '1200'),
    meta('og:image:height', '630'),
    meta('og:image:alt', 'Sathi, a voice helper for bank websites. Prototype.'),
    { tag: 'script', attrs: { type: 'application/ld+json' }, children: JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }), injectTo: 'head' as const },
  ]
  return { robots, sitemap, tags }
}
