import { describe, expect, it } from 'vitest';
import { decodeJwt, describeDuration, jwtTimeState } from '../src/jwt/jwt';

const enc = new TextEncoder();

function b64url(bytes: Uint8Array | string): string {
  const data = typeof bytes === 'string' ? enc.encode(bytes) : bytes;
  let bin = '';
  for (const b of data) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unsigned(header: object, payload: object | string): string {
  return `${b64url(JSON.stringify(header))}.${b64url(typeof payload === 'string' ? payload : JSON.stringify(payload))}`;
}

const PAYLOAD = { sub: '1234567890', name: 'Ada Lovelace', iat: 1516239022, exp: 1916239022, aud: ['api', 'web'] };

describe('decodeJwt', () => {
  it('decodes the header, payload, claims and signature', () => {
    const token = `${unsigned({ alg: 'HS256', typ: 'JWT' }, PAYLOAD)}.c2ln`;
    const r = decodeJwt(token);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.kind).toBe('jws');
    expect(r.alg).toBe('HS256');
    expect(r.header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(r.payload).toEqual(PAYLOAD);
    expect(r.payloadText).toBe(JSON.stringify(PAYLOAD, null, 2));
    expect(r.signature).toBe('c2ln');
    expect(r.parts).toHaveLength(3);
    expect(r.claims.map((c) => c.name)).toEqual(['sub', 'aud', 'exp', 'iat']);
    expect(r.claims.find((c) => c.name === 'iat')?.time).toBe('2018-01-18T01:30:22.000Z');
    expect(r.notes).toEqual([]);
  });

  it('accepts "Bearer", quotes, padding, spaces and line breaks around the token', () => {
    const token = `${unsigned({ alg: 'HS256' }, { a: 1 })}.c2ln`;
    for (const input of [`Bearer ${token}`, `bearer   ${token}`, `"${token}"`, `  ${token}\n`, `'${token}'`]) {
      expect(decodeJwt(input).ok, input).toBe(true);
    }
    const [h, p, s] = token.split('.');
    const wrapped = decodeJwt(`${h}.${p!.slice(0, 3)}\n${p!.slice(3)}.${s}`);
    expect(wrapped.ok && wrapped.notes[0]).toMatch(/line breaks/);
    expect(decodeJwt(`${h}==.${p}.${s}`).ok).toBe(true);
  });

  it('decodes UTF-8 and shows a non-JSON payload as text', () => {
    const r = decodeJwt(`${unsigned({ alg: 'HS256' }, { name: 'Zoë 😀 中文' })}.c2ln`);
    expect(r.ok && r.payload).toEqual({ name: 'Zoë 😀 中文' });
    const text = decodeJwt(`${unsigned({ alg: 'HS256' }, 'just text')}.c2ln`);
    expect(text.ok && text.payload).toBeNull();
    expect(text.ok && text.payloadText).toBe('just text');
    expect(text.ok && text.notes.join(' ')).toMatch(/isn’t JSON/);
  });

  it('warns about unsigned tokens', () => {
    const r = decodeJwt(`${unsigned({ alg: 'none' }, { a: 1 })}.`);
    expect(r.ok && r.notes.join(' ')).toMatch(/unsigned/);
    expect(r.ok && r.signature).toBe('');
  });

  it('reads only the header of an encrypted token', () => {
    const r = decodeJwt(`${b64url(JSON.stringify({ alg: 'RSA-OAEP', enc: 'A256GCM' }))}.a2V5.aXY.Y2lwaGVy.dGFn`);
    expect(r.ok && r.kind).toBe('jwe');
    expect(r.ok && r.header).toEqual({ alg: 'RSA-OAEP', enc: 'A256GCM' });
    expect(r.ok && r.payload).toBeNull();
    expect(r.ok && r.notes[0]).toMatch(/encrypted/);
  });

  it('explains broken tokens in its own words, never echoing the token', () => {
    const cases: [string, string][] = [
      ['', 'empty'],
      ['   ', 'empty'],
      ['Bearer ', 'empty'],
      ['abc.def', 'jwt-parts'],
      ['a.b.c.d', 'jwt-parts'],
      ['secret-value', 'jwt-parts'],
      ['ab+c.def.ghi', 'jwt-base64'],
      [`${b64url('{"alg":"HS256"}')}.pay/load.sig`, 'jwt-base64'],
      [`${b64url('not json')}.e30.sig`, 'jwt-header'],
      [`${b64url('[1,2]')}.e30.sig`, 'jwt-header'],
      [`${b64url('{"alg":"HS256"}')}.${b64url(new Uint8Array([0xff, 0xfe, 0x00]))}.sig`, 'jwt-encoding'],
    ];
    for (const [input, code] of cases) {
      const r = decodeJwt(input);
      expect(r.ok, input).toBe(false);
      if (!r.ok) {
        expect(r.problem.code, input).toBe(code);
        if (input.trim().length > 6) {
          expect(r.problem.title + r.problem.explanation).not.toContain(input.trim().slice(0, 7));
        }
      }
    }
  });
});

describe('jwtTimeState', () => {
  it('says whether the token is expired, not yet valid or valid', () => {
    expect(jwtTimeState({ exp: 100 }, 150)).toEqual({ state: 'expired', seconds: 50 });
    expect(jwtTimeState({ exp: 100 }, 100)).toEqual({ state: 'expired', seconds: 0 });
    expect(jwtTimeState({ nbf: 200, exp: 300 }, 150)).toEqual({ state: 'not-yet', seconds: 50 });
    expect(jwtTimeState({ exp: 300 }, 150)).toEqual({ state: 'valid', seconds: 150 });
    expect(jwtTimeState({ nbf: 100 }, 150)).toEqual({ state: 'valid', seconds: null });
    expect(jwtTimeState({ iat: 100 }, 150)).toBeNull();
    expect(jwtTimeState({ exp: '100' }, 150)).toBeNull();
    expect(jwtTimeState(null, 150)).toBeNull();
    expect(jwtTimeState([1], 150)).toBeNull();
  });

  it('describes durations in words', () => {
    expect(describeDuration(0)).toBe('0 seconds');
    expect(describeDuration(1)).toBe('1 second');
    expect(describeDuration(59)).toBe('59 seconds');
    expect(describeDuration(3600)).toBe('1 hour');
    expect(describeDuration(3 * 86400 + 5)).toBe('3 days');
    expect(describeDuration(400 * 86400)).toBe('1 year');
  });
});

describe('base64url and UTF-8 decoding', () => {
  it('matches the platform decoders and refuses invalid input', async () => {
    const { base64UrlToBytes, utf8 } = await import('../src/jwt/jwt');
    for (const s of ['', 'a', 'ab', 'abc', 'Zoë 😀 中文', '\u0000\u007f\u0080\u07ff\u0800\uffff', 'x'.repeat(20000)]) {
      const bytes = enc.encode(s);
      const encoded = b64url(bytes);
      expect(Array.from(base64UrlToBytes(encoded)!)).toEqual(Array.from(bytes));
      expect(utf8(bytes)).toBe(s);
    }
    expect(base64UrlToBytes('a')).toBeNull();
    expect(base64UrlToBytes('ab+c')).toBeNull();
    expect(base64UrlToBytes('abé')).toBeNull();
    for (const bad of [[0xff], [0xc0, 0x80], [0xe0, 0x80, 0x80], [0xed, 0xa0, 0x80], [0xf4, 0x90, 0x80, 0x80], [0xe2, 0x82], [0x80]]) {
      expect(utf8(new Uint8Array(bad)), bad.join(',')).toBeNull();
    }
  });
});
