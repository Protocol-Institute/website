import { profileColumns } from '../../../_shared/developer-contract.js';
import { findMember } from '../../../_shared/member-ids.js';

function problem(status, title) {
  return Response.json({ status, title }, {
    status,
    headers: { 'Content-Type': 'application/problem+json', 'Cache-Control': 'no-store' },
  });
}

export async function onRequestGet({ env, params }) {
  try {
    // {slug} may also be the member's id or a retired slug; hidden profiles are 404 either way.
    const member = await findMember(env, params.slug, profileColumns, 'is_public = 1');
    if (!member) return problem(404, 'Member not found');
    return Response.json(member, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return problem(500, 'Profile lookup failed');
  }
}
