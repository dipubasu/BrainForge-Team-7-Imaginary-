import * as MetaRepo from '../repositories/meta.js';
import * as GeoRepo from '../repositories/geoLocations.js';
import * as ExtraRepo from '../repositories/extras.js';
import * as IssueRepo from '../repositories/issues.js';
import * as UserRepo from '../repositories/users.js';
import { searchArea, reverseGeocode, lookupWard } from '../integrations/geo.js';
import { AppError } from '../utils/http.js';

const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function listCategories() { return { categories: await MetaRepo.listCategories() }; }
export async function listDepartments() { return { departments: await MetaRepo.listDepartments() }; }
export async function listWards() { return { wards: await MetaRepo.listWards() }; }

function storeKeywords(v) { return v === undefined ? undefined : Array.isArray(v) ? JSON.stringify(v) : v; }
export function categoryData(v) {
  const deptId = v.responsible_department_id ?? v.department_id;
  let severityDefault = v.severity_default;
  if (severityDefault === undefined && v.severity_base !== undefined) severityDefault = Math.min(5, Math.max(1, Math.round(v.severity_base / 7)));
  const fields = {};
  const name = v.name_en ?? v.name;
  if (name !== undefined) fields.name_en = name;
  if (v.name_bn !== undefined) fields.name_bn = v.name_bn;
  if (v.slug !== undefined) fields.slug = v.slug;
  if (v.icon !== undefined) fields.icon = v.icon;
  if (v.color !== undefined) fields.color = v.color;
  if (severityDefault !== undefined) fields.severity_default = severityDefault;
  if (v.severity_base !== undefined) fields.severity_base = v.severity_base;
  if (v.sla_hours !== undefined) fields.sla_hours = v.sla_hours;
  if (deptId !== undefined) fields.responsible_department_id = deptId || null;
  const kw = storeKeywords(v.keywords);
  if (kw !== undefined) fields.keywords = kw;
  return fields;
}
async function assertCategoryValid(fields, excludeId = null) {
  if (fields.name_en) {
    const dup = await MetaRepo.findCategoryByName(fields.name_en);
    if (dup && dup.id !== excludeId) throw new AppError(409, `Category name '${fields.name_en}' already exists`);
  }
  if (fields.slug) {
    const dup = await MetaRepo.findCategoryBySlug(fields.slug);
    if (dup && dup.id !== excludeId) throw new AppError(409, `Category slug '${fields.slug}' already exists`);
  }
  if (fields.responsible_department_id && !(await MetaRepo.findDepartmentById(fields.responsible_department_id))) {
    throw new AppError(422, 'responsible_department_id does not exist');
  }
}
export async function createCategory(v, adminId) {
  const f = categoryData(v);
  if (!f.name_en) throw new AppError(422, 'name (or name_en) is required');
  if (!f.slug) f.slug = slugify(f.name_en);
  await assertCategoryValid(f);
  const category = await MetaRepo.createCategory({ slug: f.slug, nameEn: f.name_en, nameBn: f.name_bn, icon: f.icon, color: f.color, severityDefault: f.severity_default, severityBase: f.severity_base, keywords: f.keywords, slaHours: f.sla_hours, responsibleDepartmentId: f.responsible_department_id });
  await ExtraRepo.addAudit({ adminId, action: 'category.create', tableName: 'categories', rowId: category.id });
  return { category };
}
export async function updateCategory(id, v, adminId) {
  if (!(await MetaRepo.findCategoryById(id))) throw new AppError(404, 'Category not found');
  const f = categoryData(v);
  await assertCategoryValid(f, id);
  const category = await MetaRepo.updateCategory(id, f);
  await ExtraRepo.addAudit({ adminId, action: 'category.update', tableName: 'categories', rowId: category.id, details: f });
  return { category };
}
export async function deleteCategory(id, adminId) {
  if (!(await MetaRepo.findCategoryById(id))) throw new AppError(404, 'Category not found');
  const n = await IssueRepo.count({ categoryId: id });
  if (n > 0) throw new AppError(409, `Cannot delete category with ${n} issue(s)`);
  await MetaRepo.deleteCategory(id);
  await ExtraRepo.addAudit({ adminId, action: 'category.delete', tableName: 'categories', rowId: id });
  return { deleted: true };
}

async function assertDepartmentValid(f, excludeId = null) {
  if (f.name) { const dup = await MetaRepo.findDepartmentByName(f.name); if (dup && dup.id !== excludeId) throw new AppError(409, `Department name '${f.name}' already exists`); }
  if (f.slug) { const dup = await MetaRepo.findDepartmentBySlug(f.slug); if (dup && dup.id !== excludeId) throw new AppError(409, `Department slug '${f.slug}' already exists`); }
}
export async function createDepartment(v, adminId) {
  if (!v.name) throw new AppError(422, 'name is required');
  const f = { ...v, slug: v.slug || slugify(v.name) };
  await assertDepartmentValid(f);
  const department = await MetaRepo.createDepartment({ slug: f.slug, name: f.name, contactEmail: f.contact_email, contactPhone: f.contact_phone, wardCoverage: f.ward_coverage });
  await ExtraRepo.addAudit({ adminId, action: 'department.create', tableName: 'departments', rowId: department.id });
  return { department };
}
export async function updateDepartment(id, v, adminId) {
  if (!(await MetaRepo.findDepartmentById(id))) throw new AppError(404, 'Department not found');
  await assertDepartmentValid(v, id);
  const department = await MetaRepo.updateDepartment(id, v);
  await ExtraRepo.addAudit({ adminId, action: 'department.update', tableName: 'departments', rowId: department.id, details: v });
  return { department };
}
export async function deleteDepartment(id, adminId) {
  if (!(await MetaRepo.findDepartmentById(id))) throw new AppError(404, 'Department not found');
  const issueCount = await IssueRepo.count({ departmentId: id });
  if (issueCount > 0) throw new AppError(409, `Cannot delete department with ${issueCount} assigned issue(s)`);
  const users = await UserRepo.list({ departmentId: id, limit: 1 });
  if (users.length) throw new AppError(409, 'Cannot delete department with assigned team accounts');
  await MetaRepo.deleteDepartment(id);
  await ExtraRepo.addAudit({ adminId, action: 'department.delete', tableName: 'departments', rowId: id });
  return { deleted: true };
}

function normalizeBoundary(input) {
  let value = input;
  if (typeof value === 'string') { try { value = JSON.parse(value); } catch { throw new AppError(422, 'boundary must be valid GeoJSON or coordinate pairs'); } }
  let pairs = null;
  if (Array.isArray(value)) pairs = value;
  else if (value && Array.isArray(value.coordinates) && Array.isArray(value.coordinates[0])) pairs = value.coordinates[0];
  if (!pairs || pairs.length < 3 || !pairs.every((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))) {
    throw new AppError(422, 'boundary must be coordinate pairs [[lng,lat],...] or a GeoJSON Polygon with at least 3 points');
  }
  const clean = pairs.map((p) => [Number(p[0]), Number(p[1])]);
  return { pairs: clean, boundary: JSON.stringify(value) };
}
export function wardData(v) {
  const fields = {};
  if (v.name !== undefined) fields.name = v.name;
  const boundaryInput = v.boundary_geojson ?? v.boundary ?? v.polygon;
  if (boundaryInput !== undefined) {
    const { pairs, boundary } = normalizeBoundary(boundaryInput);
    fields.polygon = JSON.stringify(pairs);
    fields.boundary_geojson = boundary;
    if (v.centroid_lat === undefined) fields.centroid_lat = pairs.reduce((s, p) => s + p[1], 0) / pairs.length;
    if (v.centroid_lng === undefined) fields.centroid_lng = pairs.reduce((s, p) => s + p[0], 0) / pairs.length;
  }
  if (v.centroid_lat !== undefined) fields.centroid_lat = v.centroid_lat;
  if (v.centroid_lng !== undefined) fields.centroid_lng = v.centroid_lng;
  if (v.cleanliness_score !== undefined) fields.cleanliness_score = v.cleanliness_score;
  return fields;
}
export async function createWard(v, adminId) {
  const f = wardData(v);
  if (!f.name) throw new AppError(422, 'name is required');
  if (f.centroid_lat === undefined || f.centroid_lng === undefined) throw new AppError(422, 'centroid_lat/centroid_lng or a boundary polygon is required');
  if (await MetaRepo.findWardByName(f.name)) throw new AppError(409, `Ward '${f.name}' already exists`);
  const id = await MetaRepo.createWard({ name: f.name, polygon: JSON.parse(f.polygon || '[]'), centroidLat: f.centroid_lat, centroidLng: f.centroid_lng, cleanlinessScore: f.cleanliness_score });
  if (f.boundary_geojson) await MetaRepo.updateWard(id, { boundary_geojson: f.boundary_geojson });
  const ward = await MetaRepo.findWardById(id);
  await ExtraRepo.addAudit({ adminId, action: 'ward.create', tableName: 'wards', rowId: id });
  return { ward };
}
export async function updateWard(id, v, adminId) {
  if (!(await MetaRepo.findWardById(id))) throw new AppError(404, 'Ward not found');
  const f = wardData(v);
  if (f.name) { const dup = await MetaRepo.findWardByName(f.name); if (dup && dup.id !== id) throw new AppError(409, `Ward '${f.name}' already exists`); }
  const ward = await MetaRepo.updateWard(id, f);
  await ExtraRepo.addAudit({ adminId, action: 'ward.update', tableName: 'wards', rowId: ward.id, details: f });
  return { ward };
}
export async function deleteWard(id, adminId) {
  if (!(await MetaRepo.findWardById(id))) throw new AppError(404, 'Ward not found');
  await MetaRepo.deleteWard(id);
  await ExtraRepo.addAudit({ adminId, action: 'ward.delete', tableName: 'wards', rowId: id });
  return { deleted: true };
}

export async function geoSearch(q) { if (!q) throw new AppError(422, 'q is required'); return { results: await searchArea(String(q)) }; }
export async function geoReverse(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new AppError(422, 'lat and lng are required');
  const [geo, ward] = await Promise.all([reverseGeocode(lat, lng), lookupWard(lat, lng)]);
  return { lat, lng, ward, ...geo };
}

export async function divisions() { return { divisions: await GeoRepo.listByLevel('division', null) }; }
export async function districts(divisionSlug) {
  let parentId = undefined;
  if (divisionSlug) {
    const div = await GeoRepo.findBySlug(String(divisionSlug));
    if (!div) throw new AppError(404, 'Division not found');
    parentId = div.id;
  }
  return { districts: await GeoRepo.listByLevel('district', parentId) };
}
export async function upazilas(districtSlug) {
  if (!districtSlug) throw new AppError(422, 'district_slug is required');
  const district = await GeoRepo.findBySlug(String(districtSlug));
  if (!district) throw new AppError(404, 'District not found');
  return { district, upazilas: await GeoRepo.listByLevel('upazila', district.id) };
}
export async function unions(upazilaSlug) {
  if (!upazilaSlug) throw new AppError(422, 'upazila_slug is required');
  const upazila = await GeoRepo.findBySlug(String(upazilaSlug));
  if (!upazila) throw new AppError(404, 'Upazila not found');
  return { upazila, unions: await GeoRepo.listByLevel('union', upazila.id) };
}
export async function postOffices(query) {
  if (query.q) return { post_offices: await GeoRepo.searchPostOffices(String(query.q), Math.min(200, Number(query.limit || 50))) };
  const slug = query.upazila_slug || query.district_slug;
  if (!slug) throw new AppError(422, 'upazila_slug, district_slug or q is required');
  const parent = await GeoRepo.findBySlug(String(slug));
  if (!parent) throw new AppError(404, 'Area not found');
  const all = await GeoRepo.tree();
  const flat = [];
  const stack = [...all];
  while (stack.length) { const n = stack.pop(); flat.push(n); stack.push(...(n.children || [])); }
  const byId = new Map(flat.map((n) => [n.id, n]));
  const under = (node, ancestorId) => { let cur = node; while (cur) { if (cur.id === ancestorId) return true; cur = cur.parent_id ? byId.get(cur.parent_id) : null; } return false; };
  return { area: parent, post_offices: flat.filter((n) => n.level === 'post_office' && under(n, parent.id)) };
}
export async function tree() { return { tree: await GeoRepo.tree() }; }

export async function feedback(userId, { issue_id, rating, message }) {
  if (!message && rating == null) throw new AppError(422, 'message or rating is required');
  const id = await ExtraRepo.addFeedback({ userId, issueId: issue_id, rating, message });
  return { id };
}
