// Member identity (migration 075). Three names for one member:
//   uid   — permanent, opaque ('pim_' + 20 hex). What apps store. Never changes or recurs.
//   slug  — the site's internal key and the readable name in URLs. Can be renamed by hand;
//           old slugs go to member_slug_history and keep resolving, and are never reissued.
//   email — the sign-in address (members' primary key). Never shown to apps.

export const UID_PATTERN = /^pim_[0-9a-f]{20}$/;

function baseSlug(name, email) {
  const fromName = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  if (fromName) return fromName;
  const fromEmail = String(email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return fromEmail || 'member';
}

/** True if no member holds the slug and it isn't retired. */
export async function slugAvailable(env, slug) {
  const row = await env.DB.prepare(
    'SELECT 1 FROM members WHERE slug = ?1 UNION ALL SELECT 1 FROM member_slug_history WHERE slug = ?1 LIMIT 1'
  ).bind(slug).first();
  return !row;
}

/** A free slug for a new member, from their name (email local part only if there's no name): x, x-2, x-3… */
export async function newMemberSlug(env, name, email) {
  const base = baseSlug(name, email);
  for (let n = 1; n < 1000; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    if (await slugAvailable(env, candidate)) return candidate;
  }
  throw new Error('no free slug');
}

/**
 * Find a member by uid, current slug or retired slug. `columns` is the SELECT list.
 * Returns the row (with the member's current slug) or null.
 */
export async function findMember(env, ref, columns, extraWhere = '') {
  if (typeof ref !== 'string' || !ref) return null;
  const where = extraWhere ? ` AND (${extraWhere})` : '';
  const field = UID_PATTERN.test(ref) ? 'uid' : 'slug';
  const row = await env.DB.prepare(`SELECT ${columns} FROM members WHERE ${field} = ?${where}`).bind(ref).first();
  if (row || field === 'uid') return row;
  return env.DB.prepare(
    `SELECT ${columns} FROM members WHERE uid = (SELECT uid FROM member_slug_history WHERE slug = ?)${where}`
  ).bind(ref).first();
}
