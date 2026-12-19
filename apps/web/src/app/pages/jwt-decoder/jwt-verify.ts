import { base64UrlToBytes, decodeJwt, type JsonObject, type JsonValue } from '@jsonexcel/engine';

/**
 * The key to check a signature with:
 * - "secret": the shared secret of HS256/384/512, as text, or base64 when `base64` is set;
 * - "public": a PEM public key (-----BEGIN PUBLIC KEY-----), a JWK, or a JWK set ({"keys": [...]}).
 */
export type JwtKey = { kind: 'secret'; text: string; base64?: boolean } | { kind: 'public'; text: string };

export type JwtVerifyResult = { ok: true; valid: boolean; alg: string; keyId?: string } | { ok: false; message: string };

type Family = 'HMAC' | 'RSASSA-PKCS1-v1_5' | 'RSA-PSS' | 'ECDSA' | 'Ed25519';

interface AlgInfo {
  family: Family;
  hash?: 'SHA-256' | 'SHA-384' | 'SHA-512';
  curve?: 'P-256' | 'P-384' | 'P-521';
}

const ALGS: Record<string, AlgInfo> = {
  HS256: { family: 'HMAC', hash: 'SHA-256' },
  HS384: { family: 'HMAC', hash: 'SHA-384' },
  HS512: { family: 'HMAC', hash: 'SHA-512' },
  RS256: { family: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
  RS384: { family: 'RSASSA-PKCS1-v1_5', hash: 'SHA-384' },
  RS512: { family: 'RSASSA-PKCS1-v1_5', hash: 'SHA-512' },
  PS256: { family: 'RSA-PSS', hash: 'SHA-256' },
  PS384: { family: 'RSA-PSS', hash: 'SHA-384' },
  PS512: { family: 'RSA-PSS', hash: 'SHA-512' },
  ES256: { family: 'ECDSA', hash: 'SHA-256', curve: 'P-256' },
  ES384: { family: 'ECDSA', hash: 'SHA-384', curve: 'P-384' },
  ES512: { family: 'ECDSA', hash: 'SHA-512', curve: 'P-521' },
  EdDSA: { family: 'Ed25519' },
  Ed25519: { family: 'Ed25519' },
};

/** Algorithms `verifyJwt` can check. */
export const JWT_ALGORITHMS = Object.keys(ALGS);

/**
 * Checks a JWT's signature with the browser's own Web Crypto. The token and
 * the key stay on this device; nothing is fetched (a JWK set must be pasted,
 * not given as a URL). Error messages are our own, never key or token text.
 */
export async function verifyJwt(token: string, key: JwtKey): Promise<JwtVerifyResult> {
  const decoded = decodeJwt(token);
  if (!decoded.ok) return { ok: false, message: decoded.problem.title };
  if (decoded.kind === 'jwe') return { ok: false, message: 'Encrypted tokens (JWE) are decrypted, not verified, and need the private key; this tool doesn’t do that.' };
  const alg = decoded.alg;
  if (alg.toLowerCase() === 'none') return { ok: false, message: 'This token is unsigned (alg "none"), so there is no signature to check.' };
  const info = ALGS[alg];
  if (!info) return { ok: false, message: `This token’s algorithm isn’t supported here. Supported: ${JWT_ALGORITHMS.join(', ')}.` };
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return { ok: false, message: 'This browser can’t check signatures here (Web Crypto needs a secure https page).' };
  const signature = base64UrlToBytes(decoded.signature);
  if (!signature || signature.length === 0) return { ok: false, message: 'The signature part is empty or isn’t base64url.' };
  const [h, p] = decoded.parts;
  const data = new TextEncoder().encode(`${h}.${p}`);

  let cryptoKey: CryptoKey;
  let keyId: string | undefined;
  try {
    if (info.family === 'HMAC') {
      if (key.kind !== 'secret') return { ok: false, message: `${alg} is signed with a shared secret. Choose “Secret” and paste it.` };
      const bytes = key.base64 ? decodeBase64Any(key.text) : new TextEncoder().encode(key.text);
      if (!bytes) return { ok: false, message: 'The secret isn’t valid base64. Untick “Secret is base64” if it is plain text.' };
      if (bytes.length === 0) return { ok: false, message: 'Enter the secret first.' };
      cryptoKey = await subtle.importKey('raw', bytes as BufferSource, { name: 'HMAC', hash: info.hash as string }, false, ['verify']);
    } else {
      if (key.kind !== 'public') return { ok: false, message: `${alg} is checked with a public key. Choose “Public key” and paste it (PEM or JWK).` };
      const imported = await importPublicKey(key.text, info, decoded.header);
      if ('message' in imported) return { ok: false, message: imported.message };
      cryptoKey = imported.key;
      keyId = imported.keyId;
    }
  } catch {
    return { ok: false, message: `This key couldn’t be used for ${alg}. Check that it is the right type of key for this algorithm.` };
  }

  try {
    const params = verifyParams(info);
    const valid = await subtle.verify(params, cryptoKey, signature as BufferSource, data as BufferSource);
    return keyId === undefined ? { ok: true, valid, alg } : { ok: true, valid, alg, keyId };
  } catch {
    return { ok: false, message: `The signature couldn’t be checked with this key for ${alg}.` };
  }
}

function verifyParams(info: AlgInfo): AlgorithmIdentifier | RsaPssParams | EcdsaParams {
  switch (info.family) {
    case 'RSA-PSS':
      return { name: 'RSA-PSS', saltLength: info.hash === 'SHA-256' ? 32 : info.hash === 'SHA-384' ? 48 : 64 };
    case 'ECDSA':
      return { name: 'ECDSA', hash: info.hash as string };
    default:
      return { name: info.family };
  }
}

function importParams(info: AlgInfo): AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams {
  switch (info.family) {
    case 'RSASSA-PKCS1-v1_5':
    case 'RSA-PSS':
      return { name: info.family, hash: info.hash as string };
    case 'ECDSA':
      return { name: 'ECDSA', namedCurve: info.curve as string };
    default:
      return { name: info.family };
  }
}

async function importPublicKey(
  text: string,
  info: AlgInfo,
  header: JsonObject,
): Promise<{ key: CryptoKey; keyId?: string } | { message: string }> {
  const subtle = globalThis.crypto.subtle;
  const trimmed = text.trim();
  if (!trimmed) return { message: 'Paste the public key first (PEM or JWK).' };

  if (trimmed.startsWith('-----BEGIN')) {
    const label = /^-----BEGIN ([A-Z0-9 ]+)-----/.exec(trimmed)?.[1] ?? '';
    if (label.includes('PRIVATE')) return { message: 'That is a private key. Checking a signature only needs the public key, so paste that instead (and keep the private key secret).' };
    if (label === 'CERTIFICATE') return { message: 'That is a certificate. Paste its public key (-----BEGIN PUBLIC KEY-----) instead.' };
    if (label === 'RSA PUBLIC KEY') return { message: 'That is an RSA key in PKCS#1 form (BEGIN RSA PUBLIC KEY). Paste it in SPKI form (BEGIN PUBLIC KEY) instead.' };
    if (label !== 'PUBLIC KEY') return { message: 'Paste a public key that starts with -----BEGIN PUBLIC KEY-----, or a JWK.' };
    const body = trimmed.replace(/-----(BEGIN|END) PUBLIC KEY-----/g, '').replace(/\s+/g, '');
    const der = decodeBase64Any(body);
    if (!der) return { message: 'The PEM key isn’t valid base64.' };
    return { key: await subtle.importKey('spki', der as BufferSource, importParams(info), false, ['verify']) };
  }

  let json: JsonValue;
  try {
    json = JSON.parse(trimmed) as JsonValue;
  } catch {
    return { message: 'Paste a PEM public key (-----BEGIN PUBLIC KEY-----) or a JWK in JSON. Key URLs aren’t fetched.' };
  }
  if (json === null || typeof json !== 'object' || Array.isArray(json)) return { message: 'A JWK is a JSON object.' };
  let jwk: JsonObject = json;
  let keyId: string | undefined;
  if (Array.isArray(json['keys'])) {
    const keys = json['keys'].filter((k): k is JsonObject => k !== null && typeof k === 'object' && !Array.isArray(k));
    const kid = typeof header['kid'] === 'string' ? header['kid'] : undefined;
    const match = kid === undefined ? (keys.length === 1 ? keys[0] : undefined) : keys.find((k) => k['kid'] === kid);
    if (!match) {
      return {
        message:
          kid === undefined
            ? 'The token has no key ID ("kid") and the key set holds several keys. Paste just the one to use.'
            : 'No key in this set matches the token’s key ID ("kid").',
      };
    }
    jwk = match;
    keyId = typeof match['kid'] === 'string' ? match['kid'] : undefined;
  }
  if (jwk['d'] !== undefined) return { message: 'That JWK holds a private key. Checking a signature only needs the public key, so paste that instead.' };
  // Only the fields Web Crypto needs: an "alg" or "use" in the JWK that disagrees would make the import fail for the wrong reason.
  const fields: JsonObject = {};
  for (const name of ['kty', 'crv', 'x', 'y', 'n', 'e']) if (jwk[name] !== undefined) fields[name] = jwk[name] as JsonValue;
  const key = await subtle.importKey('jwk', fields as JsonWebKey, importParams(info), false, ['verify']);
  return keyId === undefined ? { key } : { key, keyId };
}

/** Bytes of standard or URL-safe base64 (padding optional), or null. */
function decodeBase64Any(text: string): Uint8Array | null {
  const s = text.replace(/\s+/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return base64UrlToBytes(s);
}
