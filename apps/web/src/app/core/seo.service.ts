import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { SITE } from './site';

/** Per-page SEO, declared on each route as `data: { seo: {...} }`. */
export interface PageSeo {
  /** Full <title>; keep it unique per page and under ~60 characters. */
  title: string;
  /** Meta description, ~150 characters, written for that page only. */
  description: string;
  /** Canonical path, e.g. "/json-formatter". */
  path: string;
  /** Structured data that accurately describes the page (JSON-LD objects). */
  jsonLd?: Record<string, unknown>[];
  /** Keep the page out of search results (e.g. the 404 page). */
  noindex?: boolean;
}

const JSON_LD_ID = 'jx-jsonld';

/**
 * Writes title, description, canonical, Open Graph, Twitter and JSON-LD tags.
 * Runs during prerendering, so crawlers get them in the static HTML.
 */
@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);

  init(): void {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      const seo = this.deepestSeo(this.router.routerState.snapshot.root);
      if (seo) this.apply(seo);
    });
  }

  apply(seo: PageSeo): void {
    const url = `${SITE.url}${seo.path === '/' ? '/' : seo.path}`;
    this.title.setTitle(seo.title);
    this.meta.updateTag({ name: 'description', content: seo.description });
    this.meta.updateTag({ name: 'robots', content: seo.noindex ? 'noindex, follow' : 'index, follow' });
    this.meta.updateTag({ property: 'og:type', content: 'website' });
    this.meta.updateTag({ property: 'og:site_name', content: SITE.name });
    this.meta.updateTag({ property: 'og:title', content: seo.title });
    this.meta.updateTag({ property: 'og:description', content: seo.description });
    this.meta.updateTag({ property: 'og:url', content: url });
    this.meta.updateTag({ property: 'og:image', content: `${SITE.url}${SITE.shareImage.path}` });
    this.meta.updateTag({ property: 'og:image:width', content: String(SITE.shareImage.width) });
    this.meta.updateTag({ property: 'og:image:height', content: String(SITE.shareImage.height) });
    this.meta.updateTag({ property: 'og:image:alt', content: SITE.shareImage.alt });
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: seo.title });
    this.meta.updateTag({ name: 'twitter:description', content: seo.description });
    this.meta.updateTag({ name: 'twitter:image', content: `${SITE.url}${SITE.shareImage.path}` });
    this.setCanonical(url);
    this.setJsonLd(seo.jsonLd);
  }

  /** The deepest route's SEO, with its resolved FAQ JSON-LD (`faqLd`) first. */
  private deepestSeo(route: ActivatedRouteSnapshot): PageSeo | undefined {
    let found: PageSeo | undefined;
    let faq: Record<string, unknown> | undefined;
    for (let r: ActivatedRouteSnapshot | null = route; r; r = r.firstChild) {
      const seo = r.data['seo'] as PageSeo | undefined;
      if (seo) {
        found = seo;
        faq = r.data['faqLd'] as Record<string, unknown> | undefined;
      }
    }
    return found && faq ? { ...found, jsonLd: [faq, ...(found.jsonLd ?? [])] } : found;
  }

  private setCanonical(url: string): void {
    let link = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private setJsonLd(data: Record<string, unknown>[] | undefined): void {
    this.document.getElementById(JSON_LD_ID)?.remove();
    if (!data?.length) return;
    const script = this.document.createElement('script');
    script.id = JSON_LD_ID;
    script.type = 'application/ld+json';
    // textContent (not innerHTML); "<" is escaped so the JSON can never close the tag.
    script.textContent = JSON.stringify(data.length === 1 ? data[0] : data).replace(/</g, '\\u003c');
    this.document.head.appendChild(script);
  }
}
