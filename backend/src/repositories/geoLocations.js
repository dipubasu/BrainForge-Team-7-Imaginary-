import { query, execute } from '../config/db.js';
import { newId, nowIso } from '../utils/http.js';

export async function findBySlug(slug) {
  return (await query('SELECT * FROM geo_locations WHERE slug = ?', [slug]))[0] || null;
}
export async function findById(id) {
  return (await query('SELECT * FROM geo_locations WHERE id = ?', [id]))[0] || null;
}

/** Idempotent insert used by seed scripts: returns existing row if slug present. */
export async function createOrGet({ slug, name, nameBn = null, level, parentId = null, centroidLat = null, centroidLng = null, boundaryGeojson = null, postcode = null, sortOrder = 0 }) {
  const existing = await findBySlug(slug);
  if (existing) return existing;
  const id = newId();
  const createdAt = nowIso();
  await execute(
    'INSERT INTO geo_locations (id, slug, name, name_bn, level, parent_id, centroid_lat, centroid_lng, boundary_geojson, postcode, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, slug, name, nameBn, level, parentId, centroidLat, centroidLng, boundaryGeojson, postcode, sortOrder, createdAt]);
  return { id, slug, name, name_bn: nameBn, level, parent_id: parentId, centroid_lat: centroidLat, centroid_lng: centroidLng, boundary_geojson: boundaryGeojson, postcode, sort_order: sortOrder, created_at: createdAt };
}

export async function searchPostOffices(q, limit = 50) {
  const like = `%${String(q).trim()}%`;
  return query(
    "SELECT * FROM geo_locations WHERE level = 'post_office' AND (name LIKE ? OR postcode LIKE ?) ORDER BY name LIMIT ?",
    [like, like, limit]);
}

export async function listByLevel(level, parentId = undefined) {
  if (parentId === undefined) return query('SELECT * FROM geo_locations WHERE level = ? ORDER BY sort_order, name', [level]);
  if (parentId === null) return query('SELECT * FROM geo_locations WHERE level = ? AND parent_id IS NULL ORDER BY sort_order, name', [level]);
  return query('SELECT * FROM geo_locations WHERE level = ? AND parent_id = ? ORDER BY sort_order, name', [level, parentId]);
}

export async function countByLevel(level) {
  const rows = await query('SELECT COUNT(*) AS n FROM geo_locations WHERE level = ?', [level]);
  return Number(rows[0]?.n || 0);
}

/** Nested root -> district -> upazila tree for the map/admin UI. */
export async function tree() {
  const rows = await query('SELECT * FROM geo_locations ORDER BY level, sort_order, name');
  const byId = new Map();
  for (const r of rows) byId.set(r.id, { ...r, children: [] });
  const roots = [];
  for (const r of rows) {
    const node = byId.get(r.id);
    const parent = r.parent_id ? byId.get(r.parent_id) : null;
    if (parent) parent.children.push(node); else roots.push(node);
  }
  return roots;
}
