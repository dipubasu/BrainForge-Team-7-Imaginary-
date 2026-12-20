import { query, execute } from '../config/db.js';
import { newId, nowIso } from '../utils/http.js';

export async function listCategories() {
  return query('SELECT * FROM categories ORDER BY name_en ASC');
}
export async function findCategoryById(id) {
  return (await query('SELECT * FROM categories WHERE id = ?', [id]))[0] || null;
}
export async function findCategoryBySlug(slug) {
  return (await query('SELECT * FROM categories WHERE slug = ?', [slug]))[0] || null;
}
export async function createCategory(c) {
  const id = newId();
  await execute(
    'INSERT INTO categories (id, slug, name_en, name_bn, icon, color, severity_default, severity_base, keywords, sla_hours, responsible_department_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, c.slug, c.nameEn, c.nameBn || null, c.icon || null, c.color || '#666666',
     c.severityDefault ?? 3, c.severityBase ?? null, c.keywords ?? null, c.slaHours ?? 72, c.responsibleDepartmentId || null, nowIso()]);
  return findCategoryById(id);
}
export async function findCategoryByName(name) {
  return (await query('SELECT * FROM categories WHERE LOWER(name_en) = LOWER(?) LIMIT 1', [name]))[0] || null;
}
export async function updateCategory(id, fields) {
  const cols = Object.keys(fields);
  if (cols.length) await execute(`UPDATE categories SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...cols.map((c) => fields[c]), id]);
  return findCategoryById(id);
}
export async function deleteCategory(id) { await execute('DELETE FROM categories WHERE id = ?', [id]); }

export async function listDepartments() {
  return query('SELECT * FROM departments ORDER BY name ASC');
}
export async function findDepartmentById(id) {
  return (await query('SELECT * FROM departments WHERE id = ?', [id]))[0] || null;
}
export async function findDepartmentBySlug(slug) {
  return (await query('SELECT * FROM departments WHERE slug = ?', [slug]))[0] || null;
}
export async function createDepartment(d) {
  const id = newId();
  await execute(
    'INSERT INTO departments (id, slug, name, contact_email, contact_phone, ward_coverage, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, d.slug, d.name, d.contactEmail || null, d.contactPhone || null, d.wardCoverage || null, nowIso()]);
  return findDepartmentById(id);
}
export async function findDepartmentByName(name) {
  return (await query('SELECT * FROM departments WHERE LOWER(name) = LOWER(?) LIMIT 1', [name]))[0] || null;
}
export async function updateDepartment(id, fields) {
  const cols = Object.keys(fields);
  if (cols.length) await execute(`UPDATE departments SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...cols.map((c) => fields[c]), id]);
  return findDepartmentById(id);
}
export async function deleteDepartment(id) { await execute('DELETE FROM departments WHERE id = ?', [id]); }

export async function findWardById(id) {
  const w = (await query('SELECT * FROM wards WHERE id = ?', [id]))[0];
  return w ? { ...w, polygon: w.polygon ? JSON.parse(w.polygon) : null } : null;
}
export async function findWardByName(name) {
  const w = (await query('SELECT * FROM wards WHERE LOWER(name) = LOWER(?) LIMIT 1', [name]))[0];
  return w ? { ...w, polygon: w.polygon ? JSON.parse(w.polygon) : null } : null;
}
export async function updateWard(id, fields) {
  const cols = Object.keys(fields);
  if (cols.length) await execute(`UPDATE wards SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...cols.map((c) => fields[c]), id]);
  return findWardById(id);
}
export async function deleteWard(id) { await execute('DELETE FROM wards WHERE id = ?', [id]); }
export async function listWards() {
  return (await query('SELECT * FROM wards ORDER BY name ASC'))
    .map((w) => ({ ...w, polygon: JSON.parse(w.polygon) }));
}
export async function createWard(w) {
  const id = newId();
  await execute('INSERT INTO wards (id, name, polygon, boundary_geojson, cleanliness_score, centroid_lat, centroid_lng) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, w.name, JSON.stringify(w.polygon), JSON.stringify(w.polygon), w.cleanlinessScore ?? null, w.centroidLat, w.centroidLng]);
  return id;
}
