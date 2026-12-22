const STORAGE_KEY = 'nagarsetu_local_reports_v1';

function stripEphemeralMedia(issue) {
  if (!issue || typeof issue !== 'object') return issue;
  const copy = { ...issue };
  if (typeof copy.photoUrl === 'string' && copy.photoUrl.startsWith('blob:')) {
    copy.photoUrl = '';
  }
  return copy;
}

export function loadLocalReports() {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalReports(list) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const clean = (Array.isArray(list) ? list : [])
      .slice(0, 50)
      .map(stripEphemeralMedia);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function upsertLocalReport(report, { isLocal = true } = {}) {
  if (!report || report.id == null) return [];
  const existing = loadLocalReports();
  const normalized = {
    ...stripEphemeralMedia(report),
    isMine: true,
    isLocal: isLocal ? true : Boolean(report.isLocal),
  };
  const next = [
    normalized,
    ...existing.filter((item) => String(item.id) !== String(normalized.id)),
  ];
  saveLocalReports(next);
  return next;
}

export function removeLocalReport(id) {
  const next = loadLocalReports().filter((item) => String(item.id) !== String(id));
  saveLocalReports(next);
  return next;
}

export function mergeIssues(baseIssues = [], localReports = []) {
  const seen = new Set();
  const merged = [];

  for (const item of [...localReports, ...baseIssues]) {
    if (!item || item.id == null) continue;
    const key = String(item.id);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

export function isMyIssue(issue, user) {
  if (!issue) return false;
  if (issue.isMine || issue.isLocal || issue.simulated) return true;
  if (!user || user.isGuest) return false;

  const userTokens = [user.id, user.username, user.email]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());
  const issueTokens = [
    issue.reporterId,
    issue.userId,
    issue.createdBy,
    issue.authorUsername,
    issue.reporterEmail,
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());

  return issueTokens.some((t) => userTokens.includes(t));
}

export function getDisplayTitle(issue) {
  const rawTitle = (issue?.title || '').trim();
  const rawDesc = (issue?.description || '').trim();
  const category = issue?.category || 'Civic';
  const area = (issue?.location || '').split(',')[0].trim();

  if (rawTitle && rawTitle !== rawDesc) return rawTitle;
  if (rawTitle && rawTitle.length <= 48) return rawTitle;
  return area ? `${category} issue — ${area}` : `${category} issue`;
}

export function getDisplayDescription(issue, displayTitle) {
  const desc = (issue?.description || '').trim();
  const title = (displayTitle || '').trim();
  if (!desc || desc.toLowerCase() === title.toLowerCase()) return '';
  return desc;
}
