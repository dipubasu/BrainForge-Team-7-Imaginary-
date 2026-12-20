/**
 * Generates src/docs/openapi.json from the Postman collection
 * (backend/postman/NagarSetu.postman_collection.json) so docs never drift from the API.
 * Run (after changing the collection): npm run generate:openapi
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const docsDir = path.dirname(fileURLToPath(import.meta.url));
const collectionPath = path.join(docsDir, '../../postman/NagarSetu.postman_collection.json');
const collection = JSON.parse(fs.readFileSync(collectionPath, 'utf8'));

const paths = {};
const seen = new Set();
let opCount = 0;

function sanitize(name) {
  return String(name).replace(/[^a-zA-Z0-9]/g, '') || 'operation';
}

function walk(items, tag) {
  for (const item of items) {
    if (item.item) { walk(item.item, item.name); continue; }
    const r = item.request;
    const method = r.method.toLowerCase();
    const raw = String(r.url.raw || '').replace('{{base_url}}', '');
    const [pathPart, queryPart] = raw.split('?');
    const openApiPath = pathPart.replace(/\{\{(\w+)\}\}/g, '{$1}');
    const key = `${method} ${openApiPath}`;
    if (seen.has(key)) continue; // e.g. three login examples share POST /api/auth/login
    seen.add(key);

    const parameters = [];
    for (const m of openApiPath.matchAll(/\{(\w+)\}/g)) {
      parameters.push({ name: m[1], in: 'path', required: true, schema: { type: 'string' } });
    }
    if (queryPart) {
      for (const [name, value] of new URLSearchParams(queryPart)) {
        parameters.push({ name, in: 'query', required: false, schema: { type: 'string' }, example: value });
      }
    }

    const op = {
      tags: [tag],
      summary: item.name,
      operationId: `${sanitize(item.name)}${opCount}`,
      parameters,
      responses: {
        default: { description: 'See README/Postman examples; errors use { "error": { "message": "..." } }' },
      },
    };
    if (r.auth && r.auth.type === 'bearer') op.security = [{ bearerAuth: [] }];
    if (r.description) op.description = String(r.description);

    const body = r.body;
    if (body?.mode === 'raw' && body.raw) {
      let example;
      try { example = JSON.parse(body.raw); } catch { example = body.raw; }
      op.requestBody = {
        required: true,
        content: { 'application/json': { schema: { type: typeof example === 'object' ? 'object' : 'string' }, example } },
      };
    } else if (body?.mode === 'formdata') {
      const properties = {};
      for (const f of body.formdata || []) {
        properties[f.key] = f.type === 'file'
          ? { type: 'string', format: 'binary', description: 'Image file (converted to small WebP server-side)' }
          : { type: 'string', example: f.value && !String(f.value).startsWith('{{') ? f.value : undefined };
      }
      op.requestBody = { required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties } } } };
    }

    paths[openApiPath] = paths[openApiPath] || {};
    paths[openApiPath][method] = op;
    opCount++;
  }
}
walk(collection.item, 'Default');

const spec = {
  openapi: '3.0.3',
  info: {
    title: 'NagarSetu API',
    version: '1.0.0',
    description: 'BrainForge Team 7 backend. Seeded logins (password Demo@1234): admin@nagarsetu.demo, citizen@nagarsetu.demo, waste@nagarsetu.demo (department). Send Login requests in Postman, or copy a JWT from POST /api/auth/login into the Authorize button (bearerAuth).',
  },
  servers: [{ url: 'http://localhost:4000' }],
  tags: (collection.item || []).filter((f) => f.item).map((f) => ({ name: f.name })),
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths,
};

fs.writeFileSync(path.join(docsDir, 'openapi.json'), `${JSON.stringify(spec, null, 2)}\n`);
console.log(`Wrote openapi.json with ${opCount} operations across ${Object.keys(paths).length} paths`);
