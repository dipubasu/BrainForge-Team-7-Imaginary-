/**
 * Seed the full Chattogram geo hierarchy into geo_locations in BOTH databases:
 * division (root) -> district -> upazila -> union, plus thana -> post_office.
 * Source: src/db/chittagong-geo-source.json (filtered from nuhil/bangladesh-geocode).
 * Rebuilds the geo_locations table (DROP + recreate from schema.sql) so re-runs
 * upgrade older seeds. Run in default (auto) DB mode so primary + mirror stay in sync.
 * Usage: npm run seed:chittagong
 */
import fs from 'node:fs';
import { initDb, closeDb, execute } from '../config/db.js';
import * as GeoRepo from '../repositories/geoLocations.js';

const data = JSON.parse(fs.readFileSync(new URL('../db/chittagong-geo-source.json', import.meta.url), 'utf8'));

function slugify(name) {
  return String(name).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

const usedSlugs = new Set();
function uniqueSlug(base, sourceId) {
  let slug = base;
  if (usedSlugs.has(slug)) slug = `${base}-${sourceId}`;
  usedSlugs.add(slug);
  return slug;
}

await initDb();
await execute('DROP TABLE IF EXISTS geo_locations');
await closeDb();
await initDb();

const div = data.division;
const division = await GeoRepo.createOrGet({
  slug: 'chattogram-division', name: div.name, nameBn: div.bn_name, level: 'division',
  parentId: null, centroidLat: div.lat, centroidLng: div.lon, sortOrder: 0,
});
usedSlugs.add(division.slug);
console.log(`division: ${division.name} (${division.slug})`);

let counts = { districts: 0, upazilas: 0, thanas: 0, unions: 0, post_offices: 0 };

async function insertPostOffices(parentRow, parentSlug, list) {
  for (const [i, po] of list.entries()) {
    const slug = uniqueSlug(`${parentSlug}-${slugify(po.post_office)}-${po.postcode}`, po.source_id);
    await GeoRepo.createOrGet({
      slug, name: po.post_office, level: 'post_office', parentId: parentRow.id,
      centroidLat: po.lat, centroidLng: po.lon, postcode: String(po.postcode), sortOrder: i + 1,
    });
    counts.post_offices++;
  }
}

for (const [di, d] of data.districts.entries()) {
  const districtSlug = uniqueSlug(slugify(d.name), d.source_id);
  const district = await GeoRepo.createOrGet({
    slug: districtSlug, name: d.name, nameBn: d.bn_name, level: 'district',
    parentId: division.id, centroidLat: d.lat, centroidLng: d.lon, sortOrder: di + 1,
  });
  counts.districts++;

  for (const [ui, u] of (d.upazilas || []).entries()) {
    const upazilaSlug = uniqueSlug(`${districtSlug}-${slugify(u.name)}`, u.source_id);
    const upazila = await GeoRepo.createOrGet({
      slug: upazilaSlug, name: u.name, nameBn: u.bn_name, level: 'upazila',
      parentId: district.id, centroidLat: u.lat, centroidLng: u.lon, sortOrder: ui + 1,
    });
    counts.upazilas++;

    for (const [ni, n] of (u.unions || []).entries()) {
      const slug = uniqueSlug(`${upazilaSlug}-${slugify(n.name)}`, n.source_id);
      await GeoRepo.createOrGet({
        slug, name: n.name, nameBn: n.bn_name, level: 'union',
        parentId: upazila.id, centroidLat: n.lat, centroidLng: n.lon, sortOrder: ni + 1,
      });
      counts.unions++;
    }

    await insertPostOffices(upazila, upazilaSlug, u.post_offices || []);
  }

  // District-level post offices (city corporation thanas with no upazila link)
  const byThana = new Map();
  for (const po of d.post_offices || []) {
    const key = po.thana || 'Sadar';
    if (!byThana.has(key)) byThana.set(key, []);
    byThana.get(key).push(po);
  }
  let ti = 0;
  for (const [thana, list] of byThana.entries()) {
    ti++;
    const thanaSlug = uniqueSlug(`${districtSlug}-thana-${slugify(thana)}`, `thana-${districtSlug}-${ti}`);
    const thanaRow = await GeoRepo.createOrGet({
      slug: thanaSlug, name: thana, level: 'thana', parentId: district.id, sortOrder: 1000 + ti,
    });
    counts.thanas++;
    await insertPostOffices(thanaRow, thanaSlug, list);
  }

  console.log(`  district: ${d.name} — ${(d.upazilas || []).length} upazilas`);
}

console.log(JSON.stringify({
  divisions: await GeoRepo.countByLevel('division'),
  districts: await GeoRepo.countByLevel('district'),
  upazilas: await GeoRepo.countByLevel('upazila'),
  thanas: await GeoRepo.countByLevel('thana'),
  unions: await GeoRepo.countByLevel('union'),
  post_offices: await GeoRepo.countByLevel('post_office'),
  inserted: counts,
}));
await closeDb();
