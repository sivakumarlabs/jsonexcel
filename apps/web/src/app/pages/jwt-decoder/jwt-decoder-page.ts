import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import {
  decodeJwt,
  describeDuration,
  jwtTimeState,
  type JsonValue,
  type JwtDecoded,
} from '@jsonexcel/engine';
import { verifyJwt, type JwtVerifyResult } from './jwt-verify';
import { Icon } from '../../shared/icon';
import { JsonHandoff } from '../../shared/json-handoff';
import { copyText } from '../../shared/text-tools';
import { InputPane } from '../../shared/tool/input-pane';
import { ToolBand } from '../../shared/tool/tool-band';
import { ToolGuide } from '../../shared/tool-guide/tool-guide';
import { JWT_GUIDE, JWT_SAMPLE, JWT_SAMPLE_SECRET } from './jwt-decoder-content';

interface ClaimRow {
  name: string;
  label: string;
  value: string;
  /** For time claims: UTC and local time. */
  utc?: string;
  local?: string;
}

/**
 * "/jwt-decoder" (mockup 10 layout): decodes a JSON Web Token as you type
 * and checks its signature with the browser's Web Crypto. Runs in the page:
 * tokens are small, and nothing is ever sent.
 */
@Component({
  selector: 'app-jwt-decoder-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, InputPane, ToolBand, ToolGuide],
  templateUrl: './jwt-decoder-page.html',
  styleUrls: ['../../shared/tool/tool-page.css', './jwt-decoder-page.css'],
})
export class JwtDecoderPage {
  private readonly handoff = inject(JsonHandoff);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly guide = JWT_GUIDE;
  protected readonly sampleSecret = JWT_SAMPLE_SECRET;

  readonly input = signal('');
  readonly message = signal<string | null>(null);
  /** Seconds since 1970, refreshed while the page is open so "expires in" stays true. */
  private readonly now = signal(Date.now() / 1000);

  protected readonly result = computed(() => (this.input().trim() ? decodeJwt(this.input()) : null));
  protected readonly token = computed((): JwtDecoded | null => {
    const r = this.result();
    return r?.ok ? r : null;
  });
  protected readonly problem = computed(() => {
    const r = this.result();
    return r && !r.ok ? r.problem : null;
  });
  protected readonly isSample = computed(() => this.input().trim() === JWT_SAMPLE);

  /** "Valid · expires in 2 hours", "Expired 3 days ago"… */
  protected readonly timeStatus = computed((): { tone: 'ok' | 'bad' | 'plain'; text: string } | null => {
    const t = this.token();
    if (!t || t.kind === 'jwe') return null;
    const state = jwtTimeState(t.payload, this.now());
    if (!state) return { tone: 'plain', text: 'No expiry time (exp)' };
    switch (state.state) {
      case 'expired':
        return { tone: 'bad', text: `Expired ${describeDuration(state.seconds)} ago` };
      case 'not-yet':
        return { tone: 'bad', text: `Not valid for another ${describeDuration(state.seconds)}` };
      default:
        return state.seconds === null
          ? { tone: 'ok', text: 'Valid now · no expiry time' }
          : { tone: 'ok', text: `Valid · expires in ${describeDuration(state.seconds)}` };
    }
  });

  protected readonly claims = computed((): ClaimRow[] => {
    const t = this.token();
    const payload = t?.payload;
    if (!t || payload === null || typeof payload !== 'object' || Array.isArray(payload)) return [];
    return t.claims.map((c) => {
      const row: ClaimRow = { name: c.name, label: c.label, value: show(payload[c.name] as JsonValue) };
      if (c.time) {
        row.utc = `${c.time.replace('T', ' ').replace(/\.000Z$|Z$/, '')} UTC`;
        row.local = new Date(c.time).toLocaleString();
      }
      return row;
    });
  });

  // Signature check
  protected readonly keyKind = signal<'secret' | 'public'>('secret');
  protected readonly secret = signal('');
  protected readonly secretBase64 = signal(false);
  protected readonly publicKey = signal('');
  protected readonly verified = signal<JwtVerifyResult | null>(null);
  protected readonly checking = signal(false);
  protected readonly signed = computed(() => {
    const t = this.token();
    return !!t && t.kind === 'jws' && !!t.signature && t.alg.toLowerCase() !== 'none';
  });

  private verifyGen = 0;
  private verifyTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      this.input.set(JWT_SAMPLE);
      const tick = setInterval(() => this.now.set(Date.now() / 1000), 15_000);
      this.destroyRef.onDestroy(() => clearInterval(tick));
    });

    // Pick the key type the token's algorithm needs.
    effect(() => {
      const alg = this.token()?.alg ?? '';
      if (alg) untracked(() => this.keyKind.set(/^HS/.test(alg) ? 'secret' : 'public'));
    });

    // Check the signature whenever the token or key changes (debounced).
    effect(() => {
      const t = this.token();
      const kind = this.keyKind();
      const text = kind === 'secret' ? this.secret() : this.publicKey();
      const base64 = this.secretBase64();
      untracked(() => this.scheduleVerify(t, kind, text, base64));
    });
    this.destroyRef.onDestroy(() => clearTimeout(this.verifyTimer));
  }

  private scheduleVerify(t: JwtDecoded | null, kind: 'secret' | 'public', text: string, base64: boolean): void {
    clearTimeout(this.verifyTimer);
    const gen = ++this.verifyGen;
    if (!t || !this.signed() || !text.trim()) {
      this.verified.set(null);
      this.checking.set(false);
      return;
    }
    this.checking.set(true);
    const token = this.input();
    this.verifyTimer = setTimeout(async () => {
      const r = await verifyJwt(token, kind === 'secret' ? { kind, text, base64 } : { kind, text });
      if (gen !== this.verifyGen) return;
      this.verified.set(r);
      this.checking.set(false);
    }, 200);
  }

  onInput(text: string): void {
    this.now.set(Date.now() / 1000);
    this.input.set(text);
    this.message.set(null);
  }

  protected useSampleSecret(): void {
    this.keyKind.set('secret');
    this.secretBase64.set(false);
    this.secret.set(JWT_SAMPLE_SECRET);
  }

  protected async copy(text: string, what: string): Promise<void> {
    const ok = await copyText(text);
    this.message.set(ok ? `${what} copied to the clipboard.` : 'Copy failed. Select the text and copy it instead.');
  }

  /** Opens the payload (or header) in another JSON tool. */
  protected open(path: string, text: string): void {
    this.handoff.give(text, null, 'json');
    void this.router.navigate([path]);
  }
}

function show(v: JsonValue | undefined): string {
  if (v === undefined) return '';
  if (typeof v === 'string') return v;
  if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v.join(', ');
  return JSON.stringify(v);
}
