import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Construction,
  Droplets,
  Edit3,
  FileText,
  Lightbulb,
  LogIn,
  LogOut,
  MapPin,
  Palette,
  Phone,
  Settings,
  ThumbsUp,
  Trash2,
  Trees,
  Upload,
  User,
  X,
} from 'lucide-react';
import { getDisplayTitle } from '../lib/localReports';
import { DEFAULT_WARDS } from '../lib/preferences';
import { processAvatarFile } from '../lib/profile';

const CATEGORY_ICON = {
  Road: { icon: Construction, bg: 'bg-[#F5E8E4]', fg: 'text-[#B24A38]' },
  Waste: { icon: Trash2, bg: 'bg-[#EAF1E8]', fg: 'text-[#3F703B]' },
  Streetlight: { icon: Lightbulb, bg: 'bg-[#F7EFE0]', fg: 'text-[#A06B22]' },
  'Water / Drain': { icon: Droplets, bg: 'bg-[#E7EFF3]', fg: 'text-[#3A6278]' },
  'Public Space': { icon: Trees, bg: 'bg-[#EEECE4]', fg: 'text-[#665644]' },
};

function defaultIsMyIssue(issue, user) {
  if (!issue) return false;
  if (issue.isMine === true || issue.mine === true || issue.simulated === true) {
    return true;
  }
  if (!user || user.isGuest) return false;
  const uid = user.id ?? user._id ?? user.uid;
  const uEmail = String(user.email || '').toLowerCase().trim();
  const uName = String(user.name || user.username || '').toLowerCase().trim();
  if (
    uid != null &&
    [issue.userId, issue.reporterId, issue.createdById, issue.authorId].some(
      (v) => v != null && String(v) === String(uid)
    )
  ) {
    return true;
  }
  if (
    uEmail &&
    [issue.userEmail, issue.reporterEmail, issue.email].some(
      (v) => typeof v === 'string' && v.toLowerCase().trim() === uEmail
    )
  ) {
    return true;
  }
  if (
    uName &&
    [issue.reporterName, issue.reporter, issue.author].some(
      (v) => typeof v === 'string' && v.toLowerCase().trim() === uName
    )
  ) {
    return true;
  }
  return false;
}

function getStatusPill(status = '') {
  const s = status.toLowerCase();
  if (s.includes('closed') || s.includes('confirmed')) {
    return { label: 'Closed', cls: 'bg-[#EAF2E9] text-[#2F6832]' };
  }
  if (s.includes('awaiting') || s.includes('resolved')) {
    return { label: 'Needs check', cls: 'bg-[#FAF0E3] text-[#94531E]' };
  }
  if (s.includes('reopen')) {
    return { label: 'Reopened', cls: 'bg-[#F9EAE7] text-[#A23626]' };
  }
  if (s.includes('progress')) {
    return { label: 'In progress', cls: 'bg-[#EDF3EC] text-[#356936]' };
  }
  if (s.includes('assigned')) {
    return { label: 'Assigned', cls: 'bg-[#F2EDF6] text-[#604078]' };
  }
  if (s.includes('verified')) {
    return { label: 'Verified', cls: 'bg-[#EAF0F5] text-[#355A75]' };
  }
  return { label: 'Submitted', cls: 'bg-[#EFEBE2] text-[#5C4B3E]' };
}

export default function Profile({
  user = null,
  profile = {},
  issues = [],
  preferences = {},
  isMyIssue = null,
  onSaveProfile,
  onUpdateWard,
  onSelectIssue,
  onNewReport,
  onOpenSettings,
  onOpenCityMap,
  onBack,
  onRequireLogin,
  onLogout,
}) {
  const isGuest = !user || user.isGuest === true;
  const handle = user?.username
    ? `@${user.username}`
    : user?.email || 'Guest session';
  const fallbackName = isGuest
    ? 'Guest viewer'
    : user?.name || user?.fullName || user?.username || 'Raisha Afroz';
  const displayName = (profile?.displayName || '').trim() || fallbackName;
  const avatarUrl = profile?.avatarUrl || '';
  const initial = displayName.charAt(0).toUpperCase() || 'R';
  const activeWard = preferences?.defaultWard || 'Lalbagh (Ward 24)';

  const [editing, setEditing] = useState(false);
  const [formName, setFormName] = useState(displayName);
  const [formBio, setFormBio] = useState(profile?.bio || '');
  const [formPhone, setFormPhone] = useState(profile?.phone || '');
  const [formWard, setFormWard] = useState(activeWard);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    setFormName(displayName);
    setFormBio(profile?.bio || '');
    setFormPhone(profile?.phone || '');
    setFormWard(activeWard);
  }, [displayName, profile?.bio, profile?.phone, activeWard]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message, tone = 'neutral') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  };

  const myIssues = useMemo(() => {
    return issues.filter((item) =>
      typeof isMyIssue === 'function'
        ? Boolean(isMyIssue(item, user))
        : defaultIsMyIssue(item, user)
    );
  }, [issues, user, isMyIssue]);

  const stats = useMemo(() => {
    let active = 0;
    let resolved = 0;
    let supports = 0;
    for (const item of myIssues) {
      const s = String(item.status || '').toLowerCase();
      if (s.includes('closed') || s.includes('confirmed')) {
        resolved += 1;
      } else {
        active += 1;
      }
      supports += Number(item.supports ?? 1);
    }
    return {
      total: myIssues.length,
      active,
      resolved,
      supports,
    };
  }, [myIssues]);

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await processAvatarFile(file);
      onSaveProfile?.({
        ...profile,
        displayName,
        avatarUrl: dataUrl,
      });
      showToast('Profile photo updated', 'success');
    } catch (err) {
      showToast(err?.message || 'Could not update photo', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = () => {
    onSaveProfile?.({
      ...profile,
      displayName,
      avatarUrl: '',
    });
    showToast('Profile photo removed');
  };

  const handleSaveDetails = (e) => {
    e?.preventDefault();
    const cleanedName = formName.trim() || fallbackName;
    const cleanedWard = formWard.trim() || activeWard;
    onSaveProfile?.({
      ...profile,
      displayName: cleanedName,
      bio: formBio.trim(),
      phone: formPhone.trim(),
      avatarUrl,
    });
    if (cleanedWard !== activeWard) {
      onUpdateWard?.(cleanedWard);
    }
    setEditing(false);
    showToast('Profile saved', 'success');
  };

  return (
    <div className="min-h-screen w-full bg-[#ECEAE2] pb-24 md:pb-14">
      <style>{`
        @keyframes nsProfRise {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes nsProfToast {
          from { opacity: 0; transform: translate(-50%, 8px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .ns-prof-rise {
          animation: nsProfRise 0.36s cubic-bezier(0.22, 1, 0.36, 1) backwards;
        }
        .ns-prof-toast {
          animation: nsProfToast 0.24s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .ns-prof-rise, .ns-prof-toast { animation: none !important; }
        }
      `}</style>

      <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-6 sm:pt-10 space-y-6">
        {/* Top Action Bar */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FAF9F6] hover:bg-white border border-[#E6DFD3] text-[12.5px] font-bold text-[#4A3B31] shadow-[0_2px_10px_-6px_rgba(46,38,31,0.18)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>

          <div className="flex items-center gap-2">
            {onOpenSettings && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FAF9F6] hover:bg-white border border-[#E6DFD3] text-[12px] font-bold text-[#5C4B3E] transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                Settings
              </button>
            )}

            {!isGuest && onLogout ? (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F3EFE6] hover:bg-[#E7E0D2] text-[12px] font-bold text-[#4A3B31] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            ) : (
              onRequireLogin && (
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] text-[12px] font-bold transition-colors cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign in
                </button>
              )
            )}
          </div>
        </header>

        {/* Hero Profile Dossier Card */}
        <section className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[28px] shadow-[0_4px_24px_-12px_rgba(63,49,40,0.14)] overflow-hidden">
          {/* Subtle stationery top band */}
          <div
            className="h-20 sm:h-24 w-full border-b border-[#EFEBE2]"
            style={{
              background:
                'linear-gradient(120deg, rgba(163,141,116,0.22) 0%, rgba(201,74,56,0.09) 55%, rgba(163,141,116,0.16) 100%)',
            }}
          />

          <div className="px-6 sm:px-8 pb-7">
            <div className="-mt-14 sm:-mt-16 flex flex-wrap items-end justify-between gap-4">
              {/* Morph Target Avatar with Upload & Drag-Drop */}
              <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5">
                <div
                  className="relative group"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer?.files?.[0];
                    if (file) handleFile(file);
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />

                  <button
                    type="button"
                    data-ns-morph-target="avatar"
                    onClick={() => fileInputRef.current?.click()}
                    title="Click or drop a photo to update your profile picture"
                    aria-label="Upload profile photo"
                    className={`relative w-28 h-28 sm:w-32 sm:h-32 rounded-full border-4 border-[#FAF9F6] shadow-[0_12px_28px_-10px_rgba(46,38,31,0.34)] overflow-hidden flex items-center justify-center transition-transform duration-300 cursor-pointer ${
                      isDragging
                        ? 'scale-105 ring-4 ring-[#C94A38]/40 bg-[#4A3B31]'
                        : 'bg-[#4A3B31] hover:scale-[1.02]'
                    }`}
                  >
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-4xl sm:text-5xl font-extrabold text-[#FAF9F6]">
                        {isGuest ? <User className="w-11 h-11" /> : initial}
                      </span>
                    )}

                    <span className="absolute inset-0 bg-[#1E1611]/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-[#FAF6EE]">
                      <Upload className="w-5 h-5" />
                      <span className="text-[10.5px] font-bold">
                        {uploading ? 'Saving…' : 'Change'}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Choose profile photo"
                    className="absolute bottom-1 right-1 w-9 h-9 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] border-[3px] border-[#FAF9F6] shadow-md flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                </div>

                <div className="pb-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1
                      data-ns-morph-target="name"
                      className="font-display text-[28px] sm:text-[32px] font-extrabold text-[#2E261F] tracking-tight leading-none"
                    >
                      {displayName}
                    </h1>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F3EFE6] text-[10.5px] font-bold text-[#6B5E52]">
                      {isGuest ? 'Guest' : 'Citizen'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] font-medium text-[#7A6D60]">
                    <span>{handle}</span>
                    <span className="text-[#C8BFAF]">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#A38D74]" />
                      {activeWard}
                    </span>
                    <span className="text-[#C8BFAF]">·</span>
                    <span>Joined {profile?.joinedAt || 'December 2026'}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pb-1">
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F9EAE7] hover:bg-[#F3DCD7] text-[11.5px] font-bold text-[#A23626] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove photo
                  </button>
                )}

                {!editing && (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] text-[12px] font-bold transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit profile
                  </button>
                )}
              </div>
            </div>

            {/* Bio or Edit Form */}
            {!editing ? (
              <div className="mt-5 pt-5 border-t border-[#EFEBE2] flex flex-wrap items-center justify-between gap-4">
                <p className="text-[13.5px] text-[#5C4E42] leading-relaxed max-w-2xl">
                  {profile?.bio
                    ? profile.bio
                    : 'No neighborhood bio added yet — click Edit profile to share a short note or drop a photo directly onto your avatar.'}
                </p>
                {profile?.phone && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3EFE6] text-[11.5px] font-semibold text-[#5C4B3E]">
                    <Phone className="w-3 h-3 text-[#A38D74]" />
                    {profile.phone}
                  </span>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleSaveDetails}
                className="mt-6 pt-5 border-t border-[#EFEBE2] space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#7D7062]">
                      Display name
                    </span>
                    <input
                      type="text"
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-2xl bg-[#F3EFE6] focus:bg-white border border-transparent focus:border-[#CEC4B4] px-4 py-2.5 text-[13.5px] font-semibold text-[#2E261F] focus:outline-none transition-colors"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#7D7062]">
                      Phone (stored locally)
                    </span>
                    <input
                      type="tel"
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="+880 1XXX-XXXXXX"
                      className="w-full rounded-2xl bg-[#F3EFE6] focus:bg-white border border-transparent focus:border-[#CEC4B4] px-4 py-2.5 text-[13.5px] font-semibold text-[#2E261F] focus:outline-none transition-colors"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#7D7062]">
                    Default ward
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_WARDS.map((ward) => {
                      const active = formWard === ward;
                      return (
                        <button
                          key={ward}
                          type="button"
                          onClick={() => setFormWard(ward)}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#4A3B31] text-[#FAF9F6]'
                              : 'bg-[#F3EFE6] text-[#6B5E52] hover:bg-[#E7E0D2]'
                          }`}
                        >
                          {ward}
                        </button>
                      );
                    })}
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.06em] text-[#7D7062]">
                    Neighborhood bio
                  </span>
                  <textarea
                    rows={2}
                    value={formBio}
                    onChange={(e) => setFormBio(e.target.value)}
                    placeholder="e.g. Reporting streetlight & drainage issues around Lalbagh."
                    className="w-full rounded-2xl bg-[#F3EFE6] focus:bg-white border border-transparent focus:border-[#CEC4B4] px-4 py-2.5 text-[13.5px] font-medium text-[#2E261F] focus:outline-none transition-colors resize-none"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setFormName(displayName);
                      setFormBio(profile?.bio || '');
                      setFormPhone(profile?.phone || '');
                      setFormWard(activeWard);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#F3EFE6] hover:bg-[#E7E0D2] text-[12px] font-bold text-[#5C4B3E] transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] text-[12px] font-bold transition-colors cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                    Save profile
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>

        {/* Civic Impact Stats */}
        <section
          className="ns-prof-rise grid grid-cols-2 sm:grid-cols-4 gap-3"
          style={{ animationDelay: '90ms' }}
        >
          {[
            { label: 'Reports filed', value: stats.total, icon: FileText, tone: 'text-[#665644] bg-[#EFEBE2]' },
            { label: 'Active queue', value: stats.active, icon: Clock, tone: 'text-[#A6611E] bg-[#FAF0E3]' },
            { label: 'Resolved', value: stats.resolved, icon: CheckCircle2, tone: 'text-[#356D36] bg-[#EAF2E9]' },
            { label: 'Supports', value: stats.supports, icon: ThumbsUp, tone: 'text-[#355A75] bg-[#EAF0F5]' },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[22px] p-4 shadow-[0_3px_14px_-10px_rgba(63,49,40,0.1)] space-y-2.5"
              >
                <span
                  className={`w-8 h-8 rounded-xl flex items-center justify-center ${kpi.tone}`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-display text-2xl font-extrabold text-[#2E261F] leading-none tabular-nums">
                    {kpi.value}
                  </p>
                  <p className="text-[11.5px] font-semibold text-[#7A6D60] mt-1">
                    {kpi.label}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Your Recent Reports */}
        <section
          className="ns-prof-rise space-y-2.5"
          style={{ animationDelay: '140ms' }}
        >
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#7D7062]">
              Your Recent Reports
            </h2>
            {onOpenCityMap && (
              <button
                type="button"
                onClick={onOpenCityMap}
                className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#5C4B3E] hover:text-[#2E261F] transition-colors cursor-pointer"
              >
                View on map
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] shadow-[0_3px_18px_-10px_rgba(63,49,40,0.09)] overflow-hidden divide-y divide-[#EFEBE2]">
            {myIssues.length === 0 ? (
              <div className="py-10 px-6 text-center space-y-2">
                <p className="text-[14px] font-bold text-[#2E261F]">
                  No reports filed under this profile yet
                </p>
                <p className="text-[12.5px] text-[#7A6D60]">
                  Your submitted road, drain, waste, and streetlight reports will collect here.
                </p>
                {onNewReport && (
                  <button
                    type="button"
                    onClick={onNewReport}
                    className="mt-2 px-4 py-2 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] text-[12px] font-bold cursor-pointer"
                  >
                    + Report a Problem
                  </button>
                )}
              </div>
            ) : (
              myIssues.slice(0, 6).map((item) => {
                const cat = CATEGORY_ICON[item.category] || CATEGORY_ICON['Public Space'];
                const Icon = cat.icon;
                const status = getStatusPill(item.status);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectIssue?.(item)}
                    className="w-full text-left px-5 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-[#F5F1E9] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${cat.bg} ${cat.fg}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-extrabold text-[#2E261F] truncate">
                          {getDisplayTitle(item)}
                        </p>
                        <p className="text-[11.5px] text-[#7A6D60] truncate">
                          <span className="font-bold tabular-nums">#{item.id}</span> ·{' '}
                          {item.location || 'Pinned location'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold ${status.cls}`}
                      >
                        {status.label}
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-[#8A7E70]" />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Quick Appearance Footer */}
        <footer
          className="ns-prof-rise pt-1 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#8A7E70]"
          style={{ animationDelay: '180ms' }}
        >
          <span>Profile photo and details are stored locally in this browser.</span>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1 font-bold text-[#5C4B3E] hover:text-[#2E261F] transition-colors cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5" />
              Appearance & theme
            </button>
          )}
        </footer>
      </div>

      {toast && (
        <div
          role="status"
          className={`ns-prof-toast fixed bottom-20 md:bottom-8 left-1/2 z-50 px-4 py-2 rounded-full text-[12px] font-bold shadow-[0_10px_24px_-8px_rgba(46,38,31,0.45)] whitespace-nowrap ${
            toast.tone === 'error'
              ? 'bg-[#C94A38] text-[#FAF9F6]'
              : 'bg-[#4A3B31] text-[#FAF9F6]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
