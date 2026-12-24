export const projectsQuery = `SELECT json_object(
      'slug', p.slug, 'title', p.title, 'short_abstract', p.short_abstract,
      'lead', json((SELECT json_object('id', m.uid, 'slug', m.slug, 'name', m.name) FROM members m
                    WHERE m.slug = p.lead_slug AND m.is_public = 1)),
      'team', json((SELECT json_group_array(json_object('id', uid, 'slug', slug, 'name', name))
                    FROM (SELECT m.uid, m.slug, m.name FROM project_team pt
                          JOIN members m ON m.slug = pt.member_slug AND m.is_public = 1
                          WHERE pt.project_id = p.id AND pt.status = 'approved' ORDER BY m.slug)))
    ) AS document FROM projects p
    WHERE p.status = 'approved' AND p.realm = 'research'`;

export const programsQuery = `SELECT json_object(
      'slug', p.slug, 'title', p.title, 'kind', p.kind, 'status', p.status,
      'hosts', json((SELECT json_group_array(json_object('id', uid, 'slug', slug, 'name', name))
                     FROM (SELECT m.uid, m.slug, m.name FROM program_hosts h
                           JOIN members m ON m.slug = h.member_slug AND m.is_public = 1
                           WHERE h.program_slug = p.slug ORDER BY m.slug)))
    ) AS document FROM programs p WHERE EXISTS (
      SELECT 1 FROM program_areas pa JOIN areas a ON a.slug = pa.area_slug
      WHERE pa.program_slug = p.slug AND pa.is_primary = 1 AND a.realm = 'research'
    )`;
