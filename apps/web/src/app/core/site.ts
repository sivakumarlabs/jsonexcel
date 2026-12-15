/** Public facts about the site, used for links, canonical URLs and structured data. */
export const SITE = {
  name: 'JsonExcel',
  url: 'https://jsonexcel.com',
  /** Public source repository (the coming-soon page lives in sivakumarlabs/jsonexcel.com until launch). */
  github: 'https://github.com/sivakumarlabs/jsonexcel',
  /** The site's owner and operator: an individual, not a company. Named in the Terms and footer. */
  owner: 'Siva Kumar',
  /** Brand: an unregistered trading name of the owner, so the Terms still name the owner. */
  brand: 'EvolveEagle',
  /** Governing law for the Terms of Use. */
  country: 'India',
  /** Social share image (apps/web/public; source in design/og, rendered by scripts/og-image.mjs). */
  shareImage: {
    path: '/og-image.png',
    width: 1200,
    height: 630,
    alt: 'JsonExcel: convert JSON to Excel, privately, in your browser',
  },
} as const;

/** localStorage key for the theme choice (same key as the mockups). */
export const THEME_STORAGE_KEY = 'jx-theme';
