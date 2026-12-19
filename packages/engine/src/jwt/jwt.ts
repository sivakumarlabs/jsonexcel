import type { JsonObject, JsonValue } from '../types';

/** A problem reading a token. Our own words only, never parts of the token. */
export interface JwtProblem {
  code: 'empty' | 'jwt-parts' | 'jwt-base64' | 'jwt-header' | 'jwt-encoding';
  title: string;
  explanation: string;
}

export interface JwtClaim {
  /** Claim name as written in the token, e.g. "exp". */
  name: string;
  /** What it means, e.g. "Expires". */
  label: string;
  /** For time claims: the moment in ISO 8601 (UTC). */
  time?: string;
}

export interface JwtDecoded {
  ok: true;
  /** "jws": signed (header.payload.signature). "jwe": encrypted (five parts; only the header is readable). */
  kind: 'jws' | 'jwe';
  header: JsonObject;
  headerText: string;
  /** The payload as JSON, or null when it isn't JSON (or is encrypted). */
  payload: JsonValue | null;
  /** The payload pretty-printed, or as plain text when it isn't JSON; empty for JWE. */
  payloadText: string;
  /** The signature as written (base64url); empty for JWE and unsigned tokens. */
  signature: string;
  /** The algorithm from the header, e.g. "HS256"; empty when missing. */
  alg: string;
  /** Registered and common claims found in the payload, in a fixed order. */
  claims: JwtClaim[];
  notes: string[];
  /** The three (or five) parts, for showing the token in colour. */
  parts: string[];
}

export type JwtDecodeResult = JwtDecoded | { ok: false; problem: JwtProblem };

const CLAIMS: readonly (readonly [string, string, boolean])[] = [
  ['iss', 'Issuer', false],
  ['sub', 'Subject', false],
  ['aud', 'Audience', false],
  ['exp', 'Expires', true],
  ['nbf', 'Not valid before', true],
  ['iat', 'Issued at', true],
  ['auth_time', 'Signed in at', true],
  ['jti', 'Token ID', false],
  ['azp', 'Authorized party', false],
  ['scope', 'Scope', false],
  ['nonce', 'Nonce', false],
  ['sid', 'Session ID', false],
];

const B64URL = /^[A-Za-z0-9_-]*$/;

/**
 * Decodes a JSON Web Token without checking its signature. Accepts a bare
 * token, "Bearer <token>" or a quoted token. Nothing is fetched or sent.
 */
export function decodeJwt(input: string): JwtDecodeResult {
  let token = input.trim();
  token = token.replace(/^bearer(?:\s+|$)/i, '');
  if (/^(["'`]).*\1$/s.test(token)) token = token.slice(1, -1).trim();
  if (!token) return fail('empty', 'No token yet', 'Paste a JSON Web Token: three parts separated by dots, like xxxxx.yyyyy.zzzzz.');

  const parts = token.split('.');
  if (parts.length !== 3 && parts.length !== 5) {
    return fail(
      'jwt-parts',
      `A token has 3 parts, this has ${parts.length}`,
      'A signed JWT is three base64url parts separated by dots (header.payload.signature); an encrypted one has five. Check that the whole token was copied, with no line breaks or extra text.',
    );
  }
  const notes: string[] = [];
  const cleaned = parts.map((p) => p.replace(/\s+/g, ''));
  if (cleaned.some((p, i) => p !== parts[i])) notes.push('Spaces and line breaks inside the token were ignored.');
  const bad = cleaned.findIndex((p, i) => !B64URL.test(p.replace(/=+$/, '')) && !(i > 0 && p === ''));
  if (bad !== -1) {
    return fail(
      'jwt-base64',
      `The ${partName(bad, cleaned.length)} isn't base64url`,
      'Each part may only contain letters, digits, - and _. Standard base64 characters (+ and /) mean this isn’t a JWT, or it was changed when it was copied.',
    );
  }

  const headerBytes = base64UrlToBytes(cleaned[0] as string);
  const headerText = headerBytes && utf8(headerBytes);
  const header = headerText !== null && headerText !== undefined ? parseObject(headerText) : null;
  if (!header) {
    return fail(
      'jwt-header',
      'The header isn’t readable JSON',
      'The first part of a JWT is a JSON object such as {"alg":"HS256","typ":"JWT"}, base64url-encoded. This one doesn’t decode to that, so this may not be a JWT.',
    );
  }
  const alg = typeof header['alg'] === 'string' ? header['alg'] : '';

  if (cleaned.length === 5) {
    notes.push('This is an encrypted token (JWE). Only its header can be read; the payload needs the recipient’s key.');
    return {
      ok: true,
      kind: 'jwe',
      header,
      headerText: JSON.stringify(header, null, 2),
      payload: null,
      payloadText: '',
      signature: '',
      alg,
      claims: [],
      notes,
      parts: cleaned,
    };
  }

  const payloadBytes = base64UrlToBytes(cleaned[1] as string);
  const payloadRaw = payloadBytes && utf8(payloadBytes);
  if (payloadRaw === null || payloadRaw === undefined) {
    return fail(
      'jwt-encoding',
      'The payload isn’t readable text',
      'The second part didn’t decode to UTF-8 text. It may be compressed or binary, or the token was cut short.',
    );
  }
  let payload: JsonValue | null = null;
  try {
    payload = JSON.parse(payloadRaw) as JsonValue;
  } catch {
    notes.push('The payload isn’t JSON, so it is shown as text.');
  }
  if (header['zip'] !== undefined) notes.push('The header says the payload is compressed ("zip"), which signed tokens shouldn’t use.');

  const signature = cleaned[2] as string;
  if (alg.toLowerCase() === 'none') notes.push('This token is unsigned (alg "none"): anyone can make or change it, so never accept it as proof of anything.');
  else if (!signature) notes.push('The signature part is empty, so this token can’t be verified.');

  const claims: JwtClaim[] = [];
  if (payload !== null && typeof payload === 'object' && !Array.isArray(payload)) {
    for (const [name, label, isTime] of CLAIMS) {
      const v = payload[name];
      if (v === undefined) continue;
      const claim: JwtClaim = { name, label };
      if (isTime && typeof v === 'number' && Number.isFinite(v)) {
        const ms = v * 1000;
        if (Math.abs(ms) <= 8.64e15) claim.time = new Date(ms).toISOString();
      }
      claims.push(claim);
    }
  }

  return {
    ok: true,
    kind: 'jws',
    header,
    headerText: JSON.stringify(header, null, 2),
    payload,
    payloadText: payload === null ? payloadRaw : JSON.stringify(payload, null, 2),
    signature,
    alg,
    claims,
    notes,
    parts: cleaned,
  };
}

export type JwtTimeState =
  | { state: 'expired'; seconds: number }
  | { state: 'not-yet'; seconds: number }
  | { state: 'valid'; seconds: number | null };

/**
 * Whether the token's time claims allow it at `now` (seconds since 1970):
 * how long since it expired, until it becomes valid, or until it expires
 * (null when it has no "exp"). Leeway is the caller's business.
 */
export function jwtTimeState(payload: JsonValue | null, now: number): JwtTimeState | null {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const exp = typeof payload['exp'] === 'number' ? payload['exp'] : null;
  const nbf = typeof payload['nbf'] === 'number' ? payload['nbf'] : null;
  if (exp === null && nbf === null) return null;
  if (exp !== null && now >= exp) return { state: 'expired', seconds: Math.floor(now - exp) };
  if (nbf !== null && now < nbf) return { state: 'not-yet', seconds: Math.ceil(nbf - now) };
  return { state: 'valid', seconds: exp === null ? null : Math.floor(exp - now) };
}

/** "3 days", "1 hour", "45 seconds" */
export function describeDuration(seconds: number): string {
  const units: [number, string][] = [
    [365 * 86400, 'year'],
    [30 * 86400, 'month'],
    [86400, 'day'],
    [3600, 'hour'],
    [60, 'minute'],
    [1, 'second'],
  ];
  const s = Math.max(0, Math.round(seconds));
  for (const [size, name] of units) {
    if (s >= size) {
      const n = Math.floor(s / size);
      return `${n.toLocaleString('en-US')} ${name}${n === 1 ? '' : 's'}`;
    }
  }
  return '0 seconds';
}

const B64_VALUES = (() => {
  const table = new Int16Array(128).fill(-1);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  for (let i = 0; i < chars.length; i++) table[chars.charCodeAt(i)] = i;
  return table;
})();

/** Bytes of a base64url string (padding optional), or null if it isn't valid. */
export function base64UrlToBytes(text: string): Uint8Array | null {
  const s = text.replace(/=+$/, '');
  if (s.length % 4 === 1) return null;
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let bits = 0;
  let value = 0;
  let o = 0;
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    const v = code < 128 ? (B64_VALUES[code] as number) : -1;
    if (v < 0) return null;
    value = (value << 6) | v;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (value >> bits) & 0xff;
    }
  }
  return out;
}

/** Strict UTF-8 decoding: null for invalid bytes (overlong forms, surrogates, cut-off sequences). */
export function utf8(bytes: Uint8Array): string | null {
  let out = '';
  let chunk: number[] = [];
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i] as number;
    let cp: number;
    let n: number;
    if (b < 0x80) {
      cp = b;
      n = 0;
    } else if (b >= 0xc2 && b < 0xe0) {
      cp = b & 0x1f;
      n = 1;
    } else if (b >= 0xe0 && b < 0xf0) {
      cp = b & 0x0f;
      n = 2;
    } else if (b >= 0xf0 && b < 0xf5) {
      cp = b & 0x07;
      n = 3;
    } else return null;
    if (i + n >= bytes.length + (n ? 0 : 1)) return null;
    for (let k = 1; k <= n; k++) {
      const c = bytes[i + k] as number;
      if ((c & 0xc0) !== 0x80) return null;
      cp = (cp << 6) | (c & 0x3f);
    }
    if ((n === 2 && cp < 0x800) || (n === 3 && (cp < 0x10000 || cp > 0x10ffff)) || (cp >= 0xd800 && cp <= 0xdfff)) return null;
    chunk.push(cp);
    if (chunk.length >= 8192) {
      out += String.fromCodePoint(...chunk);
      chunk = [];
    }
    i += n + 1;
  }
  return out + String.fromCodePoint(...chunk);
}

function parseObject(text: string): JsonObject | null {
  try {
    const v = JSON.parse(text) as JsonValue;
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

function partName(i: number, count: number): string {
  if (count === 5) return ['header', 'encrypted key', 'initialization vector', 'ciphertext', 'authentication tag'][i] as string;
  return ['header', 'payload', 'signature'][i] as string;
}

function fail(code: JwtProblem['code'], title: string, explanation: string): JwtDecodeResult {
  return { ok: false, problem: { code, title, explanation } };
}
