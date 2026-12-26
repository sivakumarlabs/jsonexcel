import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GUIDE_GROUPS, GUIDES } from './guide-list';

/** A heading of the guide being read, for the side menu. */
export interface GuideSection {
  id: string;
  title: string;
}

/**
 * The guides' side menu: each topic with its guides, and under the open
 * guide its own sections. Beside the article on wide screens; on phones a
 * "Guides menu" button above the article opens it.
 */
@Component({
  selector: 'app-guide-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <div class="side" [class.open]="open()">
      <button type="button" class="toggle" aria-controls="guide-menu" [attr.aria-expanded]="open()" (click)="open.set(!open())">
        Guides menu
      </button>
      <nav id="guide-menu" aria-label="Guides">
        <a class="all" routerLink="/guides" [class.current]="!current()" [attr.aria-current]="current() ? null : 'page'">All guides</a>
        @for (g of groups(); track g.label) {
          <p class="topic" [id]="'topic-' + g.kind">{{ g.label }}</p>
          <ul [attr.aria-labelledby]="'topic-' + g.kind">
            @for (item of g.items; track item.slug) {
              <li>
                <a
                  [routerLink]="'/guides/' + item.slug"
                  [class.current]="item.slug === current()"
                  [attr.aria-current]="item.slug === current() ? 'page' : null"
                  >{{ item.name }}</a
                >
                @if (item.slug === current() && sections().length) {
                  <ul class="sections" aria-label="On this page">
                    @for (s of sections(); track s.id) {
                      <li>
                        <a
                          [routerLink]="[]"
                          [fragment]="s.id"
                          [class.active]="s.id === active()"
                          [attr.aria-current]="s.id === active() ? 'location' : null"
                          (click)="active.set(s.id)"
                          >{{ s.title }}</a
                        >
                      </li>
                    }
                  </ul>
                }
              </li>
            }
          </ul>
        }
      </nav>
    </div>
  `,
  styleUrl: './guide-nav.css',
})
export class GuideNav {
  /** The open guide's slug; empty on the index. */
  readonly current = input<string>('');
  readonly sections = input<readonly GuideSection[]>([]);

  /** Phones only: the menu starts closed, so the article comes first. */
  protected readonly open = signal(false);

  /** The section being read: the last one whose heading has scrolled to near the top. */
  protected readonly active = signal('');

  constructor() {
    const destroy = inject(DestroyRef);
    // Browser only, after the first render (the prerendered page marks nothing).
    afterNextRender(() => {
      let frame = 0;
      const update = () => {
        frame = 0;
        const ids = this.sections().map((s) => s.id);
        if (!ids.length) return;
        const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
        let current = ids[0]!;
        for (const id of ids) {
          const el = document.getElementById(id);
          if (el && el.getBoundingClientRect().top <= 120) current = id;
        }
        this.active.set(atEnd ? ids[ids.length - 1]! : current);
      };
      const onScroll = () => (frame ||= requestAnimationFrame(update));
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
      update();
      destroy.onDestroy(() => {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        cancelAnimationFrame(frame);
      });
    });
  }

  protected readonly groups = computed(() => GUIDE_GROUPS.map((g) => ({ label: g.label, kind: g.kind, items: GUIDES.filter((x) => x.kind === g.kind) })));
}
