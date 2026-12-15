import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE } from '../../core/site';
import { Icon } from '../../shared/icon';
import { CATEGORIES, STATUS_LABEL, TOOLS, type ToolCategory } from './tools-content';

/** "/tools" (mockup 09): every tool, with search and category filters. */
@Component({
  selector: 'app-tools-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, RouterLink],
  templateUrl: './tools-page.html',
  styleUrl: './tools-page.css',
})
export class ToolsPage {
  protected readonly categories = CATEGORIES;
  protected readonly statusLabel = STATUS_LABEL;
  protected readonly requestUrl = `${SITE.github}/issues/new?labels=tool-request&title=Tool+request%3A+`;

  protected readonly query = signal('');
  protected readonly category = signal<ToolCategory | null>(null);

  protected readonly sections = computed(() => {
    const words = this.query().trim().toLowerCase().split(/\s+/).filter(Boolean);
    const only = this.category();
    return CATEGORIES.filter((c) => !only || c.id === only)
      .map((c) => ({
        ...c,
        tools: TOOLS.filter((t) => {
          if (t.category !== c.id) return false;
          const haystack = `${t.name} ${t.summary} ${t.keywords ?? ''}`.toLowerCase();
          return words.every((w) => haystack.includes(w));
        }),
      }))
      .filter((c) => c.tools.length > 0);
  });

  protected readonly count = computed(() => this.sections().reduce((n, s) => n + s.tools.length, 0));
}
