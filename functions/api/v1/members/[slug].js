import { profileColumns } from '../../../_shared/developer-contract.js';

function problem(status, title) {
  return Response.json({ status, title }, {
    status,
    headers: { 'Content-Type': 'application/problem+json', 'Cache-Control': 'no-store' },
  });
}

export async function onRequestGet({ env, params }) {
  try {
    const member = await env.DB.prepare(
      `SELECT ${profileColumns} FROM members WHERE slug = ? AND is_public = 1`
    ).bind(params.slug).first();
    if (!member) return problem(404, 'Member not found');
    return Response.json(member, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return problem(500, 'Profile lookup failed');
  }
}
