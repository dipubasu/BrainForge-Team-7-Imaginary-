/**
 * End-to-end smoke test. Prereq: `npm run seed` has been run for this DB mode.
 * Usage: npm run smoke            (spawns its own server on :4100)
 *        SMOKE_BASE_URL=http://localhost:4000 node src/scripts/smoke.js
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let child = null;
let base = process.env.SMOKE_BASE_URL || '';

async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) return r.json();
    } catch { /* not up yet */ }
    await new Promise((res) => setTimeout(res, 500));
  }
  throw new Error('server did not become healthy');
}

async function call(method, p, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(`${base}${p}`, { method, headers, body: payload });
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
  return { status: r.status, json };
}

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERT FAILED: ${msg}`);
  console.log(`  ok - ${msg}`);
}

const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');

try {
  if (!base) {
    base = 'http://localhost:4100';
    child = spawn(process.execPath, ['src/server.js'], {
      cwd: backendRoot, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PORT: '4100' },
    });
    child.stdout.on('data', (d) => process.stdout.write(`[server] ${d}`));
    child.stderr.on('data', (d) => process.stdout.write(`[server] ${d}`));
  }
  const health = await waitHealth();
  console.log('health:', JSON.stringify(health));
  assert(health.status === 'ok', 'health ok');

  const login = async (identifier) => {
    const r = await call('POST', '/api/auth/login', { body: { phone_or_email: identifier, password: 'Demo@1234' } });
    assert(r.status === 200, `login ${identifier}`);
    return r.json.token;
  };
  const citizen = await login('citizen@nagarsetu.demo');
  const citizen2 = await login('rahim@nagarsetu.demo');
  const admin = await login('admin@nagarsetu.demo');
  const wasteDept = await login('waste@nagarsetu.demo');

  const cats = await call('GET', '/api/categories');
  assert(cats.status === 200 && cats.json.categories.length >= 5, 'categories listed');
  const waste = cats.json.categories.find((c) => c.slug === 'waste');

  const stamp = Date.now();
  const mkIssue = (desc, tags) => {
    const form = new FormData();
    form.append('description', desc); form.append('category_id', waste.id);
    form.append('lat', '23.9000'); form.append('lng', '90.4000');
    form.append('ward', 'SmokeWard'); form.append('address', 'Smoke Street, Dhaka');
    form.append('severity', '3'); form.append('tags', tags);
    return call('POST', '/api/issues', { token: citizen, form });
  };

  const first = await mkIssue(`Overflowing garbage heap near smoke road ${stamp}`, 'a');
  assert(first.status === 201, `create first issue (${first.status} ${JSON.stringify(first.json).slice(0, 200)})`);
  const issueId = first.json.issue.id;

  const dup = await mkIssue(`Overflowing garbage heap near smoke road ${stamp}`, 'b');
  assert(dup.status === 409 && dup.json.error?.duplicates?.length >= 1, `duplicate blocked with 409 (${dup.status})`);

  const sup = await call('POST', `/api/issues/${issueId}/support`, { token: citizen2 });
  assert(sup.status === 200 && sup.json.support_count >= 1, 'support by second citizen');

  const verify = await call('POST', `/api/issues/${issueId}/verify`, { token: admin });
  assert(verify.status === 200 && verify.json.issue.status === 'verified', 'admin verifies');

  const assign = await call('POST', `/api/issues/${issueId}/assign`, { token: admin, body: {} });
  assert(assign.status === 200 && assign.json.issue.status === 'assigned', 'admin assigns (suggested dept)');

  const start = await call('POST', `/api/issues/${issueId}/start`, { token: wasteDept });
  assert(start.status === 200, `department starts work (${start.status} ${JSON.stringify(start.json).slice(0, 160)})`);

  const form = new FormData();
  form.append('photo', new Blob([PNG_1PX], { type: 'image/png' }), 'after.png');
  const resolve = await call('POST', `/api/issues/${issueId}/resolve`, { token: wasteDept, form });
  assert(resolve.status === 200 && resolve.json.issue.status === 'resolved', `department resolves with after-photo (${resolve.status})`);
  assert(resolve.json.issue.photo_after_url, 'after-photo stored');

  const confirm = await call('POST', `/api/issues/${issueId}/confirm`, { token: citizen });
  assert(confirm.status === 200 && confirm.json.issue.status === 'citizen_confirmed', 'citizen confirms');

  const detail = await call('GET', `/api/issues/${issueId}`, { token: citizen });
  assert(detail.status === 200 && detail.json.issue.timeline.length >= 5, 'timeline has every step');

  const dash = await call('GET', '/api/admin/dashboard', { token: admin });
  assert(dash.status === 200 && dash.json.dashboard.counts.total >= 1, 'dashboard counts');
  const queue = await call('GET', '/api/admin/queue', { token: admin });
  assert(queue.status === 200 && Array.isArray(queue.json.queue), 'priority queue');
  const zones = await call('GET', '/api/admin/red-zones');
  assert(zones.status === 200, 'red zones (public)');

  const notif = await call('GET', '/api/notifications?limit=5', { token: citizen });
  assert(notif.status === 200 && notif.json.notifications.length >= 1, 'reporter got notifications');

  const guest = await call('GET', '/api/issues?limit=3');
  assert(guest.status === 200 && guest.json.issues.length >= 1, 'guest list works');
  assert(guest.json.issues.every((i) => i.reporter_id === undefined), 'guest sees no reporter ids');

  console.log('\nSMOKE PASSED');
} catch (e) {
  console.error('\nSMOKE FAILED:', e.message);
  process.exitCode = 1;
} finally {
  if (child) child.kill();
}
