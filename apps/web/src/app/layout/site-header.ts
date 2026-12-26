import { ChangeDetectionStrategy, Component, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SITE } from '../core/site';
import { ThemeService } from '../core/theme.service';
import { Icon } from '../shared/icon';
import { Logo } from '../shared/logo';

interface NavItem {
  label: string;
  path: string;
  exact?: boolean;
}

export const PRIMARY_NAV: readonly NavItem[] = [
  { label: 'JSON to Excel', path: '/', exact: true },
  { label: 'Viewer', path: '/json-viewer' },
  { label: 'Validator', path: '/json-validator' },
  { label: 'Formatter', path: '/json-formatter' },
  { label: 'Compare', path: '/json-compare' },
  { label: 'All tools', path: '/tools' },
  { label: 'Guides', path: '/guides' },
  { label: 'Privacy', path: '/privacy' },
];

@Component({
  selector: 'app-site-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, Icon, Logo],
  host: { '(document:keydown.escape)': 'closeMenu(true)' },
  templateUrl: './site-header.html',
  styleUrl: './site-header.css',
})
export class SiteHeader {
  protected readonly nav = PRIMARY_NAV;
  protected readonly site = SITE;
  protected readonly theme = inject(ThemeService);
  protected readonly menuOpen = signal(false);
  private readonly menuButton = viewChild<ElementRef<HTMLButtonElement>>('menuButton');

  constructor() {
    inject(Router)
      .events.pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOpen.set(false));
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(restoreFocus = false): void {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    if (restoreFocus) this.menuButton()?.nativeElement.focus();
  }
}
