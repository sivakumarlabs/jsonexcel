import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from '../app.routes';
import { SeoService, type PageSeo } from './seo.service';

// /404 and the catch-all route share one page, so each SEO object is counted once.
const pages = [...new Set(routes.filter((r) => r.data?.['seo']).map((r) => r.data!['seo'] as PageSeo))];

describe('route SEO data', () => {
  it('gives every page a unique title, description and canonical path', () => {
    for (const key of ['title', 'description', 'path'] as const) {
      const values = pages.map((p) => p[key]);
      expect(new Set(values).size, key).toBe(values.length);
    }
  });

  it('keeps titles and descriptions within what search results show', () => {
    for (const p of pages) {
      expect(p.title.length, p.title).toBeLessThanOrEqual(70);
      expect(p.description.length, p.path).toBeGreaterThanOrEqual(70);
      expect(p.description.length, p.path).toBeLessThanOrEqual(160);
    }
  });
});

describe('SeoService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    TestBed.inject(SeoService).init();
  });

  it('writes title, description, canonical and Open Graph tags on navigation', async () => {
    await TestBed.inject(Router).navigateByUrl('/json-validator');
    const doc = TestBed.inject(DOCUMENT);
    expect(doc.title).toBe('JSON Validator – Find Errors by Line and Column | JsonExcel');
    expect(doc.querySelector('meta[name="description"]')?.getAttribute('content')).toContain('line and column');
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://jsonexcel.com/json-validator');
    expect(doc.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe('https://jsonexcel.com/json-validator');
    expect(doc.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe('https://jsonexcel.com/og-image.png');
    expect(doc.querySelector('meta[name="twitter:card"]')?.getAttribute('content')).toBe('summary_large_image');
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');
  });

  it('adds JSON-LD only where a page declares it, and marks 404 as noindex', async () => {
    const router = TestBed.inject(Router);
    const doc = TestBed.inject(DOCUMENT);
    await router.navigateByUrl('/');
    const ld = doc.querySelectorAll('script[type="application/ld+json"]');
    expect(ld).toHaveLength(1);
    const types = (JSON.parse(ld[0]!.textContent!) as { '@type': string }[]).map((d) => d['@type']);
    expect(types).toEqual(['WebApplication', 'FAQPage', 'WebSite']);

    await router.navigateByUrl('/json-formatter');
    const tool = doc.querySelectorAll('script[type="application/ld+json"]');
    expect(tool).toHaveLength(1);
    expect((JSON.parse(tool[0]!.textContent!) as { '@type': string }[]).map((d) => d['@type'])).toEqual(['FAQPage', 'WebApplication', 'BreadcrumbList']);

    // A tool page's FAQ is resolved with the page and comes before the tool and its breadcrumb.
    await router.navigateByUrl('/xml-viewer');
    const xml = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!) as { '@type': string }[];
    expect(xml.map((d) => d['@type'])).toEqual(['FAQPage', 'WebApplication', 'BreadcrumbList']);

    await router.navigateByUrl('/privacy');
    expect(doc.querySelectorAll('script[type="application/ld+json"]')).toHaveLength(0);

    await router.navigateByUrl('/no-such-page');
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');
  });
});
