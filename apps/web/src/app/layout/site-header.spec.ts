import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { routes } from '../app.routes';
import { PRIMARY_NAV, SiteHeader } from './site-header';

describe('SiteHeader', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  async function render() {
    const fixture = TestBed.createComponent(SiteHeader);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('links every primary page and marks the current one', async () => {
    const { fixture, el } = await render();
    await TestBed.inject(Router).navigateByUrl('/json-validator');
    await fixture.whenStable();
    const links = [...el.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Primary"] a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(PRIMARY_NAV.map((n) => n.path));
    const current = links.filter((a) => a.getAttribute('aria-current') === 'page');
    expect(current.map((a) => a.textContent?.trim())).toEqual(['Validator']);
  });

  it('opens and closes the mobile menu with correct ARIA state', async () => {
    const { fixture, el } = await render();
    const button = el.querySelector<HTMLButtonElement>('.menu-btn')!;
    const menu = el.querySelector<HTMLElement>('#site-menu')!;
    expect(button.getAttribute('aria-controls')).toBe('site-menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(menu.hidden).toBe(true);

    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Close menu');
    expect(menu.hidden).toBe(false);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(menu.hidden).toBe(true);
    expect(document.activeElement).toBe(button);
  });

  it('toggles the theme and reports it with aria-pressed', async () => {
    localStorage.clear();
    document.documentElement.setAttribute('data-theme', 'light');
    const { fixture, el } = await render();
    const toggle = el.querySelector<HTMLButtonElement>('button.theme')!;
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
