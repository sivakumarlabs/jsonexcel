import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { JsonHandoff } from '../../shared/json-handoff';
import { GUIDES } from './guide-list';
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
  imports: [RouterLink],
  templateUrl: './guide-page.html',
  styleUrls: ['../privacy/privacy-page.css', './guide-page.css'],
})
export class GuidePage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly handoff = inject(JsonHandoff);

  protected readonly guide = computed<GuideArticle>(() => GUIDE_ARTICLES[this.route.snapshot.data['slug'] as string]!);
  protected readonly entry = computed(() => GUIDES.find((g) => g.slug === this.guide().slug)!);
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
