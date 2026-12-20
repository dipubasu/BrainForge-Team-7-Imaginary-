import bcrypt from 'bcryptjs';
import { initDb, closeDb, query } from '../config/db.js';
import * as MetaRepo from '../repositories/meta.js';
import * as UserRepo from '../repositories/users.js';
import * as IssueRepo from '../repositories/issues.js';
import * as EngRepo from '../repositories/engagement.js';
import * as ExtraRepo from '../repositories/extras.js';
import * as Priority from '../services/priority.js';

const DEMO_PASSWORD = 'Demo@1234';
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

async function rectWard(name, lat, lng, pad = 0.045) {
  const polygon = [
    [lng - pad, lat - pad], [lng + pad, lat - pad], [lng + pad, lat + pad], [lng - pad, lat + pad],
  ];
  await MetaRepo.createWard({ name, polygon, centroidLat: lat, centroidLng: lng });
}

async function main() {
  await initDb();
  const existingAdmin = await UserRepo.findByIdentifier('admin@nagarsetu.demo');
  if (existingAdmin) {
    const users = await query('SELECT COUNT(*) AS n FROM users');
    const issues = await query('SELECT COUNT(*) AS n FROM issues');
    console.log(`Already seeded (users=${users[0].n}, issues=${issues[0].n}). Skipping.`);
    await closeDb();
    return;
  }

  const departments = {};
  for (const d of [
    { slug: 'waste-management', name: 'Waste Management', email: 'waste@nagarsetu.demo', wardCoverage: 'All wards' },
    { slug: 'roads-transport', name: 'Roads & Transport', email: 'roads@nagarsetu.demo', wardCoverage: 'All wards' },
    { slug: 'drainage-waterlogging', name: 'Drainage & Waterlogging', email: 'water@nagarsetu.demo', wardCoverage: 'All wards' },
    { slug: 'streetlight-electricity', name: 'Streetlight & Electricity', email: 'lights@nagarsetu.demo', wardCoverage: 'All wards' },
    { slug: 'public-space-parks', name: 'Public Space & Parks', email: 'parks@nagarsetu.demo', wardCoverage: 'All wards' },
  ]) {
    departments[d.slug] = await MetaRepo.createDepartment(d);
  }

  const categories = {};
  for (const c of [
    { slug: 'waste', nameEn: 'Waste & Garbage', nameBn: 'ময়লা ও আবর্জনা', icon: 'trash', color: '#8d6e00', severityDefault: 3, slaHours: 48, dept: 'waste-management' },
    { slug: 'road', nameEn: 'Road & Footpath', nameBn: 'রাস্তা ও ফুটপাত', icon: 'road', color: '#455a64', severityDefault: 4, slaHours: 72, dept: 'roads-transport' },
    { slug: 'waterlogging', nameEn: 'Waterlogging & Drainage', nameBn: 'জলাবদ্ধতা ও ড্রেন', icon: 'water', color: '#0277bd', severityDefault: 5, slaHours: 24, dept: 'drainage-waterlogging' },
    { slug: 'streetlight', nameEn: 'Streetlight', nameBn: 'রাস্তার বাতি', icon: 'lightbulb', color: '#f9a825', severityDefault: 3, slaHours: 48, dept: 'streetlight-electricity' },
    { slug: 'public_space', nameEn: 'Public Space', nameBn: 'পাবলিক স্পেস', icon: 'park', color: '#2e7d32', severityDefault: 2, slaHours: 120, dept: 'public-space-parks' },
  ]) {
    categories[c.slug] = await MetaRepo.createCategory({
      slug: c.slug, nameEn: c.nameEn, nameBn: c.nameBn, icon: c.icon, color: c.color,
      severityDefault: c.severityDefault, slaHours: c.slaHours,
      responsibleDepartmentId: departments[c.dept].id,
    });
  }

  for (const [name, lat, lng] of [
    ['Mirpur', 23.8223, 90.3654], ['Uttara', 23.8759, 90.3795], ['Gulshan', 23.7936, 90.4068],
    ['Motijheel', 23.7330, 90.4172], ['Dhanmondi', 23.7461, 90.3742], ['Mohammadpur', 23.7644, 90.3599],
    ['Jatrabari', 23.7120, 90.4210], ['Badda', 23.7730, 90.4225],
  ]) await rectWard(name, lat, lng);

  for (const b of [
    { name: 'First Report', description: 'Filed your first report', pointsRequired: 0 },
    { name: 'First Verified', description: 'A report of yours was verified by an authority', pointsRequired: 5 },
    { name: 'Ward Watcher', description: 'A report of yours was confirmed resolved by a citizen', pointsRequired: 10 },
    { name: 'Helper', description: 'Supported a neighbour\u2019s issue', pointsRequired: 1 },
  ]) await ExtraRepo.createBadge(b);

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const admin = await UserRepo.create({ name: 'Demo Admin', email: 'admin@nagarsetu.demo', passwordHash: hash, role: 'admin' });
  const citizen = await UserRepo.create({ name: 'Demo Citizen', email: 'citizen@nagarsetu.demo', passwordHash: hash, role: 'citizen' });
  const citizen2 = await UserRepo.create({ name: 'Rahim Citizen', email: 'rahim@nagarsetu.demo', passwordHash: hash, role: 'citizen' });
  const deptUsers = {};
  for (const [slug, email] of Object.entries({
    'waste-management': 'waste@nagarsetu.demo', 'roads-transport': 'roads@nagarsetu.demo',
    'drainage-waterlogging': 'water@nagarsetu.demo', 'streetlight-electricity': 'lights@nagarsetu.demo',
    'public-space-parks': 'parks@nagarsetu.demo',
  })) {
    deptUsers[slug] = await UserRepo.create({
      name: `${departments[slug].name} Team`, email, passwordHash: hash,
      role: 'department', departmentId: departments[slug].id,
    });
  }

  const deptForCategory = { waste: 'waste-management', road: 'roads-transport', waterlogging: 'drainage-waterlogging', streetlight: 'streetlight-electricity', public_space: 'public-space-parks' };
  const seeds = [
    { cat: 'waste', lat: 23.8223, lng: 90.3654, ward: 'Mirpur', desc: 'Overflowing garbage near market entrance, smell everywhere', days: 1, status: 'submitted', sev: 3 },
    { cat: 'waste', lat: 23.8225, lng: 90.3656, ward: 'Mirpur', desc: 'Garbage piled near market again, dustbin overflowing', days: 0.5, status: 'submitted', sev: 2 },
    { cat: 'road', lat: 23.7936, lng: 90.4068, ward: 'Gulshan', desc: 'Big pothole in the middle of the road causing jam', days: 3, status: 'assigned', sev: 4 },
    { cat: 'waterlogging', lat: 23.7330, lng: 90.4172, ward: 'Motijheel', desc: 'Road submerged due to waterlogging after rain near drain', days: 6, status: 'in_progress', sev: 5 },
    { cat: 'streetlight', lat: 23.7461, lng: 90.3742, ward: 'Dhanmondi', desc: 'Streetlight not working for a week, area completely dark near school', days: 8, status: 'verified', sev: 3, sensitive: true },
    { cat: 'road', lat: 23.8759, lng: 90.3795, ward: 'Uttara', desc: 'Broken footpath tiles near bus stand, pedestrians on road', days: 2, status: 'verified', sev: 3 },
    { cat: 'public_space', lat: 23.7644, lng: 90.3599, ward: 'Mohammadpur', desc: 'Park bench broken and playground equipment damaged', days: 4, status: 'assigned', sev: 2 },
    { cat: 'waterlogging', lat: 23.7120, lng: 90.4210, ward: 'Jatrabari', desc: 'Severe waterlogging knee-deep water on main road', days: 0.2, status: 'submitted', sev: 5 },
    { cat: 'streetlight', lat: 23.7730, lng: 90.4225, ward: 'Badda', desc: 'Street lamp flickering near hospital gate', days: 12, status: 'in_progress', sev: 3, sensitive: true },
    { cat: 'waste', lat: 23.7463, lng: 90.3744, ward: 'Dhanmondi', desc: 'Dustbin missing, trash thrown on footpath near lake', days: 15, status: 'resolved', sev: 2 },
    { cat: 'road', lat: 23.8221, lng: 90.3652, ward: 'Mirpur', desc: 'Road dug up and left open with no barricade', days: 17, status: 'citizen_confirmed', sev: 4 },
    { cat: 'waterlogging', lat: 23.7332, lng: 90.4174, ward: 'Motijheel', desc: 'Blocked drain overflowing onto footpath', days: 1, status: 'submitted', sev: 4 },
  ];

  const timelineFor = (status) => {
    const chain = ['submitted', 'verified', 'assigned', 'in_progress', 'resolved', 'citizen_confirmed'];
    if (status === 'reopened') return ['submitted'];
    return chain.slice(0, chain.indexOf(status) + 1);
  };

  let idx = 0;
  for (const s of seeds) {
    idx++;
    const category = categories[s.cat];
    const deptId = ['assigned', 'in_progress', 'resolved', 'citizen_confirmed'].includes(s.status) ? departments[deptForCategory[s.cat]].id : null;
    const created = daysAgo(s.days);
    const recurrence = s.cat === 'waste' && s.ward === 'Mirpur' ? 3 : 0;
    const issue = await IssueRepo.create({
      reporterId: idx % 2 ? citizen.id : citizen2.id, categoryId: category.id,
      departmentId: deptId, title: null, description: s.desc, lat: s.lat, lng: s.lng,
      ward: s.ward, address: `${s.ward}, Dhaka (simulated)`, status: s.status,
      severity: s.sev, sensitiveLocation: Boolean(s.sensitive),
      priorityScore: 0, priorityBreakdown: {}, recurrenceCount: recurrence,
      suggestedDepartmentId: departments[deptForCategory[s.cat]].id,
      suggestionReason: `Category default: ${s.cat} -> ${deptForCategory[s.cat]}`,
      isSimulated: true, createdAt: created,
      resolvedAt: s.status === 'resolved' || s.status === 'citizen_confirmed' ? daysAgo(Math.max(0, s.days - 2)) : null,
      slaDueAt: new Date(new Date(created).getTime() + category.sla_hours * 3600000).toISOString(),
    });
    const chain = timelineFor(s.status);
    for (let i = 0; i < chain.length; i++) {
      await EngRepo.addHistory({
        issueId: issue.id, fromStatus: chain[i - 1] || null, toStatus: chain[i],
        actorId: chain[i] === 'submitted' ? issue.reporter_id : admin.id,
        departmentId: i >= 2 ? deptId : null,
        createdAt: new Date(new Date(created).getTime() + i * 3600000).toISOString(),
      });
      if (chain[i] === 'submitted') await EngRepo.follow(issue.id, issue.reporter_id);
    }
    // A couple of supporters on the interesting ones.
    if (idx <= 4) {
      await EngRepo.addSupport(issue.id, citizen2.id).catch(() => {});
      if (idx <= 2) await EngRepo.addSupport(issue.id, citizen.id).catch(() => {});
      const count = await EngRepo.supportCount(issue.id);
      await IssueRepo.update(issue.id, { support_count: count });
    }
    await Priority.recalculate(await IssueRepo.findById(issue.id));
  }

  await UserRepo.addPoints(citizen.id, 15);
  await UserRepo.awardBadge(citizen.id, 'First Report');
  await UserRepo.awardBadge(citizen.id, 'First Verified');
  await UserRepo.awardBadge(citizen.id, 'Ward Watcher');

  console.log('Seeded demo data. Logins (password: Demo@1234):');
  console.log('  admin@nagarsetu.demo | citizen@nagarsetu.demo | rahim@nagarsetu.demo');
  console.log('  waste@ / roads@ / water@ / lights@ / parks@ nagarsetu.demo (department teams)');
  await closeDb();
}

main().catch(async (e) => { console.error(e); await closeDb().catch(() => {}); process.exit(1); });
