import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePriority, slaStatus } from '../src/services/priority.js';
import { distanceMeters, textSimilarity, pointInPolygon, bboxAround } from '../src/utils/geo.js';
import { suggestCategory } from '../src/services/categorySuggestion.js';
import { computeZones } from '../src/services/zones.js';

test('priority: five parts cap at 35+25+20+10+10 = 100', () => {
  const { score, breakdown } = computePriority({
    severity: 5, supportCount: 99, createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
    sensitiveLocation: true, recurrenceCount: 99,
  });
  assert.deepEqual(breakdown, { severity: 35, support: 25, age: 20, sensitive: 10, repeat: 10 });
  assert.equal(score, 100);
});

test('priority: fresh low issue scores only severity part', () => {
  const { score, breakdown } = computePriority({ severity: 1, createdAt: new Date().toISOString() });
  assert.equal(breakdown.severity, 7);
  assert.equal(score, 7);
});

test('haversine: ~111 m per 0.001 degree latitude', () => {
  const d = distanceMeters(23.8223, 90.3654, 23.8233, 90.3654);
  assert.ok(d > 100 && d < 122, `got ${d}`);
  assert.equal(distanceMeters(23.8, 90.3, 23.8, 90.3), 0);
});

test('text similarity: identical high, unrelated low', () => {
  assert.ok(textSimilarity('garbage overflowing near market', 'garbage overflowing near market entrance') > 0.5);
  assert.ok(textSimilarity('garbage overflowing near market', 'streetlight broken near school') < 0.25);
});

test('point in polygon square', () => {
  const square = [[90, 23], [91, 23], [91, 24], [90, 24]];
  assert.equal(pointInPolygon(23.5, 90.5, square), true);
  assert.equal(pointInPolygon(25, 90.5, square), false);
});

test('bbox contains the centre point', () => {
  const b = bboxAround(23.8223, 90.3654, 150);
  assert.ok(23.8223 >= b.minLat && 23.8223 <= b.maxLat && 90.3654 >= b.minLng && 90.3654 <= b.maxLng);
});

test('category suggestion English + Bangla', () => {
  assert.equal(suggestCategory('Road submerged, waterlogging everywhere').slug, 'waterlogging');
  assert.equal(suggestCategory('রাস্তায় জলাবদ্ধতা, ড্রেন বন্ধ').slug, 'waterlogging');
  assert.equal(suggestCategory('streetlight broken and dark').slug, 'streetlight');
  assert.equal(suggestCategory('something entirely unrelated')?.slug, undefined);
});

test('slaStatus overdue only while open', () => {
  const past = new Date(Date.now() - 1000).toISOString();
  assert.equal(slaStatus({ sla_due_at: past, status: 'submitted' }).overdue, true);
  assert.equal(slaStatus({ sla_due_at: past, status: 'resolved' }).overdue, false);
});

test('red zones: dense cell detected, sparse ignored', () => {
  const mk = (lat, lng) => ({ lat, lng, ward: 'Mirpur', category_id: 'c1', priority_score: 50, id: 'x' });
  const zones = computeZones([mk(23.8223, 90.3654), mk(23.8224, 90.3655), mk(23.8222, 90.3653), mk(23.99, 90.9)]);
  assert.equal(zones.length, 1);
  assert.equal(zones[0].openCount, 3);
});
