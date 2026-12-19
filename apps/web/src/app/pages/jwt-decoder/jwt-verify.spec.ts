import { verifyJwt } from './jwt-verify';

const subtle = globalThis.crypto.subtle;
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

async function sign(alg: string, key: CryptoKey, header: object, payload: object): Promise<string> {
  const input = unsigned({ alg, typ: 'JWT', ...header }, payload);
  const params =
    alg.startsWith('PS')
      ? { name: 'RSA-PSS', saltLength: Number(alg.slice(2)) / 8 }
      : alg.startsWith('ES')
        ? { name: 'ECDSA', hash: `SHA-${alg.slice(2)}` }
        : alg.startsWith('RS')
          ? { name: 'RSASSA-PKCS1-v1_5' }
          : alg.startsWith('HS')
            ? { name: 'HMAC' }
            : { name: 'Ed25519' };
  const sig = new Uint8Array(await subtle.sign(params, key, enc.encode(input)));
  return `${input}.${b64url(sig)}`;
}

async function pem(key: CryptoKey): Promise<string> {
  const der = new Uint8Array(await subtle.exportKey('spki', key));
  const body = b64url(der).replace(/-/g, '+').replace(/_/g, '/');
  const lines = body.match(/.{1,64}/g)!.join('\n');
  return `-----BEGIN PUBLIC KEY-----\n${lines}\n-----END PUBLIC KEY-----\n`;
}

const PAYLOAD = { sub: '1234567890', name: 'Ada Lovelace', iat: 1516239022, exp: 1916239022, aud: ['api', 'web'] };

describe('verifyJwt', () => {
  it('checks HS256/384/512 with a text or base64 secret', async () => {
    for (const bits of [256, 384, 512]) {
      const alg = `HS${bits}`;
      const key = await subtle.importKey('raw', enc.encode('my-secret'), { name: 'HMAC', hash: `SHA-${bits}` }, false, ['sign']);
      const token = await sign(alg, key, {}, PAYLOAD);
      expect(await verifyJwt(token, { kind: 'secret', text: 'my-secret' })).toEqual({ ok: true, valid: true, alg });
      expect(await verifyJwt(token, { kind: 'secret', text: 'wrong' })).toEqual({ ok: true, valid: false, alg });
      expect(await verifyJwt(token, { kind: 'secret', text: btoa('my-secret'), base64: true })).toEqual({ ok: true, valid: true, alg });
    }
  });

  it('checks RS, PS, ES and EdDSA tokens with a PEM key or a JWK', async () => {
    const pairs: [string, RsaHashedKeyGenParams | EcKeyGenParams | AlgorithmIdentifier][] = [
      ['RS256', { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }],
      ['RS512', { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-512' }],
      ['PS256', { name: 'RSA-PSS', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }],
      ['ES256', { name: 'ECDSA', namedCurve: 'P-256' }],
      ['ES384', { name: 'ECDSA', namedCurve: 'P-384' }],
      ['ES512', { name: 'ECDSA', namedCurve: 'P-521' }],
      ['EdDSA', { name: 'Ed25519' }],
    ];
    for (const [alg, gen] of pairs) {
      const { privateKey, publicKey } = (await subtle.generateKey(gen, true, ['sign', 'verify'])) as CryptoKeyPair;
      const token = await sign(alg, privateKey, {}, PAYLOAD);
      expect(await verifyJwt(token, { kind: 'public', text: await pem(publicKey) }), alg).toEqual({ ok: true, valid: true, alg });
      const jwk = await subtle.exportKey('jwk', publicKey);
      expect(await verifyJwt(token, { kind: 'public', text: JSON.stringify(jwk) }), alg).toEqual({ ok: true, valid: true, alg });
      // A changed payload with the old signature fails.
      const [h, , s] = token.split('.');
      const forged = `${h}.${b64url(JSON.stringify({ ...PAYLOAD, sub: 'admin' }))}.${s}`;
      expect(await verifyJwt(forged, { kind: 'public', text: await pem(publicKey) }), alg).toEqual({ ok: true, valid: false, alg });
    }
  });

  it('picks the key from a JWK set by the token’s kid', async () => {
    const gen = { name: 'ECDSA', namedCurve: 'P-256' };
    const a = (await subtle.generateKey(gen, true, ['sign', 'verify'])) as CryptoKeyPair;
    const b = (await subtle.generateKey(gen, true, ['sign', 'verify'])) as CryptoKeyPair;
    const set = JSON.stringify({
      keys: [
        { ...(await subtle.exportKey('jwk', a.publicKey)), kid: 'a', alg: 'ES256', use: 'sig' },
        { ...(await subtle.exportKey('jwk', b.publicKey)), kid: 'b', alg: 'ES256', use: 'sig' },
      ],
    });
    const token = await sign('ES256', b.privateKey, { kid: 'b' }, PAYLOAD);
    expect(await verifyJwt(token, { kind: 'public', text: set })).toEqual({ ok: true, valid: true, alg: 'ES256', keyId: 'b' });
    const other = await sign('ES256', b.privateKey, { kid: 'c' }, PAYLOAD);
    expect(await verifyJwt(other, { kind: 'public', text: set })).toEqual({ ok: false, message: expect.stringMatching(/No key in this set/) });
    const noKid = await sign('ES256', b.privateKey, {}, PAYLOAD);
    expect(await verifyJwt(noKid, { kind: 'public', text: set })).toEqual({ ok: false, message: expect.stringMatching(/no key ID/) });
  });

  it('refuses private keys, certificates and mismatched key types with a clear message', async () => {
    const hs = await sign('HS256', await subtle.importKey('raw', enc.encode('s'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), {}, PAYLOAD);
    const { privateKey, publicKey } = (await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const es = await sign('ES256', privateKey, {}, PAYLOAD);
    const message = async (token: string, key: Parameters<typeof verifyJwt>[1]) => {
      const r = await verifyJwt(token, key);
      return r.ok ? 'ok' : r.message;
    };
    expect(await message(hs, { kind: 'public', text: await pem(publicKey) })).toMatch(/shared secret/);
    expect(await message(es, { kind: 'secret', text: 's' })).toMatch(/public key/);
    expect(await message(es, { kind: 'public', text: '-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----' })).toMatch(/private key/);
    expect(await message(es, { kind: 'public', text: '-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----' })).toMatch(/certificate/);
    expect(await message(es, { kind: 'public', text: '-----BEGIN RSA PUBLIC KEY-----\nAAAA\n-----END RSA PUBLIC KEY-----' })).toMatch(/PKCS#1/);
    const priv = await subtle.exportKey('jwk', privateKey);
    expect(await message(es, { kind: 'public', text: JSON.stringify(priv) })).toMatch(/private key/);
    expect(await message(es, { kind: 'public', text: 'https://example.com/.well-known/jwks.json' })).toMatch(/aren’t fetched/);
    expect(await message(es, { kind: 'public', text: '' })).toMatch(/Paste the public key/);
    // An RSA key for an ES256 token.
    const rsa = (await subtle.generateKey(
      { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
      true,
      ['sign', 'verify'],
    )) as CryptoKeyPair;
    expect(await message(es, { kind: 'public', text: await pem(rsa.publicKey) })).toMatch(/couldn’t be used for ES256/);
    expect(await message(hs, { kind: 'secret', text: '' })).toMatch(/Enter the secret/);
    expect(await message(hs, { kind: 'secret', text: '***', base64: true })).toMatch(/base64/);
  });

  it('refuses unsigned, encrypted and unknown-algorithm tokens', async () => {
    const none = await verifyJwt(`${unsigned({ alg: 'none' }, PAYLOAD)}.`, { kind: 'secret', text: 'x' });
    expect(!none.ok && none.message).toMatch(/unsigned/);
    const jwe = await verifyJwt(`${b64url('{"alg":"dir","enc":"A256GCM"}')}..aXY.Y2lwaGVy.dGFn`, { kind: 'secret', text: 'x' });
    expect(!jwe.ok && jwe.message).toMatch(/JWE/);
    const odd = await verifyJwt(`${unsigned({ alg: '<script>' }, PAYLOAD)}.c2ln`, { kind: 'secret', text: 'x' });
    expect(!odd.ok && odd.message).toMatch(/isn’t supported/);
    expect(!odd.ok && odd.message).not.toContain('<script>');
  });
});
