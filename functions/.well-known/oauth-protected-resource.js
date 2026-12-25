// RFC 9728 protected-resource metadata for the developer API: which authorization server issues
// tokens for /api/v1 and which scopes it understands. See docs/authentication.md, "Sign-in for apps".
export function onRequestGet() {
  return new Response(JSON.stringify({
    resource: 'https://protocol-institute.org/api/v1',
    authorization_servers: ['https://auth.protocol-institute.org'],
    scopes_supported: ['pi:self:read', 'people:read', 'groups:read', 'projects:read'],
    bearer_methods_supported: ['header'],
    resource_documentation: 'https://protocol-institute.org/api/v1/openapi.json',
  }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*' } });
}
