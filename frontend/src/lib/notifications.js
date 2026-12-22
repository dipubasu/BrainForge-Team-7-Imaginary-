import { getDisplayTitle } from './localReports';

const STORAGE_KEY = 'nagarsetu_alerts_state_v1';

const EMPTY_STATE = {
  readIds: [],
  unreadOverrideIds: [],
  dismissedIds: [],
};

export function loadAlertState() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return EMPTY_STATE;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = JSON.parse(raw);
    return {
      readIds: Array.isArray(parsed?.readIds) ? parsed.readIds : [],
      unreadOverrideIds: Array.isArray(parsed?.unreadOverrideIds)
        ? parsed.unreadOverrideIds
        : [],
      dismissedIds: Array.isArray(parsed?.dismissedIds) ? parsed.dismissedIds : [],
    };
  } catch {
    return EMPTY_STATE;
  }
}

export function saveAlertState(state) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

function slug(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export function deriveNotifications(
  issues = [],
  alertState = EMPTY_STATE,
  alertPrefs = null
) {
  const readSet = new Set(alertState?.readIds || []);
  const unreadOverrideSet = new Set(alertState?.unreadOverrideIds || []);
  const dismissedSet = new Set(alertState?.dismissedIds || []);

  const rawAlerts = [];

  for (const issue of issues) {
    if (!issue || issue.id == null) continue;
    const title = getDisplayTitle(issue);
    const statusText = String(issue.status || 'Submitted');
    const lower = statusText.toLowerCase();
    const supports = Number(issue.supports ?? 1);
    const timeLabel = issue.timeLabel || 'Recently';
    const location = issue.location || 'Dhaka';
    const statusId = `status-${issue.id}-${slug(statusText)}`;

    if (lower.includes('reopen')) {
      rawAlerts.push({
        id: statusId,
        issueId: issue.id,
        category: 'action',
        group: 'action',
        kind: 'reopened',
        tone: 'terracotta',
        title: `Report #${issue.id} reopened`,
        body: issue.reopenReason
          ? `Follow-up requested: "${issue.reopenReason}"`
          : `Sent back for inspection on "${title}".`,
        reportTitle: title,
        location,
        timeLabel,
        defaultUnread: true,
        priority: 0,
      });
    } else if (lower.includes('awaiting') || lower.includes('resolved')) {
      rawAlerts.push({
        id: statusId,
        issueId: issue.id,
        category: 'action',
        group: 'action',
        kind: 'confirm',
        tone: 'amber',
        title: 'Awaiting your confirmation',
        body: `"${title}" was marked resolved. Confirm if fixed on-site or reopen.`,
        reportTitle: title,
        location,
        timeLabel,
        defaultUnread: true,
        canConfirm: true,
        priority: 1,
      });
    } else if (lower.includes('progress')) {
      rawAlerts.push({
        id: statusId,
        issueId: issue.id,
        category: 'status',
        group: 'updates',
        kind: 'progress',
        tone: 'sage',
        title: 'Field work in progress',
        body: `Maintenance crew is actively working on "${title}".`,
        reportTitle: title,
        location,
        timeLabel,
        defaultUnread: true,
        priority: 2,
      });
    } else if (lower.includes('assigned')) {
      rawAlerts.push({
        id: statusId,
        issueId: issue.id,
        category: 'status',
        group: 'updates',
        kind: 'assigned',
        tone: 'plum',
        title: 'Assigned to team',
        body: `"${title}" has been routed to the ward maintenance team.`,
        reportTitle: title,
        location,
        timeLabel,
        defaultUnread: false,
        priority: 3,
      });
    } else if (lower.includes('verified')) {
      rawAlerts.push({
        id: statusId,
        issueId: issue.id,
        category: 'status',
        group: 'updates',
        kind: 'verified',
        tone: 'slate',
        title: 'Verified by ward office',
        body: `"${title}" was reviewed and accepted into the active queue.`,
        reportTitle: title,
        location,
        timeLabel,
        defaultUnread: false,
        priority: 4,
      });
    } else if (lower.includes('closed') || lower.includes('confirmed')) {
      rawAlerts.push({
        id: statusId,
        issueId: issue.id,
        category: 'status',
        group: 'updates',
        kind: 'closed',
        tone: 'muted',
        title: 'Confirmed & closed',
        body: `"${title}" passed citizen sign-off and is permanently logged as resolved.`,
        reportTitle: title,
        location,
        timeLabel,
        defaultUnread: false,
        priority: 6,
      });
    } else {
      rawAlerts.push({
        id: statusId,
        issueId: issue.id,
        category: 'status',
        group: 'updates',
        kind: 'submitted',
        tone: 'taupe',
        title: issue.simulated ? 'Local draft logged' : 'Report received',
        body: `"${title}" is queued for ward office review.`,
        reportTitle: title,
        location,
        timeLabel,
        defaultUnread: false,
        priority: 5,
      });
    }

    const isClosed = lower.includes('closed') || lower.includes('confirmed');
    if (!isClosed && supports >= 5) {
      const milestone = Math.floor(supports / 5) * 5;
      rawAlerts.push({
        id: `support-${issue.id}-${milestone}`,
        issueId: issue.id,
        category: 'community',
        group: 'updates',
        kind: 'support',
        tone: 'taupe',
        title: 'Community momentum',
        body: `${supports} residents now support "${title}", raising its priority weight.`,
        reportTitle: title,
        location,
        timeLabel,
        defaultUnread: false,
        priority: 5.5,
      });
    }
  }

  return rawAlerts
    .filter((item) => {
      if (dismissedSet.has(item.id)) return false;
      if (alertPrefs) {
        if (item.category === 'action' && alertPrefs.actionNeeded === false) {
          return false;
        }
        if (item.category === 'status' && alertPrefs.statusUpdates === false) {
          return false;
        }
        if (
          item.category === 'community' &&
          alertPrefs.communityMilestones === false
        ) {
          return false;
        }
      }
      return true;
    })
    .map((item) => {
      const unread = unreadOverrideSet.has(item.id)
        ? true
        : readSet.has(item.id)
        ? false
        : item.defaultUnread;
      return {
        ...item,
        unread,
      };
    })
    .sort((a, b) => {
      if (a.group !== b.group) return a.group === 'action' ? -1 : 1;
      if (a.unread !== b.unread) return a.unread ? -1 : 1;
      return a.priority - b.priority;
    });
}
