/** Public facts about the site, used for links, canonical URLs and structured data. */
export const SITE = {
  name: 'JsonExcel',
  url: 'https://jsonexcel.com',
  /** Public repository; update once the EvolveEagle GitHub repo exists. */
  github: 'https://github.com/evolveeagle/jsonexcel',
  publisher: 'EvolveEagle',
} as const;

/** localStorage key for the theme choice (same key as the mockups). */
export const THEME_STORAGE_KEY = 'jx-theme';
