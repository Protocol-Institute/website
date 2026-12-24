// GET /api/members — public member directory endpoint
// Query params: tag=team|partner|community_lead|consultant|<event_tag>, type=human|ai
// Returns members with is_public=1, never includes email field

import { VALID_TAGS, TAG_ALIASES } from '../_shared/tags.js';
import { researchLeadSql, researchLeadTitleSql } from '../_shared/research-leads.js';

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const tagParam = url.searchParams.get('tag');
  const typeParam = url.searchParams.get('type');

  if (tagParam && tagParam !== 'partner' && !VALID_TAGS.includes(tagParam) && !TAG_ALIASES[tagParam]) {
    return Response.json({ error: 'Invalid tag' }, { status: 400 });
  }

  let query = `
    SELECT slug, name, bio, website, type, photo_r2_key,
           tier, community_lead_title,
           is_team, is_consultant, team_title, team_sort, team_core, team_cofounder,
           city, discord_handle, github_username,
           tag_sop23, tag_sop24, tag_sop25, tag_ps25,
           tag_datus_nusas, tag_khlongs_subaks, tag_town_hall,
           tag_sig, tag_protocol_kit, tag_protocolized_writer,
           consulting_expertise, consulting_contact, consulting_portfolio,
           EXISTS (SELECT 1 FROM member_roles r WHERE r.member_slug = members.slug AND r.role = 'partner') AS is_partner,
           ${researchLeadSql('members.slug')} AS is_research_lead,
           ${researchLeadTitleSql('members.slug')} AS research_lead_title
    FROM members
    WHERE is_public = 1
  `;
  const bindings = [];

  if (tagParam === 'team') {
    query += ` AND (tier = 'team' OR team_core = 1)`;
  } else if (tagParam === 'partner') {
    query += ` AND EXISTS (SELECT 1 FROM member_roles r WHERE r.member_slug = members.slug AND r.role = 'partner')`;
  } else if (tagParam === 'community_lead') {
    query += ` AND ${researchLeadSql('members.slug')}`;
  } else if (tagParam === 'consultant') {
    query += ` AND is_consultant = 1`;
  } else if (tagParam) {
    const col = TAG_ALIASES[tagParam] ?? tagParam;
    query += ` AND ${col} = 1`;
  }

  if (typeParam === 'human' || typeParam === 'ai') {
    query += ` AND type = ?`;
    bindings.push(typeParam);
  }

  query += ` ORDER BY name ASC`;

  try {
    const { results } = await env.DB.prepare(query).bind(...bindings).all();
    return Response.json({ members: results });
  } catch (err) {
    console.error('D1 query error:', err);
    return Response.json({ error: 'Database error' }, { status: 500 });
  }
}
