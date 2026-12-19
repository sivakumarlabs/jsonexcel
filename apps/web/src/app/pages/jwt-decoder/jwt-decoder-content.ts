import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JWT_GUIDE: GuideContent = {
  howTo: {
    title: 'How to decode a JWT',
    steps: [
      { lead: 'Paste the token', text: 'with or without “Bearer ”. The header and payload are decoded as you type.' },
      { lead: 'Read the claims', text: 'such as who issued it, who it is for and when it expires, shown as dates in UTC and your own time zone.' },
      { lead: 'Verify the signature', text: 'if you have the secret or the public key, to check that nobody changed the token.' },
    ],
  },
  table: {
    title: 'Common JWT claims',
    intro: 'A JWT’s payload is a JSON object. These standard claims have fixed meanings; times are seconds since 1 January 1970 (UTC).',
    columns: ['Claim', 'Name', 'Meaning'],
    rows: [
      ['iss', 'Issuer', 'Who created and signed the token'],
      ['sub', 'Subject', 'Who the token is about, usually a user ID'],
      ['aud', 'Audience', 'Which service the token is meant for'],
      ['exp', 'Expires', 'After this time the token must be refused'],
      ['nbf', 'Not valid before', 'Before this time the token must be refused'],
      ['iat', 'Issued at', 'When the token was created'],
      ['jti', 'Token ID', 'A unique ID, used to stop a token being reused'],
    ],
  },
  sections: [
    {
      title: 'Decoding is not verifying',
      body: [
        {
          text: 'Anyone can read a JWT: the header and payload are only base64url-encoded, not encrypted. Don’t put secrets in a payload. What makes a token trustworthy is its signature, which only the holder of the secret or private key can make. To check it here, paste the shared secret (HS256, HS384, HS512) or the public key as PEM or JWK (RS, PS, ES and EdDSA). Inspect the payload as a tree in the ',
        },
        { text: '', link: { label: 'JSON Viewer', path: '/json-viewer' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about JSON Web Tokens',
  faqs: [
    {
      q: 'Is it safe to paste a real token here?',
      a: 'The token, the secret and the key stay in your browser: decoding and signature checks use the browser’s own Web Crypto, and your data is never sent. Even so, treat a live token like a password, and prefer expired or test tokens when you can.',
    },
    {
      q: 'Why does it say “Invalid signature”?',
      a: 'The token was signed with a different secret or key, the secret is base64 and “Secret is base64” is off (or the other way round), or the header or payload was changed after signing. A valid signature with the right key is the only proof the token is genuine.',
    },
    {
      q: 'Which algorithms can it verify?',
      a: 'HS256, HS384 and HS512 with a shared secret; RS256, RS384, RS512, PS256, PS384, PS512, ES256, ES384, ES512 and EdDSA (Ed25519) with a public key in PEM (BEGIN PUBLIC KEY) or JWK form, including a JWK set, where the key is picked by the token’s kid.',
    },
    {
      q: 'Can it fetch the public key from a JWKS URL?',
      a: 'No. Nothing is fetched, so the page never contacts another site. Open the JWKS URL yourself and paste its contents.',
    },
    {
      q: 'Can it decrypt encrypted tokens (JWE)?',
      a: 'No. An encrypted token has five parts instead of three; its header is shown, but the payload can only be read with the recipient’s private key.',
    },
    {
      q: 'What is alg “none”?',
      a: 'An unsigned token. Anyone can create or change one, so a server must never accept it. The decoder warns when it sees one.',
    },
  ],
  related: [
    { label: 'JSON Viewer', path: '/json-viewer' },
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'Schema Validator', path: '/json-schema-validator' },
    { label: 'JSON Validator', path: '/json-validator' },
  ],
};

/** Signed with the secret below (HS256); "exp" is in 2100. */
export const JWT_SAMPLE =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGguZXhhbXBsZS5jb20iLCJzdWIiOiJ1c2VyLTEwNDEiLCJhdWQiOiJvcmRlcnMtYXBpIiwibmFtZSI6IkFuYSBTaWx2YSIsImVtYWlsIjoiYW5hQGV4YW1wbGUuY29tIiwicm9sZXMiOlsiZWRpdG9yIiwiYmlsbGluZyJdLCJpYXQiOjE3NjcyMjU2MDAsImV4cCI6NDEwMjQ0NDgwMH0.rjyRsGD8y8gdKJj1AQgQmxvL1ihpvPwybtsmmHCgpaU';
export const JWT_SAMPLE_SECRET = 'jsonexcel-demo-secret';
