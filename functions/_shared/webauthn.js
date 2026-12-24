// Minimal WebAuthn verifier for PI passkeys (ES256 only), with no dependencies.
// Used by the auth Worker (auth/), which serves auth.protocol-institute.org, the relying party.
// See docs/passkey-signing-brief.md and docs/authentication.md, "Passkeys and action signing".
//
// Covers what PI needs and nothing more:
//   - registration with attestation 'none' (attestation statements are not verified)
//   - assertions with user verification required
//   - P-256 public keys kept as JWK, signatures checked with WebCrypto after DER -> raw conversion

const enc = new TextEncoder();
const dec = new TextDecoder();

// ── base64url ──────────────────────────────────────────────────────────────

export function b64urlEncode(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(str) {
  if (typeof str !== 'string' || !/^[A-Za-z0-9_-]*$/.test(str)) throw new WebAuthnError('bad base64url');
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function randomB64url(n = 32) {
  return b64urlEncode(crypto.getRandomValues(new Uint8Array(n)));
}

export async function sha256(data) {
  const bytes = typeof data === 'string' ? enc.encode(data) : data;
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
}

export async function sha256hex(data) {
  return [...await sha256(data)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export class WebAuthnError extends Error {}

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

// ── CBOR (the subset authenticators emit: ints, byte/text strings, arrays, maps, simple values) ──

export function cborDecode(bytes, offset = 0) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function readLen(ai, at) {
    if (ai < 24) return [ai, at];
    if (ai === 24) return [view.getUint8(at), at + 1];
    if (ai === 25) return [view.getUint16(at), at + 2];
    if (ai === 26) return [view.getUint32(at), at + 4];
    if (ai === 27) {
      const n = view.getBigUint64(at);
      if (n > BigInt(Number.MAX_SAFE_INTEGER)) throw new WebAuthnError('CBOR integer too large');
      return [Number(n), at + 8];
    }
    throw new WebAuthnError('unsupported CBOR length');
  }
  function item(at) {
    if (at >= bytes.length) throw new WebAuthnError('truncated CBOR');
    const ib = bytes[at];
    const major = ib >> 5;
    const [len, next] = readLen(ib & 31, at + 1);
    switch (major) {
      case 0: return [len, next];
      case 1: return [-1 - len, next];
      case 2:
        if (next + len > bytes.length) throw new WebAuthnError('truncated CBOR');
        return [bytes.slice(next, next + len), next + len];
      case 3:
        if (next + len > bytes.length) throw new WebAuthnError('truncated CBOR');
        return [dec.decode(bytes.slice(next, next + len)), next + len];
      case 4: {
        const arr = []; let p = next;
        for (let i = 0; i < len; i++) { const [v, q] = item(p); arr.push(v); p = q; }
        return [arr, p];
      }
      case 5: {
        const map = new Map(); let p = next;
        for (let i = 0; i < len; i++) {
          const [k, q] = item(p); const [v, r] = item(q); map.set(k, v); p = r;
        }
        return [map, p];
      }
      case 7:
        if ((ib & 31) === 20) return [false, at + 1];
        if ((ib & 31) === 21) return [true, at + 1];
        if ((ib & 31) === 22) return [null, at + 1];
        throw new WebAuthnError('unsupported CBOR simple value');
      default:
        throw new WebAuthnError('unsupported CBOR type');
    }
  }
  const [value, end] = item(offset);
  return { value, end };
}

// ── authenticator data ─────────────────────────────────────────────────────

export const FLAG_UP = 0x01, FLAG_UV = 0x04, FLAG_AT = 0x40;

export function parseAuthData(authData) {
  if (authData.length < 37) throw new WebAuthnError('authenticator data too short');
  const out = {
    rpIdHash: authData.slice(0, 32),
    flags: authData[32],
    signCount: new DataView(authData.buffer, authData.byteOffset + 33, 4).getUint32(0),
  };
  if (out.flags & FLAG_AT) {
    if (authData.length < 55) throw new WebAuthnError('attested credential data too short');
    const idLen = (authData[53] << 8) | authData[54];
    if (55 + idLen > authData.length) throw new WebAuthnError('credential id overruns data');
    out.credentialId = authData.slice(55, 55 + idLen);
    out.coseKey = cborDecode(authData, 55 + idLen).value;
  }
  return out;
}

/** COSE_Key (EC2, ES256, P-256) -> JWK. Anything else is refused: PI accepts ES256 only. */
export function coseToJwk(cose) {
  if (!(cose instanceof Map)) throw new WebAuthnError('bad COSE key');
  if (cose.get(1) !== 2 || cose.get(3) !== -7 || cose.get(-1) !== 1) throw new WebAuthnError('only ES256 (P-256) keys are accepted');
  const x = cose.get(-2), y = cose.get(-3);
  if (!(x instanceof Uint8Array) || !(y instanceof Uint8Array) || x.length !== 32 || y.length !== 32) throw new WebAuthnError('bad P-256 coordinates');
  return { kty: 'EC', crv: 'P-256', x: b64urlEncode(x), y: b64urlEncode(y) };
}

/** ECDSA signature as WebAuthn returns it (ASN.1 DER) -> raw r||s (64 bytes) for WebCrypto. */
export function derToRaw(der) {
  let p = 0;
  const fail = () => { throw new WebAuthnError('bad DER signature'); };
  if (der[p++] !== 0x30) fail();
  let seqLen = der[p++];
  if (seqLen & 0x80) { if (seqLen !== 0x81) fail(); seqLen = der[p++]; }
  if (p + seqLen !== der.length) fail();
  const part = () => {
    if (der[p++] !== 0x02) fail();
    const len = der[p++];
    if (len < 1 || len > 33 || p + len > der.length) fail();
    let v = der.slice(p, p + len); p += len;
    while (v.length > 32 && v[0] === 0) v = v.slice(1);
    if (v.length > 32) fail();
    const out = new Uint8Array(32); out.set(v, 32 - v.length); return out;
  };
  const r = part(), s = part();
  if (p !== der.length) fail();
  const raw = new Uint8Array(64); raw.set(r, 0); raw.set(s, 32); return raw;
}

function parseClientData(clientDataJSON) {
  try { return JSON.parse(dec.decode(clientDataJSON)); } catch { throw new WebAuthnError('bad client data'); }
}

function checkClientData(cd, { type, challenge, origin }) {
  if (cd.type !== type) throw new WebAuthnError('wrong ceremony type');
  if (typeof cd.challenge !== 'string' || !bytesEqual(enc.encode(cd.challenge), enc.encode(challenge))) throw new WebAuthnError('challenge mismatch');
  if (cd.origin !== origin) throw new WebAuthnError('wrong origin');
  if (cd.crossOrigin === true) throw new WebAuthnError('cross-origin ceremony refused');
}

async function checkAuthData(ad, rpId) {
  if (!bytesEqual(ad.rpIdHash, await sha256(rpId))) throw new WebAuthnError('wrong RP ID');
  if (!(ad.flags & FLAG_UP)) throw new WebAuthnError('user presence missing');
  if (!(ad.flags & FLAG_UV)) throw new WebAuthnError('user verification missing');
}

/**
 * Verify a registration (navigator.credentials.create) response.
 * input: { clientDataJSON, attestationObject } as base64url; expected: { challenge (b64url), origin, rpId }.
 * Returns { credentialId (b64url), publicKey (JWK), signCount }.
 */
export async function verifyRegistration(input, expected) {
  const clientData = b64urlDecode(input.clientDataJSON);
  checkClientData(parseClientData(clientData), { type: 'webauthn.create', ...expected });
  const att = cborDecode(b64urlDecode(input.attestationObject)).value;
  if (!(att instanceof Map) || !(att.get('authData') instanceof Uint8Array)) throw new WebAuthnError('bad attestation object');
  const ad = parseAuthData(att.get('authData'));
  await checkAuthData(ad, expected.rpId);
  if (!ad.credentialId) throw new WebAuthnError('no attested credential');
  const publicKey = coseToJwk(ad.coseKey);
  return { credentialId: b64urlEncode(ad.credentialId), publicKey, signCount: ad.signCount };
}

/**
 * Verify an assertion (navigator.credentials.get) response.
 * input: { authenticatorData, clientDataJSON, signature } as base64url;
 * expected: { challenge (b64url), origin, rpId, publicKey (JWK), signCount (stored) }.
 * Returns { signCount }.
 */
export async function verifyAssertion(input, expected) {
  const clientData = b64urlDecode(input.clientDataJSON);
  checkClientData(parseClientData(clientData), { type: 'webauthn.get', challenge: expected.challenge, origin: expected.origin });
  const authData = b64urlDecode(input.authenticatorData);
  const ad = parseAuthData(authData);
  await checkAuthData(ad, expected.rpId);
  const key = await crypto.subtle.importKey('jwk', { ...expected.publicKey, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const signed = new Uint8Array(authData.length + 32);
  signed.set(authData, 0);
  signed.set(await sha256(clientData), authData.length);
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, derToRaw(b64urlDecode(input.signature)), signed);
  if (!ok) throw new WebAuthnError('bad signature');
  // Counters: synced passkeys report 0. When either side is non-zero, the counter must grow.
  const stored = expected.signCount || 0;
  if ((ad.signCount !== 0 || stored !== 0) && ad.signCount <= stored) throw new WebAuthnError('signature counter did not increase');
  return { signCount: ad.signCount };
}
