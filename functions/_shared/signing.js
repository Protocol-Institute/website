// The PI action-signing context. BDFX recomputes all of this on its side, so changing anything
// here is a new format version, never an edit. Spec: docs/authentication.md, "Passkeys and action signing".
//
//   summary_hash = hex(SHA-256(canonical(summary)))
//   context      = canonical({ client, digest, instance, nonce, request_id, subject, summary_hash, v })
//
//   pi-sign/1: subject = the member's slug   (frozen; existing proofs stay verifiable)
//   pi-sign/2: subject = the member's uid    (migration 075; the same fields otherwise)
//   host-sign/1: pi-sign/2 under the BDFX host contract's name (bdfx-host/1; migration 078)
//   challenge    = SHA-256(UTF-8 bytes of context)        (32 bytes; base64url in clientDataJSON)
//
// canonical(x): JSON with object keys sorted by UTF-16 code unit at every level, no whitespace.
// Summaries hold only strings, so number formatting never enters the format.

import { sha256, sha256hex, b64urlEncode } from './webauthn.js';

export const SIGN_FORMAT = 'pi-sign/1';
export const SIGN_FORMATS = ['pi-sign/1', 'pi-sign/2', 'host-sign/1'];
/** Formats whose signed subject is the permanent member uid. */
export const UID_FORMATS = ['pi-sign/2', 'host-sign/1'];

export function canonicalJson(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new Error('canonical JSON allows only safe integers');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  if (typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
  }
  throw new Error('value not representable in canonical JSON');
}

const MAX_TEXT = 300, MAX_LINES = 20;
const isText = (s, max = MAX_TEXT) => typeof s === 'string' && s.trim().length > 0 && s.length <= max && !/[\u0000-\u001f\u007f]/.test(s);

/** The summary a member is shown: { title, lines: [{ label, value }] }, strings only. Returns an error or null. */
export function summaryError(summary) {
  if (!summary || typeof summary !== 'object' || Array.isArray(summary)) return 'summary must be an object';
  const keys = Object.keys(summary);
  if (keys.some(k => k !== 'title' && k !== 'lines')) return 'summary may hold only title and lines';
  if (!isText(summary.title)) return 'summary.title must be 1-300 characters of text';
  if (!Array.isArray(summary.lines) || summary.lines.length > MAX_LINES) return `summary.lines must be an array of at most ${MAX_LINES}`;
  for (const line of summary.lines) {
    if (!line || typeof line !== 'object' || Array.isArray(line)) return 'each summary line must be an object';
    if (Object.keys(line).some(k => k !== 'label' && k !== 'value')) return 'summary lines hold only label and value';
    if (!isText(line.label, 100) || !isText(line.value)) return 'summary line label (1-100) and value (1-300) must be text';
  }
  return null;
}

export async function summaryHash(summary) {
  return sha256hex(canonicalJson(summary));
}

/** pi-sign/1. Returns { context (the exact JSON text), challenge (base64url) }. */
export async function signingContext({ client, digest, instance, nonce, request_id, subject, summary_hash }) {
  const context = canonicalJson({ client, digest, instance, nonce, request_id, subject, summary_hash, v: SIGN_FORMAT });
  return { context, challenge: b64urlEncode(await sha256(context)) };
}

/** Any format in SIGN_FORMATS; `subject` is the slug for pi-sign/1 and the uid for the others. */
export async function signingContextFor(format, { client, digest, instance, nonce, request_id, subject, summary_hash }) {
  if (format === SIGN_FORMAT) return signingContext({ client, digest, instance, nonce, request_id, subject, summary_hash });
  if (!UID_FORMATS.includes(format)) throw new Error(`unknown signing format ${format}`);
  const context = canonicalJson({ client, digest, instance, nonce, request_id, subject, summary_hash, v: format });
  return { context, challenge: b64urlEncode(await sha256(context)) };
}
