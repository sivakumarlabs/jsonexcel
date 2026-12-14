import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';

/** Converter screens 02–05 are states of "/" (?app=…), not separate pages. */
export type ConverterStep = 'start' | 'edit' | 'settings' | 'done';

export const STEPS: readonly ConverterStep[] = ['start', 'edit', 'settings', 'done'];

export function parseStep(value: string | null): ConverterStep | null {
  if (value === null) return null;
  return (STEPS as readonly string[]).includes(value) ? (value as ConverterStep) : 'start';
}

@Injectable({ providedIn: 'root' })
export class ConverterNav {
  private readonly router = inject(Router);

  go(step: ConverterStep | null): Promise<boolean> {
    return this.router.navigate(['/'], { queryParams: step ? { app: step } : {} });
  }
}
