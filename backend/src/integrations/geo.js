import * as MetaRepo from '../repositories/meta.js';
import { pointInPolygon, distanceMeters } from '../utils/geo.js';

async function fetchWithTimeout(url, ms = 2500) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { signal: ctl.signal, headers: { 'Accept': 'application/json' } }); }
  finally { clearTimeout(timer); }
}

/** Reverse geocode via Nominatim. Wrapped: any failure still lets reporting work. */
export async function reverseGeocode(lat, lng) {
  try {
    const r = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`);
    if (!r.ok) throw new Error(`Nominatim ${r.status}`);
    const j = await r.json();
    return { address: j.display_name || null, road: j.address?.road || null, suburb: j.address?.suburb || j.address?.neighbourhood || null };
  } catch {
    return { address: null, road: null, suburb: null };
  }
}

/** Ward lookup: point-in-polygon over seeded wards, else nearest centroid within ~3 km. */
export async function lookupWard(lat, lng) {
  const wards = await MetaRepo.listWards();
  for (const w of wards) {
    if (pointInPolygon(lat, lng, w.polygon)) return w.name;
  }
  let best = null;
  for (const w of wards) {
    const d = distanceMeters(lat, lng, w.centroid_lat, w.centroid_lng);
    if (!best || d < best.d) best = { name: w.name, d };
  }
  return best && best.d <= 3000 ? best.name : null;
}

/** Area search via Nominatim (frontend location picker). Never throws. */
export async function searchArea(query) {
  try {
    const r = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`);
    if (!r.ok) return [];
    const j = await r.json();
    return j.map((p) => ({ lat: Number(p.lat), lng: Number(p.lon), label: p.display_name }));
  } catch { return []; }
}
