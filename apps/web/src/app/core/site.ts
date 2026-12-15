/** Public facts about the site, used for links, canonical URLs and structured data. */
export const SITE = {
  name: 'JsonExcel',
  url: 'https://jsonexcel.com',
  /** Public repository; update once the EvolveEagle GitHub repo exists. */
  github: 'https://github.com/evolveeagle/jsonexcel',
  publisher: 'EvolveEagle',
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
