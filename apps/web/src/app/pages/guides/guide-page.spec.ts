import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { JsonHandoff } from '../../shared/json-handoff';
import { GUIDES } from './guide-list';
import { GuidePage } from './guide-page';
import { GUIDE_ARTICLES } from './guides-content';
import { GuidesPage } from './guides-page';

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

  it('renders the article as text with its breadcrumb, examples, FAQ and links', async () => {
    const { el } = await render('unexpected-token-in-json');
    expect(el.querySelector('h1')!.textContent).toContain('Unexpected token in JSON');
    expect([...el.querySelectorAll('.crumbs li')].map((l) => l.textContent!.trim())).toEqual(['Home', 'Guides', 'Unexpected token in JSON']);
    expect(el.querySelectorAll('.pair').length).toBe(5);
    expect(el.querySelector('.code.bad pre')!.textContent).toBe('{"id": 1, "name": "Ada",}');
    expect(el.querySelectorAll('.faq details').length).toBe(GUIDE_ARTICLES['unexpected-token-in-json']!.faqs.length);
    const links = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toContain('/json-validator');
    expect(links).toContain('/guides/unexpected-end-of-json-input');
    expect(links).not.toContain('/guides/unexpected-token-in-json');
    // Example code is shown literally, never as markup.
    expect(el.querySelector('pre script, pre a')).toBeNull();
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
    const links = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.index a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(GUIDES.filter((g) => g.kind === 'error').concat(GUIDES.filter((g) => g.kind === 'how-to')).map((g) => `/guides/${g.slug}`));
  });
});
