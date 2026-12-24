// The same operation definition drives discovery and the public profile projection.
const nullableText = { type: ['string', 'null'] };
const publicFields = {
  id: { type: 'string', description: 'Permanent member id (pim_…). Store this; slugs can be renamed.' },
  slug: { type: 'string' },
  name: { type: 'string' },
  bio: nullableText,
  website: nullableText,
  github_username: nullableText,
};

export const profileColumns = Object.keys(publicFields).map(k => (k === 'id' ? 'uid AS id' : k)).join(', ');

function response(description, mediaType, schema) {
  return { description, content: { [mediaType]: { schema } } };
}

const problem = {
  type: 'object',
  required: ['title', 'status'],
  properties: { title: { type: 'string' }, status: { type: 'integer' } },
};

const text = { type: 'string' };
const publicPerson = {
  type: 'object', required: ['id', 'slug', 'name'],
  properties: { id: { type: 'string', description: 'Permanent member id (pim_…).' }, slug: text, name: text },
};
const people = { type: 'array', items: publicPerson };

function catalogOperation(operationId, summary, properties) {
  return { get: {
    operationId, summary, security: [],
    parameters: [{ in: 'path', name: 'slug', required: true, schema: text }],
    responses: {
      200: response(summary, 'application/json', {
        type: 'object', required: Object.keys(properties), properties,
      }),
      404: response('Unknown or unavailable', 'application/problem+json', problem),
      500: response('Catalog lookup failed', 'application/problem+json', problem),
    },
  } };
}

function collection(operationId, summary, fields, filters) {
  const parameters = [
    { name: 'limit', schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 } },
    { name: 'cursor', description: 'Use next_cursor with the original filters.', schema: text },
    ...filters.map(name => ({ name, schema: name === 'edition' ? { type: 'integer', minimum: 1 } : text })),
  ];
  return { get: {
    operationId, summary, security: [], parameters: parameters.map(p => ({ ...p, in: 'query' })),
    responses: {
      200: response(summary, 'application/json', {
        type: 'object', required: ['items', 'next_cursor'], properties: {
          items: { type: 'array', items: { type: 'object', required: Object.keys(fields), properties: fields } },
          next_cursor: nullableText,
        },
      }),
      400: response('Invalid parameters or cursor', 'application/problem+json', problem),
      500: response('Catalog lookup failed', 'application/problem+json', problem),
    },
  } };
}

const projectFields = {
      slug: text, title: text, short_abstract: nullableText,
      lead: { anyOf: [publicPerson, { type: 'null' }] }, team: people,
};
const programFields = {
      slug: text, title: text, kind: text, status: text, hosts: people,
};

export const developerContract = {
  openapi: '3.1.2',
  info: { title: 'Protocol Institute Developer API', version: '1.0.0-alpha.1' },
  servers: [{ url: '/api/v1' }],
  paths: {
    '/projects': collection('listPublicProjects', 'List approved research projects', projectFields, ['member', 'program', 'edition']),
    '/programs': collection('listPublicPrograms', 'List research programs', programFields, ['kind', 'status']),
    '/projects/{slug}': catalogOperation('getPublicProject', 'Read an approved research project', projectFields),
    '/programs/{slug}': catalogOperation('getPublicProgram', 'Read a research program', programFields),
    '/members/{slug}': {
      get: {
        operationId: 'getPublicMember',
        summary: 'Read a public member profile',
        security: [],
        parameters: [{ in: 'path', name: 'slug', required: true, schema: { type: 'string' } }],
        responses: {
          200: response('Public profile', 'application/json', {
            type: 'object', required: Object.keys(publicFields), properties: publicFields,
          }),
          404: response('Unknown or hidden profile', 'application/problem+json', problem),
          500: response('Profile lookup failed', 'application/problem+json', problem),
        },
      },
    },
  },
};
