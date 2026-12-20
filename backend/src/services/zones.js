import * as IssueRepo from '../repositories/issues.js';

/**
 * Red alert zones: open issues bucketed into ~500 m grid cells.
 * A cell with >=3 open issues (or very high total priority) is a zone.
 * (Heatmap for the frontend uses the same buckets with lower thresholds.)
 */
export function computeZones(issues, { minCount = 3, cellDeg = 0.005 } = {}) {
  const cells = new Map();
  for (const issue of issues) {
    const key = `${Math.round(issue.lat / cellDeg)}:${Math.round(issue.lng / cellDeg)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(issue);
  }
  const zones = [];
  for (const [key, list] of cells) {
    const prioritySum = list.reduce((s, i) => s + (i.priority_score || 0), 0);
    if (list.length < minCount && prioritySum < 200) continue;
    const lat = list.reduce((s, i) => s + i.lat, 0) / list.length;
    const lng = list.reduce((s, i) => s + i.lng, 0) / list.length;
    zones.push({
      id: `zone-${key}`,
      center: { lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)) },
      radiusM: 300,
      openCount: list.length,
      prioritySum,
      avgPriority: Math.round(prioritySum / list.length),
      wards: [...new Set(list.map((i) => i.ward).filter(Boolean))],
      categories: [...new Set(list.map((i) => i.category_id))],
      issueIds: list.map((i) => i.id),
      level: list.length >= 6 ? 'high' : list.length >= 4 ? 'medium' : 'emerging',
    });
  }
  return zones.sort((a, b) => b.prioritySum - a.prioritySum);
}

export async function getRedZones() {
  return computeZones(await IssueRepo.allOpen());
}

export async function getHotspots() {
  const open = await IssueRepo.allOpen();
  return computeZones(open, { minCount: 2 }).map((z) => ({ ...z, intensity: z.openCount }));
}
