import { distanceMeters } from '../utils/geo.js';

async function fetchWithTimeout(url, ms = 3000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { signal: ctl.signal }); } finally { clearTimeout(timer); }
}

/** OSRM driving route; falls back to straight-line info so work never blocks. */
export async function getDirections(fromLat, fromLng, toLat, toLng) {
  try {
    const r = await fetchWithTimeout(
      `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=false&steps=true`);
    if (!r.ok) throw new Error(`OSRM ${r.status}`);
    const j = await r.json();
    const route = j.routes?.[0];
    if (!route) throw new Error('no route');
    return {
      provider: 'osrm',
      distanceM: Math.round(route.distance),
      durationS: Math.round(route.duration),
      straightLineM: Math.round(distanceMeters(fromLat, fromLng, toLat, toLng)),
      steps: (route.legs?.[0]?.steps || []).map((s) => ({
        instruction: s.maneuver?.type || 'waypoint', distanceM: Math.round(s.distance || 0),
      })),
    };
  } catch {
    return {
      provider: 'straight-line-fallback',
      distanceM: Math.round(distanceMeters(fromLat, fromLng, toLat, toLng)),
      durationS: null,
      straightLineM: Math.round(distanceMeters(fromLat, fromLng, toLat, toLng)),
      steps: [],
    };
  }
}
