import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { JsonHandoff } from '../../shared/json-handoff';
import { GUIDE_GROUPS, GUIDES } from './guide-list';
import { GuidePage } from './guide-page';
import { GUIDE_ARTICLES } from './guides-content';
import { GuidesPage } from './guides-page';
import { GUIDE_ROUTES } from './guides.routes';
import { routes } from '../../app.routes';

describe('Guides', () => {
  async function render(slug: string) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { data: { slug } } } }],
    });
    const fixture = TestBed.createComponent(GuidePage);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('has an article for every listed guide, and nothing else', () => {
    expect(Object.keys(GUIDE_ARTICLES).sort()).toEqual(GUIDES.map((g) => g.slug).sort());
    for (const g of GUIDES) {
      expect(g.title.length).toBeLessThanOrEqual(70);
      expect(g.description.length).toBeGreaterThanOrEqual(70);
      expect(g.description.length).toBeLessThanOrEqual(160);
    }
  });

  it('gives every guide a title and description no other page uses', () => {
    const seo = (r: { data?: Record<string, unknown> }) => r.data?.['seo'] as { title: string; description: string; path: string } | undefined;
    // The catch-all route shares the 404 page's text.
    const all = [...routes.filter((r) => r.path !== '**'), ...GUIDE_ROUTES].map(seo).filter((s) => !!s);
    for (const key of ['title', 'description', 'path'] as const) {
      const values = all.map((s) => s[key]);
      expect(new Set(values).size, key).toBe(values.length);
    }
    expect(GUIDE_ROUTES.length).toBe(GUIDES.length + 1);
  });

  it('renders the article as text with its breadcrumb, examples, FAQ and links', async () => {
    const { el } = await render('unexpected-token-in-json');
    expect(el.querySelector('h1')!.textContent).toContain('Unexpected token in JSON');
    expect([...el.querySelectorAll('.crumbs li')].map((l) => l.textContent!.trim())).toEqual(['Home', 'Guides', 'Unexpected token in JSON']);
    expect(el.querySelectorAll('.pair').length).toBe(5);
    expect(el.querySelector('.code.bad pre')!.textContent).toBe('{"id": 1, "name": "Ada",}');
    expect(el.querySelectorAll('.faq details').length).toBe(GUIDE_ARTICLES['unexpected-token-in-json']!.faqs.length);
    const links = [...el.querySelectorAll('.main a')].map((a) => a.getAttribute('href'));
    expect(links).toContain('/json-validator');
    expect(links).toContain('/guides/unexpected-end-of-json-input');
    expect(links).not.toContain('/guides/unexpected-token-in-json');
    // Example code is shown literally, never as markup.
    expect(el.querySelector('pre script, pre a')).toBeNull();
  });

  it('shows the side menu: topics, their guides, the open guide marked with its sections', async () => {
    const { el } = await render('unexpected-end-of-json-input');
    const menu = el.querySelector('nav[aria-label="Guides"]')!;
    expect([...menu.querySelectorAll('.topic')].map((t) => t.textContent!.trim())).toEqual(GUIDE_GROUPS.map((g) => g.label));
    const current = menu.querySelector('a[aria-current="page"]')!;
    expect(current.textContent!.trim()).toBe('Unexpected end of JSON input');
    const sections = [...menu.querySelectorAll('.sections a')];
    expect(sections.map((a) => a.textContent!.trim())).toEqual([
      'Short answer',
      ...GUIDE_ARTICLES['unexpected-end-of-json-input']!.sections.map((s) => s.title),
      'Questions',
    ]);
    // Each section link points at a heading's section on this page.
    for (const a of sections) {
      const id = a.getAttribute('href')!.split('#')[1]!;
      expect(el.querySelector(`section[id="${id}"]`)).not.toBeNull();
    }
    // Only the open guide lists its sections.
    expect(menu.querySelectorAll('.sections').length).toBe(1);
  });

  it('opens and closes the phone menu with its ARIA state', async () => {
    const { fixture, el } = await render('nested-json-to-excel');
    const toggle = el.querySelector<HTMLButtonElement>('.toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('.side')!.classList).toContain('open');
  });

  it('opens the Validator with the guide’s own example', async () => {
    const { el } = await render('unexpected-end-of-json-input');
    const router = TestBed.inject(Router);
    const go = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    (el.querySelector('.answer .btn-primary') as HTMLButtonElement).click();
    expect(go).toHaveBeenCalledWith('/json-validator');
    expect(TestBed.inject(JsonHandoff).take('json')?.text).toBe(GUIDE_ARTICLES['unexpected-end-of-json-input']!.tryIt.example);
  });

  it('links how-to guides to the converter without a handoff', async () => {
    const { el } = await render('nested-json-to-excel');
    const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    (el.querySelector('.answer .btn-primary') as HTMLButtonElement).click();
    expect(go).toHaveBeenCalledWith('/');
    expect(TestBed.inject(JsonHandoff).take('json')).toBeNull();
  });

  it('lists every guide on the index', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(GuidesPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('nav[aria-label="Guides"] a[aria-current="page"]')!.textContent!.trim()).toBe('All guides');
    const links = [...el.querySelectorAll('.index a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(GUIDE_GROUPS.flatMap((group) => GUIDES.filter((g) => g.kind === group.kind)).map((g) => `/guides/${g.slug}`));
  });
});
