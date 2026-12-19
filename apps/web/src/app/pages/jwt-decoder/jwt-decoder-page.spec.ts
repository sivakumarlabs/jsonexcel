import { renderTool } from '../../testing/render-tool';
import { JwtDecoderPage } from './jwt-decoder-page';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function b64url(s: string): string {
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('JwtDecoderPage', () => {
  it('decodes the sample: header, payload, claims and time status', async () => {
    const { el } = await renderTool(JwtDecoderPage);
    const pres = Array.from(el.querySelectorAll('.out pre')).map((p) => p.textContent ?? '');
    expect(pres[0]).toContain('"alg": "HS256"');
    expect(pres[1]).toContain('"name": "Ana Silva"');
    const claims = Array.from(el.querySelectorAll('.claims tbody td:first-child')).map((td) => td.textContent?.trim());
    expect(claims).toEqual(['iss', 'sub', 'aud', 'exp', 'iat']);
    expect(el.querySelector('.claims')!.textContent).toContain('2100-01-01 00:00:00 UTC');
    expect(el.querySelector('.bar .time')!.textContent).toContain('Valid · expires in');
    expect(el.querySelector('.out .badge')!.textContent).toContain('HS256');
  });

  it('verifies the signature with the right secret and rejects a wrong one', async () => {
    const { el, fixture, type } = await renderTool(JwtDecoderPage);
    const secret = el.querySelector<HTMLInputElement>('.verify input[type=text]')!;
    await type(secret, 'wrong-secret');
    await wait(400);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.querySelector('.result')!.textContent).toContain('Invalid signature');
    el.querySelector<HTMLButtonElement>('.hint .link')!.click();
    await wait(400);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.querySelector('.result')!.textContent).toContain('Signature verified');
  });

  it('explains a broken token and flags an expired one', async () => {
    const { el, input, type } = await renderTool(JwtDecoderPage);
    await type(input(), 'not-a-token');
    expect(el.querySelector('.problem')!.textContent).toContain('A token has 3 parts, this has 1');
    const expired = `${b64url('{"alg":"HS256"}')}.${b64url('{"exp":1000}')}.c2ln`;
    await type(input(), `Bearer ${expired}`);
    expect(el.querySelector('.bar .time')!.textContent).toContain('Expired');
    const unsigned = `${b64url('{"alg":"none"}')}.${b64url('{"a":1}')}.`;
    await type(input(), unsigned);
    expect(el.querySelector('.below')!.textContent).toContain('unsigned');
    expect(el.querySelector('.verify')).toBeNull();
  });
});
