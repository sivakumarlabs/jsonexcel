import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { THEME_STORAGE_KEY } from './site';

export type Theme = 'light' | 'dark';

/**
 * One global theme. It follows the operating system until the user picks one
 * with the header toggle; the choice is saved in this browser only. The
 * inline script in index.html applies it before first paint.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly theme = signal<Theme>('light');

  readonly current = this.theme.asReadonly();

  constructor() {
    if (!this.browser) return;
    this.theme.set(this.document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

    const window = this.document.defaultView;
    const media = window?.matchMedia?.('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      if (this.saved() === null) this.apply(media?.matches ? 'dark' : 'light');
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) this.apply(this.resolve());
    };
    media?.addEventListener('change', onSystemChange);
    window?.addEventListener('storage', onStorage);
    inject(DestroyRef).onDestroy(() => {
      media?.removeEventListener('change', onSystemChange);
      window?.removeEventListener('storage', onStorage);
    });
  }

  toggle(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage can be blocked (private mode); the toggle still works for this page.
    }
    this.apply(next);
  }

  private saved(): Theme | null {
    try {
      const value = this.document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY);
      return value === 'dark' || value === 'light' ? value : null;
    } catch {
      return null;
    }
  }

  private resolve(): Theme {
    const saved = this.saved();
    if (saved) return saved;
    return this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  private apply(theme: Theme): void {
    this.theme.set(theme);
    this.document.documentElement.setAttribute('data-theme', theme);
  }
}
