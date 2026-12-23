import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MapPin,
  RefreshCw,
  Search,
  ClipboardList,
  Activity,
} from 'lucide-react';
import AuthoritySidebar from '../components/AuthoritySidebar';
import { apiFetch } from '../lib/api';

const STATUS_OPTIONS = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'verified', label: 'Verified' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'citizen_confirmed', label: 'Confirmed' },
];

function statusLabel(status = '') {
  return STATUS_OPTIONS.find((item) => item.value === status)?.label
    || status.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusPill(status = '') {
  if (status === 'resolved' || status === 'citizen_confirmed') {
    return 'bg-[#EAF2E9] text-[#2F6832]';
  }
  if (status === 'in_progress') return 'bg-[#E7EFF3] text-[#3A6278]';
  if (status === 'reopened') return 'bg-[#F9EAE7] text-[#A23626]';
  if (status === 'verified') return 'bg-[#F7EFE0] text-[#94601B]';
  return 'bg-[#F1EEE7] text-[#665644]';
}

function formatDate(value) {
  if (!value) return 'Not available';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function StateMessage({ kind = 'error', message, onRetry }) {
  const isError = kind === 'error';
  return (
    <div className="min-h-[220px] flex flex-col items-center justify-center text-center bg-[#FAF9F6] border border-[#E6E1D6] rounded-[24px] p-8">
      {isError
        ? <AlertCircle className="w-8 h-8 text-[#C94A38] mb-3" />
        : <ClipboardList className="w-8 h-8 text-[#A38D74] mb-3" />}
      <p className="text-sm font-extrabold text-[#3F3128]">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#3F3128] text-white text-xs font-bold cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" />
          Try again
        </button>
      )}
    </div>
  );
}

export default function AuthorityDashboard({ user, onLogout }) {
  const [activeSection, setActiveSection] = useState('overview');
  const [dashboard, setDashboard] = useState(null);
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [wardFilter, setWardFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [dashboardResponse, queueResponse] = await Promise.all([
        apiFetch('/admin/dashboard'),
        apiFetch('/admin/queue?limit=500'),
      ]);
      setDashboard(dashboardResponse.dashboard || null);
      setQueue(queueResponse.queue || []);
    } catch (err) {
      setError(err.message || 'Unable to load authority data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const wards = useMemo(
    () => [...new Set(queue.map((item) => item.ward).filter(Boolean))].sort(),
    [queue]
  );

  const filteredQueue = useMemo(() => {
    const term = search.trim().toLowerCase();
    return queue.filter((item) => {
      const matchesSearch = !term || [
        item.description,
        item.title,
        item.address,
        item.ward,
        item.id,
        item.category_id,
      ].some((value) => String(value || '').toLowerCase().includes(term));
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesWard = wardFilter === 'all' || item.ward === wardFilter;
      return matchesSearch && matchesStatus && matchesWard;
    });
  }, [queue, search, statusFilter, wardFilter]);

  const updateStatus = async (issueId, nextStatus) => {
    setUpdatingId(issueId);
    setError('');
    try {
      await apiFetch(`/issues/${issueId}/status`, {
        method: 'POST',
        body: JSON.stringify({ to_status: nextStatus }),
      });
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to update complaint status.');
    } finally {
      setUpdatingId('');
    }
  };

  const counts = dashboard?.counts || {};
  const byStatus = dashboard?.byStatus || {};
  const openCount = counts.open ?? Object.entries(byStatus)
    .filter(([status]) => ['submitted', 'verified', 'assigned', 'reopened'].includes(status))
    .reduce((sum, [, count]) => sum + Number(count || 0), 0);
  const inProgressCount = Number(byStatus.in_progress || 0);
  const resolvedCount = Number(byStatus.resolved || 0) + Number(byStatus.citizen_confirmed || 0);

  const overviewCards = [
    { label: 'Total complaints', value: counts.total ?? 0, icon: ClipboardList, tone: 'bg-[#EEE8DD] text-[#75624F]' },
    { label: 'Open / Pending', value: openCount, icon: Clock3, tone: 'bg-[#F7EFE0] text-[#94601B]' },
    { label: 'In Progress', value: inProgressCount, icon: Activity, tone: 'bg-[#E7EFF3] text-[#3A6278]' },
    { label: 'Resolved', value: resolvedCount, icon: CheckCircle2, tone: 'bg-[#EAF2E9] text-[#2F6832]' },
    { label: 'Overdue', value: counts.overdue ?? dashboard?.overdue ?? 0, icon: AlertCircle, tone: 'bg-[#F9EAE7] text-[#A23626]' },
  ];

  const maxCategory = Math.max(1, ...(dashboard?.byCategory || []).map((item) => item.count));
  const maxWard = Math.max(1, ...(dashboard?.byWard || []).map((item) => item.count));

  return (
    <div className="min-h-screen w-full bg-[#ECEAE2] flex flex-col md:flex-row">
      <AuthoritySidebar
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        user={user}
        onLogout={onLogout}
      />

      <main className="flex-1 min-w-0 px-5 sm:px-7 py-6 pb-24 md:pb-8">
        <header className="flex items-center justify-between gap-4 mb-6">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] font-extrabold text-[#85715C]">NagarSetu Authority</p>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#2E261F] capitalize">
              {activeSection}
            </h1>
          </div>
          <button type="button" onClick={loadData} disabled={loading} className="w-10 h-10 rounded-xl bg-[#FAF9F6] border border-[#DDD6C7] flex items-center justify-center text-[#62503F] hover:bg-white disabled:opacity-60 cursor-pointer" aria-label="Refresh dashboard">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </header>

        {loading && !dashboard ? (
          <div className="min-h-[340px] flex flex-col items-center justify-center">
            <LoaderCircle className="w-7 h-7 animate-spin text-[#85715C]" />
            <p className="mt-3 text-xs font-bold text-[#6B5F53]">Loading authority data…</p>
          </div>
        ) : error && !dashboard ? (
          <StateMessage kind="error" message={error} onRetry={loadData} />
        ) : (
          <>
            {error && (
              <div className="mb-4 rounded-xl border border-[#E9C7BE] bg-[#F9EAE7] px-4 py-3 text-xs font-bold text-[#A23626] flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            {activeSection === 'overview' && (
              <>
                <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
                  {overviewCards.map(({ label, value, icon: Icon, tone }) => (
                    <article key={label} className="bg-[#FAF9F6] border border-[#E6E1D6] rounded-[20px] p-4 sm:p-5 min-h-[126px]">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${tone}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <p className="mt-4 font-display text-2xl sm:text-3xl font-extrabold text-[#332922]">{value}</p>
                      <p className="mt-1 text-[11px] sm:text-xs font-bold text-[#7A6C5E]">{label}</p>
                    </article>
                  ))}
                </section>

                <section className="grid grid-cols-1 xl:grid-cols-2 gap-4 mt-4">
                  <article className="bg-[#FAF9F6] border border-[#E6E1D6] rounded-[24px] p-5">
                    <h2 className="font-display font-extrabold text-[#3F3128]">Complaints by category</h2>
                    {dashboard?.byCategory?.length ? (
                      <div className="mt-5 space-y-3">
                        {dashboard.byCategory.slice(0, 6).map((item) => (
                          <div key={item.slug || item.name}>
                            <div className="flex justify-between text-xs font-bold text-[#665644] mb-1.5">
                              <span>{item.name}</span><span>{item.count}</span>
                            </div>
                            <div className="h-2 rounded-full bg-[#E6E1D6] overflow-hidden">
                              <div className="h-full rounded-full bg-[#A38D74]" style={{ width: `${(item.count / maxCategory) * 100}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <p className="mt-5 text-sm text-[#7A6C5E]">No category data available.</p>}
                  </article>

                  <article className="bg-[#FAF9F6] border border-[#E6E1D6] rounded-[24px] p-5">
                    <h2 className="font-display font-extrabold text-[#3F3128]">Resolution performance</h2>
                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-[#EEE8DD] p-4">
                        <p className="text-[10px] uppercase tracking-wider font-extrabold text-[#85715C]">Average resolution</p>
                        <p className="mt-2 font-display text-2xl font-extrabold text-[#3F3128]">
                          {dashboard?.performance?.avgResolutionHours != null
                            ? `${dashboard.performance.avgResolutionHours}h`
                            : 'N/A'}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#F9EAE7] p-4">
                        <p className="text-[10px] uppercase tracking-wider font-extrabold text-[#A23626]">Overdue rate</p>
                        <p className="mt-2 font-display text-2xl font-extrabold text-[#7A3328]">
                          {dashboard?.performance?.overdueRate ?? 0}%
                        </p>
                      </div>
                    </div>
                  </article>
                </section>
              </>
            )}

            {activeSection === 'complaints' && (
              <section className="bg-[#FAF9F6] border border-[#E6E1D6] rounded-[24px] overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-[#E6E1D6] grid grid-cols-1 md:grid-cols-[1fr_180px_180px] gap-3">
                  <label className="relative">
                    <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#85715C]" />
                    <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search complaints, wards, or IDs" className="w-full h-11 pl-10 pr-3 rounded-xl border border-[#DDD6C7] bg-white text-sm outline-none focus:border-[#A38D74]" />
                  </label>
                  <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-11 px-3 rounded-xl border border-[#DDD6C7] bg-white text-xs font-bold text-[#5F513F] outline-none">
                    <option value="all">All statuses</option>
                    {STATUS_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                    <option value="reopened">Reopened</option>
                  </select>
                  <select value={wardFilter} onChange={(event) => setWardFilter(event.target.value)} className="h-11 px-3 rounded-xl border border-[#DDD6C7] bg-white text-xs font-bold text-[#5F513F] outline-none">
                    <option value="all">All wards</option>
                    {wards.map((ward) => <option key={ward} value={ward}>{ward}</option>)}
                  </select>
                </div>

                {filteredQueue.length === 0 ? (
                  <div className="py-14 text-center">
                    <ClipboardList className="w-8 h-8 mx-auto text-[#A38D74]" />
                    <p className="mt-3 text-sm font-extrabold text-[#3F3128]">No complaints found</p>
                    <p className="mt-1 text-xs text-[#7A6C5E]">Try changing your search or filters.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#ECE7DC]">
                    {filteredQueue.map((item) => (
                      <article key={item.id} className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${statusPill(item.status)}`}>
                              {statusLabel(item.status)}
                            </span>
                            {item.sla?.overdue && (
                              <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-[#F9EAE7] text-[#A23626]">Overdue</span>
                            )}
                          </div>
                          <h3 className="mt-2 text-sm font-extrabold text-[#3F3128] line-clamp-2">
                            {item.title || item.description || `Complaint #${item.id}`}
                          </h3>
                          {item.description && item.title && <p className="mt-1 text-xs text-[#7A6C5E] line-clamp-2">{item.description}</p>}
                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-bold text-[#85715C]">
                            <span>#{String(item.id).slice(0, 8)}</span>
                            {item.ward && <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" />{item.ward}</span>}
                            <span>{formatDate(item.created_at)}</span>
                            <span>Priority {item.priority_score ?? 0}</span>
                          </div>
                        </div>
                        <div className="flex lg:flex-col items-end justify-between gap-2">
                          <select
                            value={item.status}
                            disabled={updatingId === item.id}
                            onChange={(event) => updateStatus(item.id, event.target.value)}
                            className="h-9 px-3 rounded-xl border border-[#DDD6C7] bg-white text-[11px] font-bold text-[#5F513F] outline-none disabled:opacity-60"
                            aria-label={`Update status for complaint ${item.id}`}
                          >
                            {STATUS_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value} disabled={option.value === 'resolved'}>{option.label}</option>
                            ))}
                            <option value="reopened" disabled>Reopened</option>
                          </select>
                          {updatingId === item.id && <LoaderCircle className="w-4 h-4 animate-spin text-[#85715C]" />}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {activeSection === 'analytics' && (
              <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <article className="bg-[#FAF9F6] border border-[#E6E1D6] rounded-[24px] p-5">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#85715C]" />
                    <h2 className="font-display font-extrabold text-[#3F3128]">Category-wise complaints</h2>
                  </div>
                  {dashboard?.byCategory?.length ? (
                    <div className="mt-5 space-y-3">
                      {dashboard.byCategory.map((item) => (
                        <div key={item.slug || item.name}>
                          <div className="flex justify-between text-xs font-bold text-[#665644] mb-1.5"><span>{item.name}</span><span>{item.count}</span></div>
                          <div className="h-2.5 rounded-full bg-[#E6E1D6] overflow-hidden"><div className="h-full rounded-full bg-[#C94A38]" style={{ width: `${(item.count / maxCategory) * 100}%` }} /></div>
                        </div>
                      ))}
                    </div>
                  ) : <p className="mt-6 text-sm text-[#7A6C5E]">No category analytics available.</p>}
                </article>

                <article className="bg-[#FAF9F6] border border-[#E6E1D6] rounded-[24px] p-5">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#85715C]" />
                    <h2 className="font-display font-extrabold text-[#3F3128]">Ward-wise complaints</h2>
                  </div>
                  {dashboard?.byWard?.length ? (
                    <div className="mt-5 space-y-3">
                      {dashboard.byWard.slice(0, 12).map((item) => (
                        <div key={item.ward}>
                          <div className="flex justify-between text-xs font-bold text-[#665644] mb-1.5"><span>{item.ward}</span><span>{item.count}</span></div>
                          <div className="h-2.5 rounded-full bg-[#E6E1D6] overflow-hidden"><div className="h-full rounded-full bg-[#3F8A3E]" style={{ width: `${(item.count / maxWard) * 100}%` }} /></div>
                        </div>
                      ))}
                    </div>
                  ) : <p className="mt-6 text-sm text-[#7A6C5E]">No ward analytics available.</p>}
                </article>

                <article className="xl:col-span-2 bg-[#FAF9F6] border border-[#E6E1D6] rounded-[24px] p-5">
                  <h2 className="font-display font-extrabold text-[#3F3128]">Resolution performance</h2>
                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="rounded-2xl bg-[#EEE8DD] p-5">
                      <p className="text-[10px] uppercase tracking-wider font-extrabold text-[#85715C]">Resolved complaints</p>
                      <p className="mt-2 font-display text-3xl font-extrabold text-[#3F3128]">{resolvedCount}</p>
                    </div>
                    <div className="rounded-2xl bg-[#EEE8DD] p-5">
                      <p className="text-[10px] uppercase tracking-wider font-extrabold text-[#85715C]">Average resolution</p>
                      <p className="mt-2 font-display text-3xl font-extrabold text-[#3F3128]">{dashboard?.performance?.avgResolutionHours != null ? `${dashboard.performance.avgResolutionHours}h` : 'N/A'}</p>
                    </div>
                    <div className="rounded-2xl bg-[#F9EAE7] p-5">
                      <p className="text-[10px] uppercase tracking-wider font-extrabold text-[#A23626]">Overdue rate</p>
                      <p className="mt-2 font-display text-3xl font-extrabold text-[#7A3328]">{dashboard?.performance?.overdueRate ?? 0}%</p>
                    </div>
                  </div>
                </article>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
