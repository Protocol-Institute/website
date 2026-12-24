// /admin/members API
// GET               — list pending membership requests
// GET ?view=all     — list all members (for admin editor)
// POST              — approve, reject, or resend_welcome
// PATCH             — update fields on an existing member record; `roles` grants/removes member roles
// Protected by session cookie + is_admin flag

import { EVENT_TAGS as TAG_COLUMNS } from '../../_shared/tags.js';
import { sendWelcomeEmail } from '../../_shared/welcome.js';
import { getSession } from '../../_shared/session.js';
import { normalizeGithubUser } from '../../_shared/github-user.js';
import { ASSIGNABLE_ROLES, contributorDefaultSql } from '../../_shared/member-roles.js';
import { newMemberSlug, slugAvailable } from '../../_shared/member-ids.js';

const EDITABLE_FIELDS = new Set([
  'email', 'name', 'bio', 'website', 'photo_r2_key', 'city', 'discord_handle', 'github_username',
  'tier', 'community_lead_title', 'team_title',
  'is_consultant', 'is_public', 'is_admin', 'is_team', 'welcome_sent',
  ...TAG_COLUMNS,
]);

async function checkAdmin(request, env) {
  const email = await getSession(request, env);
  if (!email) return false;
  const member = await env.DB.prepare('SELECT is_admin FROM members WHERE email = ?').bind(email).first();
  return member?.is_admin === 1;
}

async function sendRejectionEmail(env, email, firstName) {
  await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Protocol Institute <noreply@protocol-institute.org>',
      to: [email],
      subject: 'Your Protocol Institute membership application',
      html: `<p>Hi ${firstName},</p>
<p>Thank you for your interest in Protocol Institute membership. You do not currently meet the eligibility criteria, but you can apply in the future once you've attended a qualifying PI event or participated in a SIG. See the <a href="https://protocol-institute.org/members/join">Join page</a> for details.</p>
<p>— Protocol Institute</p>`,
    }),
  });
}

export async function onRequestGet({ request, env }) {
  if (!await checkAdmin(request, env)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(request.url);

  if (url.searchParams.get('view') === 'all') {
    const { results } = await env.DB.prepare(
      `SELECT email, slug, name, bio, website, photo_r2_key,
              tier, community_lead_title, team_title,
              is_consultant, is_public, is_admin, is_team, welcome_sent,
              city, discord_handle, github_username, type,
              ${TAG_COLUMNS.join(', ')},
              (SELECT group_concat(role) FROM member_roles r WHERE r.member_slug = members.slug) AS roles,
              ${contributorDefaultSql()} AS contributor_default
       FROM members ORDER BY name ASC`
    ).all();
    return Response.json({ members: results || [] });
  }

  const { results } = await env.DB.prepare(
    `SELECT * FROM membership_requests WHERE status = 'pending' ORDER BY created_at ASC`
  ).all();
  return Response.json({ requests: results || [] });
}

export async function onRequestPatch({ request, env }) {
  if (!await checkAdmin(request, env)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body;
  try { body = await request.json(); } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { slug, roles } = body;
  const updates = body.updates || {};
  if (!slug || typeof updates !== 'object' || (roles != null && typeof roles !== 'object')) {
    return Response.json({ error: 'slug and updates required' }, { status: 400 });
  }
  // roles: { <role>: true|false } for the roles in ASSIGNABLE_ROLES; others are refused.
  const roleStmts = [];
  for (const [role, on] of Object.entries(roles || {})) {
    if (!ASSIGNABLE_ROLES.has(role)) return Response.json({ error: `Unknown role: ${role}` }, { status: 400 });
    roleStmts.push(on
      ? env.DB.prepare('INSERT OR IGNORE INTO member_roles (member_slug, role) VALUES (?, ?)').bind(slug, role)
      : env.DB.prepare('DELETE FROM member_roles WHERE member_slug = ? AND role = ?').bind(slug, role));
  }
  if (roleStmts.length && !await env.DB.prepare('SELECT 1 FROM members WHERE slug = ?').bind(slug).first()) {
    return Response.json({ error: 'Member not found' }, { status: 404 });
  }

  if ('github_username' in updates) {
    const gh = normalizeGithubUser(updates.github_username);
    if (gh.error) return Response.json({ error: gh.error }, { status: 400 });
    updates.github_username = gh.value;
  }
  // Admin and is_admin are one concept (migration 069): team_core, which drives the
  // directory's Admin view and the prospectus team appendix, follows is_admin.
  delete updates.team_core;
  if ('is_admin' in updates) updates.team_core = updates.is_admin ? 1 : 0;
  const safe = Object.entries(updates).filter(([k]) => EDITABLE_FIELDS.has(k) || k === 'team_core');
  if (!safe.length && !roleStmts.length) return Response.json({ error: 'No valid fields to update' }, { status: 400 });

  const stmts = [...roleStmts];
  if (safe.length) {
    const setClauses = safe.map(([k]) => `${k} = ?`).join(', ');
    stmts.unshift(env.DB.prepare(
      `UPDATE members SET ${setClauses}, updated_at = ? WHERE slug = ?`
    ).bind(...safe.map(([, v]) => v), new Date().toISOString(), slug));
  }
  await env.DB.batch(stmts);

  return Response.json({ ok: true });
}

export async function onRequestPost({ request, env }) {
  if (!await checkAdmin(request, env)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body;
  try { body = await request.json(); } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { email, action, admin_notes, slug, consultant_approved } = body;

  if (!email || !['approve', 'reject', 'resend_welcome'].includes(action)) {
    return Response.json({ error: 'email and action required' }, { status: 400 });
  }

  if (action === 'resend_welcome') {
    const member = await env.DB.prepare('SELECT name FROM members WHERE email = ?').bind(email).first();
    if (!member) return Response.json({ error: 'Member not found' }, { status: 404 });
    await sendWelcomeEmail(env, email, member.name.split(' ')[0]);
    return Response.json({ ok: true, action: 'welcome_sent' });
  }

  const req = await env.DB.prepare(
    'SELECT * FROM membership_requests WHERE email = ? AND status = ?'
  ).bind(email, 'pending').first();

  if (!req) return Response.json({ error: 'Request not found or already processed' }, { status: 404 });

  const firstName = req.name.split(' ')[0];

  if (action === 'reject') {
    await env.DB.prepare(
      `UPDATE membership_requests SET status = 'rejected', reviewed_at = ?, admin_notes = ? WHERE email = ?`
    ).bind(new Date().toISOString(), admin_notes || null, email).run();
    await sendRejectionEmail(env, email, firstName);
    return Response.json({ ok: true, action: 'rejected' });
  }

  // Approve
  // An admin may name the slug; otherwise it comes from the name (slugs are public, emails aren't).
  if (slug && !await slugAvailable(env, slug)) {
    return Response.json({ error: `The slug "${slug}" is taken or retired` }, { status: 409 });
  }
  const memberSlug = slug || await newMemberSlug(env, req.name, email);
  const events = JSON.parse(req.qualifying_events || '[]');
  const tagValues = TAG_COLUMNS.map(col => events.includes(col) ? 1 : 0);
  const today = new Date().toISOString().slice(0, 10);
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  await env.DB.prepare(`
    INSERT OR IGNORE INTO members
      (email, slug, name, bio, website, photo_r2_key,
       is_consultant, is_team,
       consulting_expertise, consulting_contact, consulting_portfolio,
       city, discord_handle, github_username, owner_email,
       member_since, membership_expires,
       ${TAG_COLUMNS.join(', ')})
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ${TAG_COLUMNS.map(() => '?').join(', ')})
  `).bind(
    email, memberSlug, req.name, req.bio || null, req.website || null,
    req.photo_url || null,
    (req.request_consultant && consultant_approved !== false) ? 1 : 0,
    req.request_team ? 1 : 0,
    req.consulting_expertise || null, req.consulting_contact || null, req.consulting_portfolio || null,
    req.city || null, req.discord_handle || null, req.github_username || null, email,
    today, expires,
    ...tagValues
  ).run();

  await env.DB.prepare(
    `UPDATE membership_requests SET status = 'approved', reviewed_at = ?, admin_notes = ? WHERE email = ?`
  ).bind(new Date().toISOString(), admin_notes || null, email).run();

  await sendWelcomeEmail(env, email, firstName);
  return Response.json({ ok: true, action: 'approved', slug: memberSlug });
}
