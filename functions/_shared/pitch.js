// Access rule for the Institute overview (/pitch). Read: researcher or above — admins,
// team (is_team or tier 'team'), Research Leads (functions/_shared/research-leads.js) and anyone tagged
// Researcher (tag_sig). Editing is admin-only (api/pages canEdit). Same pi_session cookie
// and member lookup as the rest of the site.
import { getSession } from './session.js';
import { memberForSession } from './programs.js';
import { sessionVaryingJson } from './response.js';

/** { role: 'admin' | 'reader' | null, signedIn }. signedIn tells 401 from 403. */
export async function pitchAccess(request, env) {
  const email = await getSession(request, env);
  if (!email) return { role: null, signedIn: false };
  const member = await memberForSession(env, email);
  const reader = member && (member.is_team || member.tag_sig || member.tier === 'team' || member.is_research_lead);
  const role = member?.is_admin ? 'admin' : reader ? 'reader' : null;
  return { role, signedIn: true };
}

export function denied(access) {
  return sessionVaryingJson(
    { error: access.signedIn ? 'Forbidden' : 'Unauthorized' },
    { status: access.signedIn ? 403 : 401 }
  );
}

// Rebuild the assembled overview (GitHub Actions: .github/workflows/pitch-build.yml). The token is a
// fine-grained PAT with Actions read/write on this repo only: Pages secret GITHUB_DISPATCH_TOKEN.
// The workflow is hash-gated and runs one at a time, so a burst of edits costs one real rebuild.
// Returns 'started' | 'not-configured' | 'failed' — never throws; a save must not fail on it.
export async function requestPitchRebuild(env) {
  if (!env.GITHUB_DISPATCH_TOKEN) return 'not-configured';
  try {
    const res = await fetch('https://api.github.com/repos/Protocol-Institute/website/actions/workflows/pitch-build.yml/dispatches', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'pi-website',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ref: 'main' }),
    });
    return res.status === 204 ? 'started' : 'failed';
  } catch (e) {
    return 'failed';
  }
}
