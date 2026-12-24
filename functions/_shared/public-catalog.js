// Each query reads the resource and its visible relationships in one snapshot.
export async function catalogDetail({ env, params }, sql) {
  let status = 500;
  let title = 'Catalog lookup failed';
  try {
    const row = await env.DB.prepare(sql).bind(params.slug).first();
    if (row) return Response.json(JSON.parse(row.document), { headers: { 'Cache-Control': 'no-store' } });
    status = 404;
    title = 'Resource not found';
  } catch {
    // Return the same public error regardless of the database failure.
  }
  return Response.json({ status, title }, {
    status, headers: { 'Content-Type': 'application/problem+json', 'Cache-Control': 'no-store' },
  });
}

// ?member= takes a slug or a permanent member id.
const memberMatch = `EXISTS (SELECT 1 FROM members m WHERE ? IN (m.slug, m.uid) AND m.is_public = 1
  AND (p.lead_slug = m.slug OR EXISTS (SELECT 1 FROM project_team t
    WHERE t.project_id = p.id AND t.member_slug = m.slug AND t.status = 'approved')))`;

function errorResponse(status, title) {
  return Response.json({ status, title }, { status, headers: {
    'Content-Type': 'application/problem+json', 'Cache-Control': 'no-store',
  } });
}

export async function catalogList({ request, env }, resource, sql) {
  const params = new URL(request.url).searchParams;
  const names = resource === 'projects' ? ['member', 'program', 'edition'] : ['kind', 'status'];
  for (const [key, value] of params) {
    if (!['limit', 'cursor', ...names].includes(key) || !value || params.getAll(key).length > 1) {
      return errorResponse(400, 'Invalid query parameter');
    }
  }
  const limit = params.get('limit') ?? '25';
  if (!/^[1-9]\d{0,2}$/.test(limit) || Number(limit) > 100) return errorResponse(400, 'Invalid limit');
  const signature = JSON.stringify([resource, ...names.map(name => params.get(name))]);
  let after = '';
  if (params.has('cursor')) {
    try {
      const [context, slug] = JSON.parse(decodeURIComponent(atob(params.get('cursor').replaceAll('-', '+').replaceAll('_', '/'))));
      if (context !== signature || typeof slug !== 'string' || !slug) throw new Error();
      after = slug;
    } catch {
      return errorResponse(400, 'Invalid cursor for this query');
    }
  }
  const clauses = ['p.slug > ?'];
  const values = [after];
  if (params.has('member')) {
    clauses.push(memberMatch);
    values.push(params.get('member'));
  }
  if (params.has('program') || params.has('edition')) {
    let relation = `SELECT 1 FROM project_programs pp
      JOIN program_areas pa ON pa.program_slug = pp.program_slug AND pa.is_primary = 1
      JOIN areas a ON a.slug = pa.area_slug AND a.realm = 'research'
      WHERE pp.project_id = p.id AND pp.status = 'approved'`;
    if (params.has('program')) {
      relation += ' AND pp.program_slug = ?';
      values.push(params.get('program'));
    }
    if (params.has('edition')) {
      if (!/^[1-9]\d*$/.test(params.get('edition')) || !Number.isSafeInteger(Number(params.get('edition')))) {
        return errorResponse(400, 'Invalid edition ID');
      }
      relation += ' AND pp.edition_id = ?';
      values.push(Number(params.get('edition')));
    }
    clauses.push('EXISTS (' + relation + ')');
  }
  for (const key of ['kind', 'status']) {
    if (params.has(key)) {
      clauses.push('p.' + key + ' = ?');
      values.push(params.get(key));
    }
  }
  try {
    const query = sql + ' AND ' + clauses.join(' AND ') + ' ORDER BY p.slug LIMIT ?';
    const { results } = await env.DB.prepare(query).bind(...values, Number(limit) + 1).all();
    const items = results.slice(0, Number(limit)).map(row => JSON.parse(row.document));
    const next_cursor = results.length > items.length
      ? btoa(encodeURIComponent(JSON.stringify([signature, items.at(-1).slug]))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '') : null;
    return Response.json({ items, next_cursor }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return errorResponse(500, 'Catalog lookup failed');
  }
}
