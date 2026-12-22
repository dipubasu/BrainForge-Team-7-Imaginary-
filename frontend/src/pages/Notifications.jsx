import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Bell,
  Check,
  CheckCheck,
  Clock,
  Mail,
  MailOpen,
  MapPin,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ThumbsUp,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';

const TONE_STYLE = {
  amber: {
    bg: 'bg-[#FAF0E3]',
    fg: 'text-[#A6611E]',
    dot: 'bg-[#C47A29]',
  },
  terracotta: {
    bg: 'bg-[#F9EAE7]',
    fg: 'text-[#B23B2A]',
    dot: 'bg-[#C94A38]',
  },
  sage: {
    bg: 'bg-[#EAF2E9]',
    fg: 'text-[#356D36]',
    dot: 'bg-[#3F8A3E]',
  },
  plum: {
    bg: 'bg-[#F2EDF6]',
    fg: 'text-[#604078]',
    dot: 'bg-[#7A5699]',
  },
  slate: {
    bg: 'bg-[#EAF0F5]',
    fg: 'text-[#355A75]',
    dot: 'bg-[#4A6C82]',
  },
  taupe: {
    bg: 'bg-[#EFEBE2]',
    fg: 'text-[#665644]',
    dot: 'bg-[#A38D74]',
  },
  muted: {
    bg: 'bg-[#EEF1EC]',
    fg: 'text-[#5A7059]',
    dot: 'bg-[#7E8F7B]',
  },
};

const KIND_ICON = {
  confirm: ShieldAlert,
  reopened: RotateCcw,
  progress: Wrench,
  assigned: UserCheck,
  verified: ShieldCheck,
  closed: Check,
  support: ThumbsUp,
  submitted: Activity,
};

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'action', label: 'Action needed' },
  { id: 'status', label: 'Status' },
  { id: 'community', label: 'Community' },
];

export default function Notifications({
  notifications = [],
  issues = [],
  user = null,
  dismissedCount = 0,
  onSelectIssue,
  onMarkRead,
  onToggleRead,
  onMarkAllRead,
  onDismiss,
  onRestoreDismissed,
  onConfirmResolved,
  onRequireLogin,
  onOpenSettings,
}) {
  const [filter, setFilter] = useState('all');

  const issueMap = useMemo(() => {
    const map = new Map();
    for (const item of issues) {
      map.set(String(item.id), item);
    }
    return map;
  }, [issues]);

  const counts = useMemo(() => {
    return {
      all: notifications.length,
      unread: notifications.filter((n) => n.unread).length,
      action: notifications.filter((n) => n.category === 'action').length,
      status: notifications.filter((n) => n.category === 'status').length,
      community: notifications.filter((n) => n.category === 'community').length,
    };
  }, [notifications]);

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    if (filter === 'unread') return notifications.filter((n) => n.unread);
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter]);

  const actionAlerts = filtered.filter((n) => n.group === 'action');
  const updateAlerts = filtered.filter((n) => n.group !== 'action');

  const handleOpenAlert = (alert) => {
    if (alert.unread) onMarkRead?.(alert.id);
    const linked = issueMap.get(String(alert.issueId));
    if (linked) onSelectIssue?.(linked);
  };

  const handleQuickConfirm = (e, alert) => {
    e.stopPropagation();
    if (user?.isGuest) {
      onRequireLogin?.();
      return;
    }
    onMarkRead?.(alert.id);
    onConfirmResolved?.(alert.issueId);
  };

  const renderGroup = (label, items, baseDelay = 0) => {
    if (items.length === 0) return null;

    return (
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#7D7062]">
            {label}
          </h2>
          <span className="text-[11px] font-semibold text-[#96897B] tabular-nums">
            {items.length}
          </span>
        </div>

        <div className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] shadow-[0_3px_18px_-10px_rgba(63,49,40,0.09)] overflow-hidden divide-y divide-[#EFEBE2]">
          {items.map((alert, idx) => {
            const tone = TONE_STYLE[alert.tone] || TONE_STYLE.taupe;
            const Icon = KIND_ICON[alert.kind] || Bell;
            const linked = issueMap.get(String(alert.issueId));

            return (
              <article
                key={alert.id}
                onClick={() => handleOpenAlert(alert)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenAlert(alert);
                  }
                }}
                className={`ns-alert-in group relative flex items-start gap-3.5 sm:gap-4 px-5 sm:px-6 py-4 sm:py-5 transition-colors cursor-pointer focus:outline-none focus-visible:bg-[#F3EFE6] ${
                  alert.unread
                    ? 'bg-[#FDFCFA] hover:bg-[#F7F3EC]'
                    : 'bg-[#FAF9F6] hover:bg-[#F5F1E9]'
                }`}
                style={{ animationDelay: `${Math.min((baseDelay + idx) * 45, 280)}ms` }}
              >
                {alert.unread && (
                  <span
                    className={`absolute left-0 top-4 bottom-4 w-[3px] rounded-r-full ${tone.dot}`}
                  />
                )}

                <span
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${tone.bg} ${tone.fg}`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
                </span>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3
                        className={`text-[14.5px] leading-snug truncate ${
                          alert.unread
                            ? 'font-extrabold text-[#2E261F]'
                            : 'font-bold text-[#4A3B31]'
                        }`}
                      >
                        {alert.title}
                      </h3>
                      {alert.unread && (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${tone.dot}`}
                          aria-label="Unread"
                        />
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8A7E70] mr-1">
                        <Clock className="w-3 h-3 shrink-0" />
                        {alert.timeLabel}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleRead?.(alert.id);
                        }}
                        title={alert.unread ? 'Mark as read' : 'Mark as unread'}
                        aria-label={alert.unread ? 'Mark as read' : 'Mark as unread'}
                        className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 w-7 h-7 rounded-full hover:bg-[#EAE3D6] text-[#7A6D60] hover:text-[#2E261F] flex items-center justify-center transition-all cursor-pointer"
                      >
                        {alert.unread ? (
                          <MailOpen className="w-3.5 h-3.5" />
                        ) : (
                          <Mail className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDismiss?.(alert.id);
                        }}
                        title="Dismiss alert"
                        aria-label="Dismiss alert"
                        className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 w-7 h-7 rounded-full hover:bg-[#F5E4E0] text-[#7A6D60] hover:text-[#B23B2A] flex items-center justify-center transition-all cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-[13.5px] text-[#5F5246] leading-relaxed max-w-2xl">
                    {alert.body}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-medium text-[#7A6D60]">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F3EFE6] font-bold text-[#4A3B31] tabular-nums">
                        #{alert.issueId}
                      </span>
                      <span className="inline-flex items-center gap-1 truncate max-w-[220px]">
                        <MapPin className="w-3 h-3 text-[#A38D74] shrink-0" />
                        <span className="truncate">{alert.location}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {alert.canConfirm && linked && (
                        <button
                          type="button"
                          onClick={(e) => handleQuickConfirm(e, alert)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#357238] hover:bg-[#2A5D2C] text-[#FAF9F6] text-[11.5px] font-bold transition-colors cursor-pointer"
                        >
                          <Check className="w-3 h-3" strokeWidth={2.8} />
                          Confirm fix
                        </button>
                      )}

                      {linked && (
                        <span className="inline-flex items-center gap-0.5 text-[11.5px] font-bold text-[#5C4B3E] group-hover:text-[#2E261F] transition-colors">
                          Open
                          <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="min-h-screen w-full bg-[#ECEAE2] pb-24 md:pb-14">
      <style>{`
        @keyframes nsAlertIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .ns-alert-in {
          animation: nsAlertIn 0.3s cubic-bezier(0.22, 1, 0.36, 1) backwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .ns-alert-in { animation: none !important; }
        }
      `}</style>

      <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-6 sm:pt-10 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[30px] sm:text-[34px] font-extrabold text-[#2E261F] tracking-tight leading-none">
              Alerts
            </h1>
            <p className="text-[13.5px] font-medium text-[#7A6D60] mt-2 tabular-nums">
              {counts.unread > 0
                ? `${counts.unread} unread`
                : 'All caught up'}
              {counts.action > 0
                ? ` · ${counts.action} awaiting your check`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {dismissedCount > 0 && onRestoreDismissed && (
              <button
                type="button"
                onClick={onRestoreDismissed}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FAF9F6] hover:bg-white border border-[#E0D9CC] text-[12px] font-bold text-[#5C4B3E] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore ({dismissedCount})
              </button>
            )}

            <button
              type="button"
              disabled={counts.unread === 0}
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#4A3B31] hover:bg-[#352A22] disabled:bg-[#DFD9CD] disabled:text-[#8A7E70] text-[#FAF9F6] text-[12px] font-bold transition-colors cursor-pointer disabled:cursor-default"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              {counts.unread === 0 ? 'All read' : 'Mark all read'}
            </button>
          </div>
        </header>

        <nav
          aria-label="Filter alerts"
          className="flex flex-wrap items-center gap-1.5"
        >
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FAF9F6] text-[#2E261F] shadow-[0_2px_8px_-2px_rgba(46,38,31,0.14)] border border-[#E2DACB]'
                    : 'text-[#736659] hover:text-[#2E261F] hover:bg-[#E4DFD4]/60 border border-transparent'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`text-[10.5px] tabular-nums ${
                    active ? 'text-[#7A6D60]' : 'text-[#96897B]'
                  }`}
                >
                  {counts[item.id] ?? 0}
                </span>
              </button>
            );
          })}
        </nav>

        {filtered.length === 0 ? (
          <section className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[28px] py-14 px-6 text-center shadow-[0_3px_18px_-10px_rgba(63,49,40,0.08)] space-y-2.5">
            <div className="w-12 h-12 rounded-2xl bg-[#F3EFE6] text-[#A38D74] flex items-center justify-center mx-auto">
              <Bell className="w-5 h-5" />
            </div>
            <h2 className="font-display text-lg font-bold text-[#2E261F]">
              {filter === 'unread' ? "You're all caught up" : 'No alerts here yet'}
            </h2>
            <p className="text-[13px] text-[#7A6D60] max-w-sm mx-auto">
              {filter === 'all'
                ? 'Updates on your reports, ward checks, and community milestones will appear here automatically.'
                : 'Switch back to All to review earlier activity on your reports.'}
            </p>
            {filter !== 'all' && (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-2 px-4 py-2 rounded-full bg-[#4A3B31] text-[#FAF9F6] text-[12px] font-bold cursor-pointer"
              >
                Show all alerts
              </button>
            )}
          </section>
        ) : (
          <div className="space-y-6">
            {renderGroup('Action needed', actionAlerts, 0)}
            {renderGroup('Recent updates', updateAlerts, actionAlerts.length)}
          </div>
        )}

        <footer className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#8A7E70]">
          <span>Alerts sync live from report status changes and community support.</span>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1 font-bold text-[#5C4B3E] hover:text-[#2E261F] transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Alert preferences
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
