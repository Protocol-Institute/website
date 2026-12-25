// GET /api/v1/groups/{group}/members — member ids in a group (bdfx-host/1). App token, scope groups:read.
// Groups: admin, tier:<tier>, role:<name> (role:bdfx-contributor includes the default rule), hosts:<program>.
// An unknown group name is 404; a known kind with no members is an empty list.
import { checkAppToken, tokenProblem } from '../../../../_shared/oauth.js';
import { groupMembers } from '../../../../_shared/bdfx-host.js';

const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' };

export async function onRequestGet({ request, env, params }) {
  const r = await checkAppToken(request, env, 'groups:read');
  if (r.error) return tokenProblem(r);
  const group = decodeURIComponent(String(params.group || ''));
  const members = await groupMembers(env, group);
  if (!members) {
    return new Response(JSON.stringify({ status: 404, title: 'No such group' }),
      { status: 404, headers: { ...headers, 'Content-Type': 'application/problem+json' } });
  }
  return new Response(JSON.stringify({ group, members }), { headers });
}
