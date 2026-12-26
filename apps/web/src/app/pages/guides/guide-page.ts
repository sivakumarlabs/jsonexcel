import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { JsonHandoff } from '../../shared/json-handoff';
import { GUIDES } from './guide-list';
import { GuideNav, type GuideSection } from './guide-nav';
import { GUIDE_ARTICLES, type GuideArticle } from './guides-content';

/**
 * "/guides/<topic>": an article in the About and Privacy page's style (no
 * mockup; approved layout): breadcrumb, heading, a short answer with a
 * link into the matching tool, sections with broken and fixed examples, FAQ
 * and related guides. All text is interpolated, never rendered as HTML.
 */
@Component({
  selector: 'app-guide-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, GuideNav],
  templateUrl: './guide-page.html',
  styleUrls: ['../privacy/privacy-page.css', './guide-page.css'],
})
export class GuidePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly handoff = inject(JsonHandoff);

  protected readonly guide = computed<GuideArticle>(() => GUIDE_ARTICLES[this.route.snapshot.data['slug'] as string]!);
  protected readonly entry = computed(() => GUIDES.find((g) => g.slug === this.guide().slug)!);
  /** Section headings with ids for the side menu's links (FAQ last). */
  protected readonly sections = computed<GuideSection[]>(() => [
    { id: 'answer', title: 'Short answer' },
    ...this.guide().sections.map((s) => ({ id: sectionId(s.title), title: s.title })),
    { id: 'questions', title: 'Questions' },
  ]);
  protected readonly sectionId = sectionId;
  protected readonly others = computed(() => GUIDES.filter((g) => g.slug !== this.guide().slug));
  protected readonly updated = computed(() =>
    new Date(`${this.entry().modified}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
  );

  /** Opens the tool with the guide's own example (never the visitor's data). */
  protected tryIt(): void {
    const t = this.guide().tryIt;
    if (t.example) this.handoff.give(t.example, null, 'json');
    void this.router.navigateByUrl(t.path);
  }
}

/** A stable id from a heading: "How to find and fix it" → "how-to-find-and-fix-it". */
export function sectionId(title: string): string {
  return title
    .toLowerCase()
    .replace(/[“”"'’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
