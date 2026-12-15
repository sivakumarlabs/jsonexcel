import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import type { NestedObjectStrategy, ObjectArrayStrategy } from '@jsonexcel/engine';
import { DataGrid } from '../../shared/data-grid/data-grid';
import { Icon } from '../../shared/icon';
import { JsonEditor } from '../../shared/json-editor/json-editor';
import { ConverterNav } from './converter-nav';
import { ConverterStore, type ExportKind } from './converter.store';
import { DropZone } from './drop-zone';
import { ACCEPT, EDITABLE_LIMIT, formatBytes } from '../../shared/file-input';

/** The live converter in the homepage hero (mockup 01; mobile 13). */
@Component({
  selector: 'app-quick-converter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Icon, JsonEditor, DataGrid, DropZone],
  templateUrl: './quick-converter.html',
  styleUrl: './quick-converter.css',
})
export class QuickConverter {
  protected readonly store = inject(ConverterStore);
  private readonly nav = inject(ConverterNav);
  protected readonly mode = signal<'paste' | 'upload'>('paste');
  protected readonly selectedSheet = signal<string | null>(null);
  private readonly mPicker = viewChild<ElementRef<HTMLInputElement>>('mPicker');
  protected readonly accept = ACCEPT;

  protected readonly tooBig = computed(() => this.store.text().length > EDITABLE_LIMIT);
  protected readonly errorLines = computed(() => this.store.errors().map((e) => e.line));
  protected readonly firstError = computed(() => this.store.errors()[0] ?? null);
  protected readonly size = computed(() => formatBytes(this.store.source().bytes));
  protected readonly nested = computed<NestedObjectStrategy>(() => this.store.options().nestedObjects ?? 'flatten');
  protected readonly arrays = computed<ObjectArrayStrategy>(() => this.store.options().objectArrays ?? 'sheet');

  constructor() {
    const route = inject(ActivatedRoute);
    // Browser only: keeps the ~50 KB sample out of the prerendered HTML.
    // Not on converter URLs (?app=…): the hero only flashes there during hydration.
    afterNextRender(() => {
      if (route.snapshot.queryParamMap.has('app')) return;
      if (this.store.status() === 'empty' && !this.store.text()) this.store.loadSample('orders');
    });
  }

  protected setMode(mode: 'paste' | 'upload'): void {
    this.mode.set(mode);
  }

  protected onTabKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = this.mode() === 'paste' ? 'upload' : 'paste';
    this.mode.set(next);
    const tabs = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
    tabs?.[next === 'paste' ? 0 : 1]?.focus();
  }

  protected async onFile(file: File): Promise<void> {
    if (await this.store.openFile(file)) this.mode.set('paste');
  }

  protected sample(): void {
    this.store.loadSample('orders');
    this.mode.set('paste');
  }

  protected setNested(value: string): void {
    this.store.setOption('nestedObjects', value as NestedObjectStrategy);
  }

  protected setArrays(value: string): void {
    this.store.setOption('objectArrays', value as ObjectArrayStrategy);
  }

  protected async download(kind: ExportKind): Promise<void> {
    if (await this.store.download(kind)) void this.nav.go('done');
  }

  protected openMobilePicker(): void {
    this.mPicker()?.nativeElement.click();
  }

  /** Mobile: pick a file, then continue in the full converter. */
  protected async onMobilePick(event: Event): Promise<void> {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = '';
    if (file && (await this.store.openFile(file))) void this.nav.go('edit');
  }

  protected mobileSample(): void {
    this.store.loadSample('orders');
    void this.nav.go('edit');
  }
}
