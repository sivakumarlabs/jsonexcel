import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/** A run of text, optionally with an internal link. */
export interface RichText {
  text: string;
  link?: { label: string; path: string };
  after?: string;
}

export interface GuideContent {
  howTo: { title: string; steps: { lead: string; text: string }[] };
  table?: {
    title: string;
    intro: string;
    columns: [string, string, string];
    rows: [string, string, string][];
  };
  sections?: { title: string; body: RichText[] }[];
  faqTitle: string;
  faqs: { q: string; a: string }[];
  related: { label: string; path: string }[];
}

/** Below-the-tool content for every tool page (mockup 10): unique to each tool. */
@Component({
  selector: 'app-tool-guide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './tool-guide.html',
  styleUrl: './tool-guide.css',
})
export class ToolGuide {
  readonly content = input.required<GuideContent>();
}
