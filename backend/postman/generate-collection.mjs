/**
 * Regenerates NagarSetu.postman_collection.json + NagarSetu.postman_environment.json
 * Run: node postman/generate-collection.mjs
 * Covers every route in src/routes + /api/health.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const outDir = path.dirname(fileURLToPath(import.meta.url));
const B = '{{base_url}}';

const auth = (kind) => {
  if (kind === 'none') return { type: 'noauth' };
  const token = kind === 'admin' ? '{{admin_token}}' : kind === 'department' ? '{{department_token}}' : '{{citizen_token}}';
  return { type: 'bearer', bearer: [{ key: 'token', value: token, type: 'string' }] };
};

const script = (lines) => [{ listen: 'test', script: { type: 'text/javascript', exec: lines } }];
const saveToken = (varName) => script([
  'const j = pm.response.json();',
  `if (j.token) pm.collectionVariables.set('${varName}', j.token);`,
  "if (j.refresh_token) pm.collectionVariables.set('refresh_token', j.refresh_token);",
  "if (j.user && j.user.id) pm.collectionVariables.set('user_id', j.user.id);",
]);

function req(name, method, urlPath, opts = {}) {
  const r = {
    name,
    request: {
      auth: auth(opts.auth ?? 'none'),
      method,
      header: opts.body && !opts.form ? [{ key: 'Content-Type', value: 'application/json', type: 'text' }] : [],
      url: { raw: `${B}${urlPath}`, host: [B], path: urlPath.split('?')[0].split('/').filter(Boolean) },
      ...(opts.desc ? { description: opts.desc } : {}),
    },
  };
  if (opts.body !== undefined) {
    r.request.body = { mode: 'raw', raw: JSON.stringify(opts.body, null, 2), options: { raw: { language: 'json' } } };
  }
  if (opts.form) {
    r.request.body = {
      mode: 'formdata',
      formdata: opts.form.map(([key, value, type]) =>
        type === 'file' ? { key, type: 'file', src: '' } : { key, value: String(value), type: 'text' }),
    };
  }
  if (opts.onSuccess) r.event = opts.onSuccess;
  return r;
}

const folder = (name, items) => ({ name, item: items });

const issueForm = (desc) => [
  ['description', desc], ['category_id', '{{category_id}}'], ['title', 'Overflowing garbage near market'],
  ['lat', '23.9001'], ['lng', '90.4001'], ['ward', 'Mirpur'], ['address', 'Main Road, Mirpur, Dhaka'],
  ['landmark', 'Central Market'], ['severity', '3'], ['sensitive_location', 'false'],
  ['voice_transcript', ''], ['photo', '', 'file'],
];

const collection = {
  info: {
    _postman_id: 'nagarsetu-team7-001',
    name: 'NagarSetu API (BrainForge Team 7)',
    description: 'Postman collection for the NagarSetu backend. Prereq: run `npm run seed`, start server on :4000, import this collection + the environment file, then send the three Login requests (tokens auto-save into collection variables).',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    ['base_url', 'http://localhost:4000'], ['citizen_token', ''], ['admin_token', ''], ['department_token', ''], ['refresh_token', ''],
    ['issue_id', ''], ['category_id', ''], ['department_id', ''], ['user_id', ''], ['ward_id', ''],
    ['comment_id', ''], ['notification_id', ''], ['subscription_id', ''], ['qr_code', 'TEST-QR-1'],
    ['announcement_id', ''], ['maintenance_id', ''], ['qr_id', ''], ['trip_id', ''],
  ].map(([key, value]) => ({ key, value, type: 'string' })),
  item: [
    folder('Health', [
      req('Root', 'GET', '/'),
      req('Health + DB mode', 'GET', '/api/health'),
    ]),
    folder('Auth', [
      req('Register citizen', 'POST', '/api/auth/register', { body: { name: 'Test Citizen', phone_or_email: 'testcitizen@example.com', password: 'Demo@1234' }, onSuccess: saveToken('citizen_token') }),
      req('Login citizen (seeded)', 'POST', '/api/auth/login', { body: { phone_or_email: 'citizen@nagarsetu.demo', password: 'Demo@1234' }, onSuccess: saveToken('citizen_token') }),
      req('Login admin (seeded)', 'POST', '/api/auth/login', { body: { phone_or_email: 'admin@nagarsetu.demo', password: 'Demo@1234' }, onSuccess: saveToken('admin_token') }),
      req('Login department - waste (seeded)', 'POST', '/api/auth/login', { body: { phone_or_email: 'waste@nagarsetu.demo', password: 'Demo@1234' }, onSuccess: saveToken('department_token') }),
      req('My profile', 'GET', '/api/auth/me', { auth: 'citizen' }),
      req('Refresh token (rotate)', 'POST', '/api/auth/refresh', { body: { refresh_token: '{{refresh_token}}' }, onSuccess: script(["const j=pm.response.json(); if(j.token) pm.collectionVariables.set('citizen_token', j.token); if(j.refresh_token) pm.collectionVariables.set('refresh_token', j.refresh_token);"]), desc: 'Returns a new access token + rotated refresh token. Old refresh token is rejected after use.' }),
      req('Logout (revoke refresh token)', 'POST', '/api/auth/logout', { auth: 'citizen', body: { refresh_token: '{{refresh_token}}' } }),
      req('Change password (logged in)', 'POST', '/api/auth/change-password', { auth: 'citizen', body: { current_password: 'Demo@1234', new_password: 'NewDemo@1234' } }),
      req('OTP request (SIMULATED - no SMS/email)', 'POST', '/api/auth/otp/request', { body: { phone_or_email: 'citizen@nagarsetu.demo' }, desc: 'SIMULATED for hackathon: no real SMS/email is sent. Non-production responses include dev_code.' }),
      req('OTP verify (SIMULATED)', 'POST', '/api/auth/otp/verify', { body: { phone_or_email: 'citizen@nagarsetu.demo', code: '123456' }, desc: 'SIMULATED for hackathon.' }),
      req('Forgot password (SIMULATED OTP)', 'POST', '/api/auth/forgot-password', { body: { phone_or_email: 'citizen@nagarsetu.demo' }, desc: 'SIMULATED for hackathon: issues OTP for reset_password purpose; no real SMS/email.' }),
      req('Reset password (SIMULATED OTP)', 'POST', '/api/auth/reset-password', { body: { phone_or_email: 'citizen@nagarsetu.demo', code: '123456', new_password: 'Reset@1234' }, desc: 'SIMULATED for hackathon: verify OTP then set new password and revoke refresh tokens.' }),
    ]),
    folder('Users (Admin)', [
      req('Create user (admin/department)', 'POST', '/api/users', { auth: 'admin', body: { name: 'New Dept User', email: 'newdept@nagarsetu.demo', password: 'Demo@1234', role: 'department', department_id: '{{department_id}}' } }),
      req('List users', 'GET', '/api/users?role=citizen&limit=50', { auth: 'admin' }),
      req('Citizen leaderboard', 'GET', '/api/users/leaderboard?limit=20', { auth: 'citizen' }),
      req('List badges', 'GET', '/api/users/badges', { auth: 'citizen' }),
      req('Get user by id', 'GET', '/api/users/{{user_id}}', { auth: 'admin' }),
      req('Update user (admin)', 'PATCH', '/api/users/{{user_id}}', { auth: 'admin', body: { name: 'Renamed Citizen' } }),
      req('Deactivate user (admin, soft)', 'DELETE', '/api/users/{{user_id}}', { auth: 'admin', desc: 'Deactivates (is_active=false). Never hard-deletes users with reports.' }),
    ]),
    folder('Meta & Geo', [
      req('Categories', 'GET', '/api/categories', { onSuccess: script(["const j=pm.response.json(); const w=(j.categories||[]).find(c=>c.slug==='waste'); if(w) pm.collectionVariables.set('category_id', w.id);"]) }),
      req('Create category (admin)', 'POST', '/api/categories', { auth: 'admin', body: { name: 'New Category', severity_base: 14, sla_hours: 48, icon: 'alert', keywords: ['sample'], responsible_department_id: '{{department_id}}' } }),
      req('Update category (admin)', 'PATCH', '/api/categories/{{category_id}}', { auth: 'admin', body: { sla_hours: 72, keywords: ['updated'] } }),
      req('Delete category (admin)', 'DELETE', '/api/categories/{{category_id}}', { auth: 'admin' }),
      req('Departments', 'GET', '/api/departments', { onSuccess: script(["const j=pm.response.json(); const d=(j.departments||[]).find(x=>x.slug==='waste-management'); if(d) pm.collectionVariables.set('department_id', d.id);"]) }),
      req('Create department (admin)', 'POST', '/api/departments', { auth: 'admin', body: { name: 'New Department', ward_coverage: 'Ward 1, Ward 2' } }),
      req('Update department (admin)', 'PATCH', '/api/departments/{{department_id}}', { auth: 'admin', body: { ward_coverage: 'Ward 9' } }),
      req('Delete department (admin)', 'DELETE', '/api/departments/{{department_id}}', { auth: 'admin' }),
      req('Wards', 'GET', '/api/wards'),
      req('Create ward (admin)', 'POST', '/api/wards', { auth: 'admin', body: { name: 'New Ward', boundary_geojson: { type: 'Polygon', coordinates: [[[90.1,23.1],[90.2,23.1],[90.2,23.2],[90.1,23.2],[90.1,23.1]]] } } }),
      req('Update ward (admin)', 'PATCH', '/api/wards/{{ward_id}}', { auth: 'admin', body: { cleanliness_score: 80 } }),
      req('Delete ward (admin)', 'DELETE', '/api/wards/{{ward_id}}', { auth: 'admin' }),
      req('Area search', 'GET', '/api/geo/search?q=Mirpur'),
      req('Reverse geocode + ward', 'GET', '/api/geo/reverse?lat=23.8223&lng=90.3654'),
      req('Geo divisions (root)', 'GET', '/api/geo/divisions'),
      req('Geo districts of Chattogram', 'GET', '/api/geo/districts?division_slug=chattogram-division'),
      req('Geo upazilas of a district', 'GET', '/api/geo/upazilas?district_slug=cumilla'),
      req('Geo unions of an upazila', 'GET', '/api/geo/unions?upazila_slug=cumilla-debidwar'),
      req('Geo post offices of a district', 'GET', '/api/geo/post-offices?district_slug=chattogram'),
      req('Geo post offices search', 'GET', '/api/geo/post-offices?q=GPO'),
      req('Geo full tree division>district>upazila>union/postoffice', 'GET', '/api/geo/tree'),
      req('Suggest category from text', 'GET', '/api/issues/suggest/category?text=' + encodeURIComponent('রাস্তায় জলাবদ্ধতা, ড্রেন বন্ধ')),
      req('Send feedback', 'POST', '/api/feedback', { auth: 'citizen', body: { issue_id: '{{issue_id}}', rating: 5, message: 'App is fast on slow network' } }),
    ]),
    folder('Issues - Citizen', [
      req('Check duplicate (before submit)', 'POST', '/api/issues/check-duplicate', { auth: 'citizen', body: { category_id: '{{category_id}}', lat: 23.9001, lng: 90.4001, description: 'Overflowing garbage heap near smoke road' } }),
      req('Create issue (photo -> WebP)', 'POST', '/api/issues', { auth: 'citizen', form: issueForm('Overflowing garbage heap near smoke road, dustbin full'), onSuccess: script(["const j=pm.response.json(); if(j.issue && j.issue.id) pm.collectionVariables.set('issue_id', j.issue.id);"]), desc: 'Attach a photo in the file field. Re-send same text/place to see the 409 duplicate flow (then support the existing issue or set force=true).' }),
      req('List issues (filtered)', 'GET', '/api/issues?status=submitted,verified&sort=priority&limit=50', { auth: 'citizen' }),
      req('List issues (guest / public map)', 'GET', '/api/issues?limit=20'),
      req('Issue detail + timeline', 'GET', '/api/issues/{{issue_id}}', { auth: 'citizen' }),
      req('Edit issue (reporter, before verification)', 'PATCH', '/api/issues/{{issue_id}}', { auth: 'citizen', form: [['title', 'Updated: garbage near market'], ['description', 'Overflowing garbage heap near smoke road, updated details']] }),
      req('Delete issue (admin, soft hide)', 'DELETE', '/api/issues/{{issue_id}}', { auth: 'admin', desc: 'Soft delete: sets is_hidden, keeps history/audit. Hidden issues leave public lists/map.' }),
      req('Support issue', 'POST', '/api/issues/{{issue_id}}/support', { auth: 'citizen', body: {} }),
      req('Remove support', 'DELETE', '/api/issues/{{issue_id}}/support', { auth: 'citizen' }),
      req('Follow issue', 'POST', '/api/issues/{{issue_id}}/follow', { auth: 'citizen', body: {} }),
      req('Confirm resolved (reporter)', 'POST', '/api/issues/{{issue_id}}/confirm', { auth: 'citizen', body: {} }),
      req('Reopen with reason (reporter)', 'POST', '/api/issues/{{issue_id}}/reopen', { auth: 'citizen', body: { reason: 'Problem is still there, garbage returned' } }),
    ]),
    folder('Issues - Workflow (Admin/Department)', [
      req('Verify (admin)', 'POST', '/api/issues/{{issue_id}}/verify', { auth: 'admin', body: {} }),
      req('Assign to suggested department (admin)', 'POST', '/api/issues/{{issue_id}}/assign', { auth: 'admin', body: {}, desc: 'Empty body uses the routing suggestion. Or pass {"department_id":"{{department_id}}"}' }),
      req('Start work (department)', 'POST', '/api/issues/{{issue_id}}/start', { auth: 'department', body: {} }),
      req('Resolve with after-photo (department)', 'POST', '/api/issues/{{issue_id}}/resolve', { auth: 'department', form: [['note', 'Cleaned and dustbin replaced'], ['photo', '', 'file']] }),
      req('Generic status change', 'POST', '/api/issues/{{issue_id}}/status', { auth: 'department', body: { to_status: 'in_progress', note: 'Team on site' } }),
      req('Upload after-photo only', 'POST', '/api/issues/{{issue_id}}/after-photo', { auth: 'department', form: [['photo', '', 'file']] }),
      req('Directions to spot (OSRM)', 'GET', '/api/issues/{{issue_id}}/directions?from_lat=23.8223&from_lng=90.3654', { auth: 'department' }),
    ]),
    folder('Comments, Community & Flags', [
      req('List comments', 'GET', '/api/issues/{{issue_id}}/comments'),
      req('Add comment', 'POST', '/api/issues/{{issue_id}}/comments', { auth: 'citizen', body: { body: 'I can see this too near the market entrance.' }, onSuccess: script(["const j=pm.response.json(); if(j.comment && j.comment.id) pm.collectionVariables.set('comment_id', j.comment.id);"]) }),
      req('Edit own comment (owner/admin)', 'PATCH', '/api/issues/comments/{{comment_id}}', { auth: 'citizen', body: { body: 'Edited comment text' } }),
      req('Delete comment (owner/admin)', 'DELETE', '/api/issues/comments/{{comment_id}}', { auth: 'citizen' }),
      req('Hide comment (admin moderation)', 'PATCH', '/api/issues/comments/{{comment_id}}/hide', { auth: 'admin', body: { hidden: true } }),
      req('Community verification: still there', 'POST', '/api/issues/{{issue_id}}/community-verification', { auth: 'citizen', body: { still_there: true } }),
      req('Get community verification', 'GET', '/api/issues/{{issue_id}}/community-verification'),
      req('Flag issue for admin', 'POST', '/api/issues/{{issue_id}}/flag', { auth: 'citizen', body: { reason: 'Photo looks unrelated to the problem' } }),
    ]),
    folder('Notifications', [
      req('My notifications', 'GET', '/api/notifications?limit=20', { auth: 'citizen' }),
      req('Unread count', 'GET', '/api/notifications/unread-count', { auth: 'citizen' }),
      req('Mark one read', 'PATCH', '/api/notifications/{{notification_id}}/read', { auth: 'citizen', body: {} }),
      req('Mark all read', 'POST', '/api/notifications/read-all', { auth: 'citizen', body: {} }),
      req('Subscribe to area alerts', 'POST', '/api/notifications/area-subscriptions', { auth: 'citizen', body: { ward: 'Mirpur', radius_m: 1000 }, onSuccess: script(["const j=pm.response.json(); if(j.subscription && j.subscription.id) pm.collectionVariables.set('subscription_id', j.subscription.id);"]) }),
      req('List area subscriptions', 'GET', '/api/notifications/area-subscriptions', { auth: 'citizen' }),
      req('Delete area subscription', 'DELETE', '/api/notifications/area-subscriptions/{{subscription_id}}', { auth: 'citizen' }),
    ]),
    folder('Admin Dashboard & Analytics', [
      req('Dashboard counts + charts', 'GET', '/api/admin/dashboard', { auth: 'admin' }),
      req('Priority queue', 'GET', '/api/admin/queue?status=submitted,verified&limit=50', { auth: 'admin' }),
      req('Red alert zones', 'GET', '/api/admin/red-zones'),
      req('Hotspots', 'GET', '/api/admin/hotspots'),
      req('Ward/department scoreboard', 'GET', '/api/admin/scoreboard'),
      req('Recurring problems', 'GET', '/api/admin/recurring', { auth: 'admin' }),
    ]),
    folder('Admin Ops', [
      req('Simulate a day (demo burst)', 'POST', '/api/admin/simulate-day', { auth: 'admin', body: { count: 8 } }),
      req('DB status + outbox pending', 'GET', '/api/admin/db-status', { auth: 'admin' }),
      req('Replay outbox now', 'POST', '/api/admin/outbox/replay', { auth: 'admin', body: {} }),
      req('Audit logs', 'GET', '/api/admin/audit-logs?limit=50', { auth: 'admin' }),
      req('Pending issue flags', 'GET', '/api/admin/flags?status=pending', { auth: 'admin' }),
      req('Get settings', 'GET', '/api/admin/settings', { auth: 'admin' }),
      req('Update setting', 'PUT', '/api/admin/settings', { auth: 'admin', body: { key: 'demo_banner', value: 'Report potholes this week' } }),
    ]),
    folder('Announcements, Emergency, Maintenance, QR, Trips', [
      req('Create announcement (admin)', 'POST', '/api/admin/announcements', { auth: 'admin', body: { ward: 'Mirpur', title: 'Road cleaning Sunday', message: 'Waste trucks will run 7am-10am in Mirpur.' }, onSuccess: script(["const j=pm.response.json(); if(j.announcement&&j.announcement.id) pm.collectionVariables.set('announcement_id', j.announcement.id);"]) }),
      req('Update announcement (admin)', 'PATCH', '/api/admin/announcements/{{announcement_id}}', { auth: 'admin', body: { message: 'Updated message' } }),
      req('Delete announcement (admin)', 'DELETE', '/api/admin/announcements/{{announcement_id}}', { auth: 'admin' }),
      req('List announcements', 'GET', '/api/admin/announcements?ward=Mirpur'),
      req('Create emergency alert (admin)', 'POST', '/api/admin/emergency-alerts', { auth: 'admin', body: { ward: 'Motijheel', severity: 'high', title: 'Heavy waterlogging', message: 'Avoid Motijheel main road.' } }),
      req('List emergency alerts', 'GET', '/api/admin/emergency-alerts'),
      req('Create maintenance schedule', 'POST', '/api/admin/maintenance', { auth: 'department', body: { ward: 'Mirpur', title: 'Drain cleaning', description: 'Scheduled drain cleaning', starts_at: '2026-12-21T09:00:00.000Z', ends_at: '2026-12-21T12:00:00.000Z' }, onSuccess: script(["const j=pm.response.json(); if(j.maintenance&&j.maintenance.id) pm.collectionVariables.set('maintenance_id', j.maintenance.id);"]) }),
      req('Update maintenance schedule (dept own/admin)', 'PATCH', '/api/admin/maintenance/{{maintenance_id}}', { auth: 'department', body: { description: 'Updated schedule' } }),
      req('Delete maintenance schedule (admin)', 'DELETE', '/api/admin/maintenance/{{maintenance_id}}', { auth: 'admin' }),
      req('List maintenance schedules', 'GET', '/api/admin/maintenance'),
      req('Create QR location (admin)', 'POST', '/api/admin/qr-locations', { auth: 'admin', body: { name: 'Mirpur Market Gate', latitude: 23.8223, longitude: 90.3654, ward: 'Mirpur', qr_code: 'TEST-QR-1' }, onSuccess: script(["const j=pm.response.json(); if(j.qr_location){ pm.collectionVariables.set('qr_id', j.qr_location.id||''); if(j.qr_location.qr_code) pm.collectionVariables.set('qr_code', j.qr_location.qr_code);} "]) }),
      req('Update QR location (admin)', 'PATCH', '/api/admin/qr-locations/{{qr_id}}', { auth: 'admin', body: { name: 'Mirpur Market Gate Updated' } }),
      req('Delete QR location (admin)', 'DELETE', '/api/admin/qr-locations/{{qr_id}}', { auth: 'admin' }),
      req('List QR locations (admin)', 'GET', '/api/admin/qr-locations', { auth: 'admin' }),
      req('Resolve QR code (scan -> prefill)', 'GET', '/api/admin/qr/{{qr_code}}'),
      req('Create trip - group issues (admin)', 'POST', '/api/admin/trips', { auth: 'admin', body: { department_id: '{{department_id}}', planned_at: '2026-12-21T09:00:00.000Z', issue_ids: ['{{issue_id}}'] }, onSuccess: script(["const j=pm.response.json(); if(j.trip&&j.trip.id) pm.collectionVariables.set('trip_id', j.trip.id);"]) }),
      req('Update trip (admin/dept own)', 'PATCH', '/api/admin/trips/{{trip_id}}', { auth: 'admin', body: { status: 'in_progress' } }),
      req('Delete trip (admin)', 'DELETE', '/api/admin/trips/{{trip_id}}', { auth: 'admin' }),
      req('List trips (admin)', 'GET', '/api/admin/trips', { auth: 'admin' }),
    ]),
    folder('Stats (public aliases)', [
      req('Stats dashboard (admin)', 'GET', '/api/stats/dashboard', { auth: 'admin' }),
      req('Stats scoreboard', 'GET', '/api/stats/scoreboard'),
      req('Stats red zones', 'GET', '/api/stats/red-zones'),
      req('Stats hotspots', 'GET', '/api/stats/hotspots'),
      req('Stats recurring (admin)', 'GET', '/api/stats/recurring', { auth: 'admin' }),
    ]),
  ],
};

const environment = {
  id: 'nagarsetu-local-001',
  name: 'NagarSetu Local',
  values: collection.variable.map((v) => ({ key: v.key, value: v.value, type: 'string', enabled: true })),
  _postman_variable_scope: 'environment',
};

fs.writeFileSync(path.join(outDir, 'NagarSetu.postman_collection.json'), `${JSON.stringify(collection, null, 2)}\n`);
fs.writeFileSync(path.join(outDir, 'NagarSetu.postman_environment.json'), `${JSON.stringify(environment, null, 2)}\n`);

const count = (items) => items.reduce((s, i) => s + (i.item ? count(i.item) : 1), 0);
console.log(`Wrote collection with ${count(collection.item)} requests`);
for (const f of collection.item) console.log(`  ${f.name}: ${f.item.length}`);
