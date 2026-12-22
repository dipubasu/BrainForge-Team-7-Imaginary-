import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Construction,
  Droplets,
  Lightbulb,
  MapPin,
  Plus,
  Search,
  ThumbsUp,
  Trash2,
  Trees,
  X,
} from 'lucide-react';
import {
  getDisplayDescription,
  getDisplayTitle,
  isMyIssue,
} from '../lib/localReports';

const CATEGORY_STYLE = {
  Road: {
    icon: Construction,
    bg: 'bg-[#F5E8E4]',
    fg: 'text-[#B24A38]',
  },
  Waste: {
    icon: Trash2,
    bg: 'bg-[#EAF1E8]',
    fg: 'text-[#3F703B]',
  },
  Streetlight: {
    icon: Lightbulb,
    bg: 'bg-[#F7EFE0]',
    fg: 'text-[#A06B22]',
  },
  'Water / Drain': {
    icon: Droplets,
    bg: 'bg-[#E7EFF3]',
    fg: 'text-[#3A6278]',
  },
  'Public Space': {
    icon: Trees,
    bg: 'bg-[#EEECE4]',
    fg: 'text-[#665644]',
  },
};

function getStatusMeta(status = '') {
  const s = status.toLowerCase();
  if (s.includes('closed') || s.includes('confirmed')) {
    return {
      group: 'closed',
      label: 'Closed',
      pill: 'bg-[#EAF2E9] text-[#2F6832]',
      dot: 'bg-[#3F8A3E]',
    };
  }
  if (s.includes('awaiting') || s.includes('resolved')) {
    return {
      group: 'confirm',
      label: 'Needs check',
      pill: 'bg-[#FAF0E3] text-[#94531E]',
      dot: 'bg-[#C47A29]',
    };
  }
  if (s.includes('reopen')) {
    return {
      group: 'active',
      label: 'Reopened',
      pill: 'bg-[#F9EAE7] text-[#A23626]',
      dot: 'bg-[#C94A38]',
    };
  }
  if (s.includes('progress')) {
    return {
      group: 'active',
      label: 'In progress',
      pill: 'bg-[#EDF3EC] text-[#356936]',
      dot: 'bg-[#4E8C4A]',
    };
  }
  if (s.includes('assigned')) {
    return {
      group: 'active',
      label: 'Assigned',
      pill: 'bg-[#F2EDF6] text-[#604078]',
      dot: 'bg-[#7A5699]',
    };
  }
  if (s.includes('verified')) {
    return {
      group: 'active',
      label: 'Verified',
      pill: 'bg-[#EAF0F5] text-[#355A75]',
      dot: 'bg-[#4A6C82]',
    };
  }
  return {
    group: 'active',
    label: 'Submitted',
    pill: 'bg-[#EFEBE2] text-[#5C4B3E]',
    dot: 'bg-[#A38D74]',
  };
}

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'confirm', label: 'Needs check' },
  { id: 'closed', label: 'Closed' },
];

export default function MyReports({
  issues = [],
  user,
  onSelectIssue,
  onNewReport,
  onDeleteLocal,
}) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const myIssues = useMemo(
    () => issues.filter((issue) => isMyIssue(issue, user)),
    [issues, user]
  );

  const counts = useMemo(() => {
    let active = 0;
    let confirm = 0;
    let closed = 0;
    for (const item of myIssues) {
      const { group } = getStatusMeta(item.status);
      if (group === 'closed') closed += 1;
      else if (group === 'confirm') confirm += 1;
      else active += 1;
    }
    return { all: myIssues.length, active, confirm, closed };
  }, [myIssues]);

  const filteredIssues = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = myIssues.filter((item) => {
      const { group } = getStatusMeta(item.status);
      if (filter !== 'all' && group !== filter) return false;
      if (!q) return true;
      const hay = `${item.id} ${item.title || ''} ${item.description || ''} ${
        item.location || ''
      } ${item.category || ''} ${item.status || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (sortBy === 'supports') {
      return [...list].sort(
        (a, b) => Number(b.supports ?? 0) - Number(a.supports ?? 0)
      );
    }
    if (sortBy === 'status') {
      const rank = { confirm: 0, active: 1, closed: 2 };
      return [...list].sort(
        (a, b) =>
          rank[getStatusMeta(a.status).group] -
          rank[getStatusMeta(b.status).group]
      );
    }
    return list;
  }, [myIssues, filter, query, sortBy]);

  const subtitleParts = [];
  if (myIssues.length === 0) {
    subtitleParts.push('No reports logged yet');
  } else {
    subtitleParts.push(
      `${myIssues.length} ${myIssues.length === 1 ? 'report' : 'reports'} logged`
    );
    if (counts.confirm > 0) {
      subtitleParts.push(`${counts.confirm} awaiting your check`);
    } else if (counts.active > 0) {
      subtitleParts.push(`${counts.active} active`);
    }
  }

  return (
    <div className="min-h-screen w-full bg-[#ECEAE2] pb-24 md:pb-14">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 pt-8 sm:pt-11 space-y-7">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[30px] sm:text-[36px] font-extrabold text-[#2E261F] tracking-tight leading-none">
              My Reports
            </h1>
            <p className="text-sm font-medium text-[#73665A] mt-2">
              {subtitleParts.join(' · ')}
            </p>
          </div>

          {onNewReport && (
            <button
              type="button"
              onClick={onNewReport}
              className="self-start sm:self-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] text-[13px] font-bold shadow-[0_6px_16px_-8px_rgba(46,38,31,0.45)] transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New report
            </button>
          )}
        </header>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
          <nav
            aria-label="Filter reports"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0"
          >
            {TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[13px] whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[#FAF9F6] text-[#2E261F] font-bold shadow-[0_2px_8px_-2px_rgba(63,49,40,0.12)]'
                      : 'text-[#6B5E52] font-medium hover:bg-[#E4DFD4] hover:text-[#2E261F]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? 'text-[#8C7B6A] font-semibold' : 'text-[#968A7C]'
                    }`}
                  >
                    {counts[tab.id]}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 md:w-56">
              <Search className="w-3.5 h-3.5 text-[#8E8173] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title or area..."
                className="w-full rounded-full bg-[#E3DED3]/75 focus:bg-[#FAF9F6] border border-transparent focus:border-[#CEC4B4] pl-9 pr-8 py-2 text-[13px] font-medium text-[#2E261F] placeholder:text-[#8E8173] focus:outline-none transition"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7F72] hover:text-[#2E261F] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort reports"
              className="rounded-full bg-transparent hover:bg-[#E4DFD4] px-3 py-2 text-[12px] font-bold text-[#5C4B3E] focus:outline-none cursor-pointer shrink-0 transition"
            >
              <option value="newest">Newest</option>
              <option value="supports">Most supported</option>
              <option value="status">Needs check</option>
            </select>
          </div>
        </div>

        {filteredIssues.length === 0 ? (
          <div className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[24px] px-6 py-16 text-center shadow-[0_2px_14px_-6px_rgba(63,49,40,0.06)]">
            <div className="w-12 h-12 rounded-2xl bg-[#EFEBE2] text-[#85715C] flex items-center justify-center mx-auto mb-3.5">
              <MapPin className="w-5 h-5" />
            </div>
            <p className="font-display text-lg font-bold text-[#2E261F]">
              {myIssues.length === 0
                ? 'Nothing reported yet'
                : 'No reports match this view'}
            </p>
            <p className="text-[13px] text-[#7A6E61] mt-1 max-w-sm mx-auto">
              {myIssues.length === 0
                ? 'Log a road, waste, streetlight, or drainage issue to follow its progress right here.'
                : 'Try another search keyword or switch back to All.'}
            </p>
            {filter !== 'all' || query ? (
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setQuery('');
                }}
                className="mt-5 px-5 py-2 rounded-full bg-[#EFEBE2] hover:bg-[#E3DDD0] text-[#3F3128] text-xs font-bold transition cursor-pointer"
              >
                Reset filters
              </button>
            ) : (
              onNewReport && (
                <button
                  type="button"
                  onClick={onNewReport}
                  className="mt-5 px-5 py-2.5 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] text-xs font-bold transition cursor-pointer"
                >
                  Report a problem
                </button>
              )
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredIssues.map((issue) => {
              const cat = CATEGORY_STYLE[issue.category] || CATEGORY_STYLE['Public Space'];
              const Icon = cat.icon;
              const title = getDisplayTitle(issue);
              const description = getDisplayDescription(issue, title);
              const meta = getStatusMeta(issue.status);
              const supports = Number(issue.supports ?? 1);

              return (
                <article
                  key={issue.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectIssue?.(issue)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectIssue?.(issue);
                    }
                  }}
                  className="group bg-[#FAF9F6] hover:bg-white border border-[#E6DFD3] hover:border-[#CFC5B6] rounded-[24px] p-5 sm:p-6 shadow-[0_2px_14px_-6px_rgba(63,49,40,0.07)] hover:shadow-[0_12px_28px_-14px_rgba(63,49,40,0.16)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-5 cursor-pointer text-left"
                >
                  <div>
                    {issue.photoUrl && (
                      <div className="mb-4 rounded-[16px] overflow-hidden bg-[#EAE5D9] h-40">
                        <img
                          src={issue.photoUrl}
                          alt={title}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${cat.bg} ${cat.fg}`}
                        >
                          <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
                        </span>
                        <div className="min-w-0 leading-tight">
                          <span className="block text-[12px] font-bold text-[#3F3128] truncate">
                            {issue.category || 'Civic issue'}
                          </span>
                          <span className="block text-[11px] font-medium text-[#8A7E70] mt-0.5 tabular-nums">
                            #{issue.id}
                            {issue.simulated ? ' · Local draft' : ''}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${meta.pill}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                    </div>

                    <h2 className="font-display text-[19px] sm:text-[20px] font-bold text-[#2E261F] leading-snug tracking-tight">
                      {title}
                    </h2>

                    {description && (
                      <p className="text-[13.5px] text-[#6B5E52] leading-relaxed mt-1.5 line-clamp-2">
                        {description}
                      </p>
                    )}

                    {meta.group === 'confirm' && (
                      <div className="mt-4 px-3.5 py-2.5 rounded-2xl bg-[#FAF0E3] text-[12px] font-semibold text-[#8A4D1A] flex items-center justify-between gap-2">
                        <span>Marked resolved — tap to confirm fix</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#EFEBE2]">
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12px] font-medium text-[#7A6D60] min-w-0">
                      {issue.location && (
                        <span className="inline-flex items-center gap-1 min-w-0 max-w-[190px]">
                          <MapPin className="w-3.5 h-3.5 text-[#A38D74] shrink-0" />
                          <span className="truncate">{issue.location}</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                        <ThumbsUp className="w-3.5 h-3.5 text-[#A38D74]" />
                        {supports}
                      </span>
                      {issue.timeLabel && (
                        <span className="text-[#96897B] shrink-0">
                          {issue.timeLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onDeleteLocal && (issue.isLocal || issue.simulated) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteLocal(issue.id);
                          }}
                          title="Delete local report"
                          aria-label={`Delete local report #${issue.id}`}
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[#9A8E80] hover:text-[#C94A38] hover:bg-[#F9EAE7] transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <span className="w-8 h-8 rounded-full bg-[#EFEBE2] group-hover:bg-[#4A3B31] text-[#4A3B31] group-hover:text-[#FAF9F6] flex items-center justify-center transition-colors">
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
