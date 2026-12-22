import { useState } from 'react';
import {
  Search,
  MessageSquare,
  Bell,
  GripVertical,
  Check,
  ThumbsUp,
  AlertCircle,
  Trash2,
  Construction,
  Lightbulb,
  Droplets,
  Trees,
} from 'lucide-react';
import { CATEGORIES, ACTIVITY_DAYS } from '../lib/sampleData';

const CATEGORY_ICONS = {
  Road: Construction,
  Waste: Trash2,
  Streetlight: Lightbulb,
  'Water / Drain': Droplets,
  'Public Space': Trees,
};

function ProgressRing({ percent, color, icon: Icon }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percent / 100);

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 88 88">
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="#E5E1D8"
          strokeWidth="4.5"
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <Icon className="w-4 h-4 mb-0.5" style={{ color }} strokeWidth={2.2} />
        <span className="text-base font-display font-extrabold text-[#332922]">
          {percent}%
        </span>
      </div>
    </div>
  );
}

export default function CitizenHome({
  issues = [],
  onReportClick,
  onCategoryReport,
  onIssueClick,
  onNavigate,
}) {
  const [query, setQuery] = useState('');
  const [selectedDay, setSelectedDay] = useState(21);

  const filteredIssues = issues.filter((item) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  const todayList = filteredIssues.filter((i) => i.group !== 'earlier');
  const earlierList = filteredIssues.filter((i) => i.group === 'earlier');

  const resolvedCount = issues.filter((i) =>
    i.status.startsWith('Resolved') || i.status.startsWith('Citizen confirmed')
  ).length;
  const totalCount = issues.length || 1;
  const resolvedPercent = Math.round((resolvedCount / totalCount) * 100);
  const openPercent = 100 - resolvedPercent;

  // December 2026 starts on Tuesday (2 leading blanks in Sun-Sat grid)
  const calendarCells = [null, null, ...Array.from({ length: 31 }, (_, i) => i + 1)];

  return (
    <div className="px-5 sm:px-7 py-6 pb-24 md:pb-7">
      {/* Top Bar */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-lg font-extrabold text-[#332922] tracking-tight">
            NagarSetu&apos;s Citizen Hub
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-56">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search issues or area..."
              className="w-full bg-[#EAE7DF] border border-[#C8C0B2] rounded-full pl-4 pr-9 py-1.5 text-xs font-semibold text-[#332922] placeholder:text-[#8A7F72] focus:outline-none focus:border-[#85715C]"
            />
            <Search className="w-3.5 h-3.5 text-[#7A6F64] absolute right-3 top-1/2 -translate-y-1/2" />
          </div>

          <button
            type="button"
            onClick={() => onNavigate('my-reports')}
            title="My reports"
            className="p-1.5 rounded-full text-[#4A3B31] hover:bg-[#DFDBD0] transition cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" strokeWidth={2.2} />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            title="Notifications"
            className="relative p-1.5 rounded-full text-[#4A3B31] hover:bg-[#DFDBD0] transition cursor-pointer"
          >
            <Bell className="w-4 h-4" strokeWidth={2.2} />
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#C94A38]" />
          </button>
        </div>
      </header>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT TALL COLUMN: Today's Timeline / Nearby Issues */}
        <section className="lg:col-span-4 flex flex-col">
          <p className="text-[11px] font-semibold text-[#8A7F72]">
            December 21, 2026
          </p>
          <h2 className="font-display text-2xl font-extrabold text-[#2E261F] tracking-tight mb-4">
            Today&apos;s Timeline
          </h2>

          <div className="bg-[#FAF9F6] rounded-[24px] p-4 shadow-[0_8px_24px_-12px_rgba(63,49,40,0.12)] border border-[#E6E1D6]">
            <div className="space-y-2">
              {todayList.length === 0 ? (
                <p className="text-xs text-[#8A7F72] text-center py-6">
                  No matching issues found.
                </p>
              ) : (
                todayList.map((issue) => {
                  const isDone =
                    issue.status.startsWith('Resolved') ||
                    issue.status.startsWith('Citizen confirmed');
                  return (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => onIssueClick(issue)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2.5 rounded-lg text-left transition cursor-pointer ${
                        issue.highlight
                          ? 'bg-white border border-[#5C4B3E] shadow-[0_2px_6px_rgba(63,49,40,0.06)]'
                          : 'bg-[#FAF9F6] hover:bg-[#F2EFE8] border border-[#E6E1D6]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <GripVertical className="w-3 h-3 text-[#B5ABA0] shrink-0" />
                        <span className="text-[11px] font-bold text-[#3F3128] truncate">
                          {issue.title}
                        </span>
                        {isDone && (
                          <Check className="w-3 h-3 text-[#3F8A3E] shrink-0" strokeWidth={3} />
                        )}
                      </div>
                      <span className="text-[10px] font-bold text-[#7A6F64] shrink-0">
                        {issue.timeLabel}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {earlierList.length > 0 && (
              <>
                <p className="text-[10px] font-bold text-[#8A7F72] text-center my-3">
                  Earlier, Dec 18–20
                </p>
                <div className="space-y-2 opacity-80">
                  {earlierList.slice(0, 2).map((issue) => (
                    <button
                      key={issue.id}
                      type="button"
                      onClick={() => onIssueClick(issue)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left bg-[#FAF9F6] hover:bg-[#F2EFE8] border border-[#ECE7DC] transition cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <GripVertical className="w-3 h-3 text-[#C2B8AD] shrink-0" />
                        <span className="text-[11px] font-semibold text-[#5C4B3E] truncate">
                          {issue.title}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold text-[#8A7F72] shrink-0">
                        {issue.timeLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Stacked Action Buttons */}
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('my-reports')}
                className="w-full py-2.5 rounded-xl bg-[#FAF9F6] border border-[#B5AA9A] text-[#3F3128] text-xs font-bold hover:bg-[#EFECE4] transition cursor-pointer"
              >
                My Reports
              </button>
              <button
                type="button"
                onClick={onReportClick}
                className="w-full py-2.5 rounded-xl bg-[#4A3B31] text-[#FAF9F6] text-xs font-bold hover:bg-[#362A22] shadow-sm transition cursor-pointer"
              >
                + Report a Problem
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT 8-COLUMN BENTO AREA */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          {/* Top Row: City Brief + Mini Calendar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            {/* Brief for Today Card */}
            <div className="sm:col-span-7 relative bg-[#FAF9F6] rounded-[24px] p-5 border border-[#E6E1D6] shadow-[0_8px_24px_-12px_rgba(63,49,40,0.12)] overflow-hidden flex flex-col justify-between min-h-[205px]">
              {/* Signature terracotta ribbon bookmark */}
              <svg
                viewBox="0 0 24 44"
                className="w-5 h-10 absolute top-0 left-[54%] pointer-events-none"
                aria-hidden="true"
              >
                <path d="M0 0h24v44l-12-9-12 9V0z" fill="#DE7563" opacity="0.88" />
              </svg>

              <div className="relative z-10 max-w-[60%]">
                <h3 className="font-display text-lg font-extrabold text-[#2E261F]">
                  Brief for Today
                </h3>
                <p className="text-[11px] leading-relaxed text-[#6B5F53] mt-2 font-medium">
                  {issues.length - resolvedCount} open issues need attention around
                  your ward. Support existing nearby reports instead of creating
                  duplicates—every confirmation boosts priority score.
                </p>
              </div>

              <div className="relative z-10 mt-4">
                <button
                  type="button"
                  onClick={() => onNavigate('map')}
                  className="px-5 py-2 rounded-lg bg-[#85715C] hover:bg-[#6E5C4A] text-[#FAF9F6] text-[11px] font-bold transition cursor-pointer"
                >
                  View Map
                </button>
              </div>

              {/* Decorative flat warm SVG illustration */}
              <svg
                viewBox="0 0 180 180"
                className="w-40 h-40 absolute -right-2 -bottom-2 pointer-events-none opacity-95"
                aria-hidden="true"
              >
                <rect x="65" y="18" width="22" height="162" rx="4" fill="#DFD7C8" />
                <rect x="96" y="42" width="18" height="138" rx="4" fill="#E8E1D3" />
                <rect x="122" y="28" width="26" height="152" rx="4" fill="#D5CCB9" />
                <circle cx="96" cy="56" r="14" fill="#D98A6C" opacity="0.85" />
                <path
                  d="M96 42c-6 0-10 4-10 10 0 7 10 18 10 18s10-11 10-18c0-6-4-10-10-10z"
                  fill="#C94A38"
                />
                <circle cx="96" cy="52" r="3.5" fill="#FAF9F6" />
                <path
                  d="M36 168c4-34 22-56 54-56 26 0 46 18 52 56H36z"
                  fill="#4A3B31"
                />
                <circle cx="72" cy="96" r="13" fill="#B68B6B" />
                <path d="M59 95c2-11 22-14 26-2-6-3-16-2-26 2z" fill="#2E231C" />
                <rect x="14" y="138" width="44" height="28" rx="8" fill="#8A7662" />
                <rect x="20" y="146" width="22" height="4" rx="2" fill="#FAF9F6" opacity="0.7" />
                <rect x="20" y="154" width="14" height="4" rx="2" fill="#FAF9F6" opacity="0.5" />
              </svg>
            </div>

            {/* December 2026 Mini Activity Calendar */}
            <div className="sm:col-span-5 bg-[#FAF9F6] rounded-[24px] p-5 border border-[#E6E1D6] shadow-[0_8px_24px_-12px_rgba(63,49,40,0.12)] flex flex-col justify-between">
              <h3 className="font-display text-base font-extrabold text-[#2E261F] text-center mb-3">
                December, 2026
              </h3>

              <div className="grid grid-cols-7 gap-1.5">
                {calendarCells.map((day, idx) => {
                  if (!day) return <div key={`empty-${idx}`} className="aspect-square" />;
                  const isToday = day === selectedDay;
                  const isActive = ACTIVITY_DAYS.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      title={`Dec ${day}, 2026`}
                      className={`aspect-square rounded-[5px] flex items-center justify-center transition cursor-pointer ${
                        isToday
                          ? 'border-2 border-[#3F3128] bg-[#FAF9F6]'
                          : isActive
                          ? 'bg-[#D5CEBE] hover:bg-[#C2B8A4]'
                          : 'bg-[#EBE7DD] hover:bg-[#DDD7C9]'
                      }`}
                    >
                      {isToday && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3F3128]" />
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="text-[10px] font-bold text-[#8A7F72] text-center mt-3">
                {selectedDay === 21
                  ? `Today · ${todayList.length} active reports`
                  : `Dec ${selectedDay} · ${ACTIVITY_DAYS.includes(selectedDay) ? 'Reports logged' : 'Quiet day'}`}
              </p>
            </div>
          </div>

          {/* Middle Row: Quick Categories Schedule Style */}
          <div>
            <div className="flex items-baseline gap-2.5 mb-2.5">
              <h3 className="font-display text-base font-extrabold text-[#2E261F]">
                Report Categories
              </h3>
              <span className="text-[11px] font-semibold text-[#8A7F72]">
                Quick tap to file an issue
              </span>
            </div>

            <div className="bg-[#FAF9F6] rounded-[24px] p-3.5 border border-[#E6E1D6] shadow-[0_8px_24px_-12px_rgba(63,49,40,0.12)]">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                {CATEGORIES.map((cat) => {
                  const Icon = CATEGORY_ICONS[cat.id] || AlertCircle;
                  const count = issues.filter((i) => i.category === cat.id).length;
                  const isBusy = count >= 2;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onCategoryReport?.(cat.id)}
                      className="flex flex-col items-center justify-between bg-[#F4F2EC] hover:bg-[#EAE5DA] border border-[#E0DACD] rounded-2xl p-2.5 pt-2 transition cursor-pointer group"
                    >
                      <span
                        className={`self-start px-2 py-0.5 rounded-md text-[9px] font-bold ${
                          isBusy
                            ? 'bg-[#3F3128] text-[#FAF9F6]'
                            : 'bg-[#85715C] text-[#FAF9F6]'
                        }`}
                      >
                        {count} issues
                      </span>
                      <div className="my-2.5 p-2 rounded-xl bg-[#FAF9F6] text-[#5C4B3E] group-hover:scale-105 transition">
                        <Icon className="w-5 h-5" strokeWidth={1.9} />
                      </div>
                      <span className="text-[11px] font-extrabold text-[#2E261F] leading-tight">
                        {cat.label}
                      </span>
                      <span className="text-[9px] font-semibold text-[#7A6F64] mt-0.5">
                        {cat.sub}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Bottom Row: Community Feedback & Progress Rings */}
          <div>
            <h3 className="font-display text-base font-extrabold text-[#2E261F] mb-2.5">
              Citizen Feedback
            </h3>

            <div className="bg-[#FAF9F6] rounded-[24px] p-5 border border-[#E6E1D6] shadow-[0_8px_24px_-12px_rgba(63,49,40,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="max-w-sm">
                <p className="text-[11px] leading-relaxed text-[#6B5F53] font-medium">
                  Citizens confirm every resolved report on-site before it is
                  closed. If a problem remains unfixed, one tap reopens it and
                  notifies the assigned department immediately.{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('my-reports')}
                    className="font-extrabold text-[#3F3128] hover:underline cursor-pointer"
                  >
                    Read All
                  </button>
                </p>
              </div>

              <div className="flex items-center justify-center sm:justify-end gap-5">
                <ProgressRing
                  percent={resolvedPercent}
                  color="#3F8A3E"
                  icon={ThumbsUp}
                />
                <ProgressRing
                  percent={openPercent}
                  color="#C94A38"
                  icon={AlertCircle}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
