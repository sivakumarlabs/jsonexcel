import { SITE } from '../core/site';

/** FAQPage structured data from the same answers the page shows (keep answers plain text). */
export function faqJsonLd(faqs: readonly { q: string; a: string }[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

/** BreadcrumbList structured data matching the page's visible breadcrumb. */
export function breadcrumbJsonLd(items: readonly [name: string, path: string][]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: `${SITE.url}${path}`,
    })),
  };
}

/** WebApplication structured data for a free tool page (no ratings: we have none to show). */
export function webApplicationJsonLd(name: string, path: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    url: `${SITE.url}${path}`,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Any (runs in the browser)',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@type': 'Person', name: SITE.owner },
  };
}

/** WebSite structured data for the home page: the site's name for search results. */
/** Article structured data for a guide (author and publisher: the site's owner). */
export function articleJsonLd(a: { headline: string; description: string; path: string; published: string; modified: string }): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.headline,
    description: a.description,
    url: `${SITE.url}${a.path}`,
    mainEntityOfPage: `${SITE.url}${a.path}`,
    datePublished: a.published,
    dateModified: a.modified,
    author: { '@type': 'Person', name: SITE.owner },
    publisher: { '@type': 'Person', name: SITE.owner },
    inLanguage: 'en',
  };
}

export function webSiteJsonLd(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    url: `${SITE.url}/`,
    publisher: { '@type': 'Person', name: SITE.owner },
  };
}
