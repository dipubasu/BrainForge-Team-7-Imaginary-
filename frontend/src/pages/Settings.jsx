import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Globe,
  Layers,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  RotateCcw,
  ShieldAlert,
  Sun,
  ThumbsUp,
  Trash2,
  User,
} from 'lucide-react';
import LatherSwitch from '../components/LatherSwitch';
import {
  DEFAULT_PREFS,
  DEFAULT_WARDS,
  clearLocalDrafts,
  getLocalDraftKeys,
} from '../lib/preferences';

function ToggleSwitch({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4A3B31]/40 ${
        checked ? 'bg-[#4A3B31]' : 'bg-[#D9D2C4]'
      }`}
    >
      <span
        className={`ns-keep-light inline-block h-[18px] w-[18px] transform rounded-full bg-[#FAF9F6] shadow-[0_1px_4px_rgba(46,38,31,0.22)] transition-transform ${
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}

export default function Settings({
  user = null,
  preferences = DEFAULT_PREFS,
  dismissedCount = 0,
  readHistoryCount = 0,
  onUpdatePreferences,
  onResetPreferences,
  onRestoreDismissed,
  onResetAlertHistory,
  onRequireLogin,
  onLogout,
}) {
  const prefs = {
    ...DEFAULT_PREFS,
    ...preferences,
    alerts: {
      ...DEFAULT_PREFS.alerts,
      ...(preferences?.alerts || {}),
    },
  };

  const isDark = prefs.theme === 'dark';

  const [wardInput, setWardInput] = useState(prefs.defaultWard);
  const [draftCount, setDraftCount] = useState(() => getLocalDraftKeys().length);
  const [savedPulse, setSavedPulse] = useState(false);
  const [confirmClearDrafts, setConfirmClearDrafts] = useState(false);
  const [confirmResetPrefs, setConfirmResetPrefs] = useState(false);
  const [toast, setToast] = useState(null);

  const savedTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    setWardInput(prefs.defaultWard);
  }, [prefs.defaultWard]);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const flashSaved = () => {
    setSavedPulse(true);
    if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    savedTimerRef.current = setTimeout(() => setSavedPulse(false), 1800);
  };

  const showToast = (message) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  };

  const updatePrefs = (next) => {
    onUpdatePreferences?.(next);
    flashSaved();
  };

  const handleThemeChange = (nextTheme) => {
    updatePrefs({
      ...prefs,
      theme: nextTheme === 'dark' ? 'dark' : 'light',
    });
    showToast(nextTheme === 'dark' ? 'Night mode enabled' : 'Day mode enabled');
  };

  const handleAlertToggle = (key) => {
    updatePrefs({
      ...prefs,
      alerts: {
        ...prefs.alerts,
        [key]: !prefs.alerts[key],
      },
    });
  };

  const commitWard = (rawValue) => {
    const cleaned = String(rawValue || '').trim() || DEFAULT_PREFS.defaultWard;
    setWardInput(cleaned);
    if (cleaned !== prefs.defaultWard) {
      updatePrefs({ ...prefs, defaultWard: cleaned });
      showToast(`Default ward set to ${cleaned}`);
    }
  };

  const handleClearDrafts = () => {
    const removed = clearLocalDrafts();
    setDraftCount(getLocalDraftKeys().length);
    setConfirmClearDrafts(false);
    showToast(
      removed > 0
        ? `Cleared ${removed} saved ${removed === 1 ? 'draft' : 'drafts'}`
        : 'No unsent drafts found'
    );
  };

  const handleResetAllPrefs = () => {
    onResetPreferences?.();
    setConfirmResetPrefs(false);
    flashSaved();
    showToast('Preferences reset to defaults');
  };

  const isGuest = !user || user.isGuest === true;
  const displayName = isGuest
    ? 'Guest viewer'
    : user.name || user.fullName || user.username || 'Citizen';
  const handleOrEmail = isGuest
    ? 'Browse mode — sign in to sync your civic dossier'
    : user.email || (user.username ? `@${user.username}` : 'Registered citizen account');
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'C';

  const alertRows = [
    {
      key: 'actionNeeded',
      icon: ShieldAlert,
      tone: 'bg-[#FAF0E3] text-[#A6611E]',
      title: 'Action needed & checks',
      desc: 'Reminders for resolved fixes awaiting confirmation and reopened reports.',
    },
    {
      key: 'statusUpdates',
      icon: Activity,
      tone: 'bg-[#EAF2E9] text-[#356D36]',
      title: 'Status updates',
      desc: 'Verified, assigned, field work in progress, and closed milestones.',
    },
    {
      key: 'communityMilestones',
      icon: ThumbsUp,
      tone: 'bg-[#EFEBE2] text-[#665644]',
      title: 'Community momentum',
      desc: 'Updates when reports cross every 5 citizen supports.',
    },
  ];

  return (
    <div className="min-h-screen w-full bg-[#ECEAE2] pb-24 md:pb-14">
      <style>{`
        @keyframes nsSetIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes nsToastUp {
          from { opacity: 0; transform: translate(-50%, 8px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .ns-set-in {
          animation: nsSetIn 0.3s cubic-bezier(0.22, 1, 0.36, 1) backwards;
        }
        .ns-set-toast {
          animation: nsToastUp 0.22s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .ns-set-in, .ns-set-toast { animation: none !important; }
        }
      `}</style>

      <div className="max-w-4xl mx-auto px-5 sm:px-8 pt-6 sm:pt-10 space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[30px] sm:text-[34px] font-extrabold text-[#2E261F] tracking-tight leading-none">
              Settings
            </h1>
            <p className="text-[13.5px] font-medium text-[#7A6D60] mt-2">
              Profile, appearance, alert preferences, and local storage.
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11.5px] font-bold border transition-all ${
              savedPulse
                ? 'bg-[#EAF2E9] border-[#C9DEC6] text-[#2F6832]'
                : 'bg-[#FAF9F6] border-[#E2DACB] text-[#7A6D60]'
            }`}
          >
            <Check
              className={`w-3.5 h-3.5 ${savedPulse ? 'opacity-100' : 'opacity-60'}`}
              strokeWidth={2.5}
            />
            {savedPulse ? 'Saved' : 'Saved locally'}
          </span>
        </header>

        {/* 1. Profile & Ward */}
        <section className="ns-set-in space-y-2.5" style={{ animationDelay: '0ms' }}>
          <h2 className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#7D7062] px-1">
            Profile & Ward
          </h2>

          <div className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] shadow-[0_3px_18px_-10px_rgba(63,49,40,0.09)] overflow-hidden divide-y divide-[#EFEBE2]">
            <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 font-display text-lg font-extrabold ${
                    isGuest
                      ? 'bg-[#EFEBE2] text-[#7A6D60]'
                      : 'bg-[#4A3B31] text-[#FAF9F6]'
                  }`}
                >
                  {isGuest ? <User className="w-5 h-5" /> : avatarInitial}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[15.5px] font-extrabold text-[#2E261F] truncate">
                      {displayName}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#F3EFE6] text-[10.5px] font-bold text-[#6B5E52]">
                      {isGuest ? 'Guest' : 'Citizen'}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#7A6D60] mt-0.5 truncate">
                    {handleOrEmail}
                  </p>
                </div>
              </div>

              {isGuest ? (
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
              ) : (
                onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F3EFE6] hover:bg-[#E8E1D3] text-[#4A3B31] text-[12px] font-bold transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                )
              )}
            </div>

            <div className="p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#F3EFE6] text-[#665644] flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-[14px] font-extrabold text-[#2E261F]">
                      Default ward
                    </h3>
                    <p className="text-[12.5px] text-[#7A6D60] mt-0.5">
                      Used as your home neighborhood reference across the portal.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <input
                    type="text"
                    value={wardInput}
                    onChange={(e) => setWardInput(e.target.value)}
                    onBlur={() => commitWard(wardInput)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    placeholder="e.g. Lalbagh (Ward 24)"
                    className="flex-1 sm:w-52 rounded-full bg-[#F3EFE6] focus:bg-white border border-transparent focus:border-[#CEC4B4] px-3.5 py-2 text-[12.5px] font-semibold text-[#2E261F] placeholder:text-[#8E8173] focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 sm:pl-12">
                {DEFAULT_WARDS.map((ward) => {
                  const active = prefs.defaultWard === ward;
                  return (
                    <button
                      key={ward}
                      type="button"
                      onClick={() => commitWard(ward)}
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
            </div>
          </div>
        </section>

        {/* 2. Display & Language (with Lather Day / Night Switch) */}
        <section className="ns-set-in space-y-2.5" style={{ animationDelay: '50ms' }}>
          <h2 className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#7D7062] px-1">
            Appearance & Display
          </h2>

          <div className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] shadow-[0_3px_18px_-10px_rgba(63,49,40,0.09)] overflow-hidden divide-y divide-[#EFEBE2]">
            <div className="px-5 sm:px-6 py-5 sm:py-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                    isDark
                      ? 'bg-[#FAF0E3] text-[#A6611E]'
                      : 'bg-[#FAF0E3] text-[#A6611E]'
                  }`}
                >
                  {isDark ? (
                    <Moon className="w-4 h-4" />
                  ) : (
                    <Sun className="w-4 h-4" />
                  )}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[14px] font-extrabold text-[#2E261F]">
                      Theme mode
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-[#F3EFE6] text-[10px] font-bold text-[#6B5E52]">
                      {isDark ? 'Night' : 'Day'}
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[#7A6D60] mt-0.5 leading-relaxed">
                    Warm parchment daylight or deep espresso night across every view.
                  </p>
                </div>
              </div>

              <div className="pl-12 sm:pl-0 pr-2 py-1">
                <LatherSwitch theme={prefs.theme} onChange={handleThemeChange} />
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 sm:py-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#EAF0F5] text-[#355A75] flex items-center justify-center shrink-0 mt-0.5">
                  <Globe className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-[14px] font-extrabold text-[#2E261F]">
                    Default language
                  </h3>
                  <p className="text-[12.5px] text-[#7A6D60] mt-0.5">
                    Saved for voice dictation (`en` / `bn-BD`) and upcoming Bangla labels.
                  </p>
                </div>
              </div>

              <div className="inline-flex p-1 rounded-full bg-[#F3EFE6] shrink-0">
                {[
                  { id: 'en', label: 'EN' },
                  { id: 'bn', label: 'বাংলা' },
                ].map((opt) => {
                  const active = prefs.language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updatePrefs({ ...prefs, language: opt.id })}
                      className={`px-4 py-1.5 rounded-full text-[12px] font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#4A3B31] text-[#FAF9F6] shadow-xs'
                          : 'text-[#6B5E52] hover:text-[#2E261F]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="px-5 sm:px-6 py-4 sm:py-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-[#F3EFE6] text-[#665644] flex items-center justify-center shrink-0 mt-0.5">
                  <Layers className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-[14px] font-extrabold text-[#2E261F]">
                    Default map style
                  </h3>
                  <p className="text-[12.5px] text-[#7A6D60] mt-0.5">
                    Choose whether City Map opens in warm parchment or crisp street tiles.
                  </p>
                </div>
              </div>

              <div className="inline-flex p-1 rounded-full bg-[#F3EFE6] shrink-0">
                {[
                  { id: 'warm', label: 'Warm', swatch: 'bg-[#DFD2B8]' },
                  { id: 'crisp', label: 'Crisp', swatch: 'bg-[#D6E1E8]' },
                ].map((opt) => {
                  const active = prefs.defaultMapTone === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        updatePrefs({ ...prefs, defaultMapTone: opt.id })
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12px] font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#4A3B31] text-[#FAF9F6] shadow-xs'
                          : 'text-[#6B5E52] hover:text-[#2E261F]'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full border border-black/10 ${opt.swatch}`}
                      />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Alert Preferences */}
        <section className="ns-set-in space-y-2.5" style={{ animationDelay: '100ms' }}>
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#7D7062]">
              Alert Preferences
            </h2>
            <span className="text-[11px] font-semibold text-[#96897B]">
              Syncs live with Alerts feed
            </span>
          </div>

          <div className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] shadow-[0_3px_18px_-10px_rgba(63,49,40,0.09)] overflow-hidden divide-y divide-[#EFEBE2]">
            {alertRows.map((row) => {
              const Icon = row.icon;
              const enabled = prefs.alerts[row.key] !== false;
              return (
                <div
                  key={row.key}
                  className="px-5 sm:px-6 py-4 sm:py-5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${row.tone}`}
                    >
                      <Icon className="w-4 h-4" strokeWidth={2} />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[14px] font-extrabold text-[#2E261F]">
                          {row.title}
                        </h3>
                        {!enabled && (
                          <span className="px-2 py-0.5 rounded-full bg-[#F3EFE6] text-[10px] font-bold text-[#8A7E70]">
                            Muted
                          </span>
                        )}
                      </div>
                      <p className="text-[12.5px] text-[#7A6D60] mt-0.5 leading-relaxed">
                        {row.desc}
                      </p>
                    </div>
                  </div>

                  <ToggleSwitch
                    checked={enabled}
                    onChange={() => handleAlertToggle(row.key)}
                    label={row.title}
                  />
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Local Data & Storage */}
        <section className="ns-set-in space-y-2.5" style={{ animationDelay: '150ms' }}>
          <h2 className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#7D7062] px-1">
            Local Data
          </h2>

          <div className="bg-[#FAF9F6] border border-[#E6DFD3] rounded-[26px] shadow-[0_3px_18px_-10px_rgba(63,49,40,0.09)] overflow-hidden divide-y divide-[#EFEBE2]">
            <div className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-extrabold text-[#2E261F]">
                  Dismissed alerts
                </h3>
                <p className="text-[12.5px] text-[#7A6D60] mt-0.5 tabular-nums">
                  {dismissedCount === 0
                    ? 'No dismissed alerts right now.'
                    : `${dismissedCount} ${
                        dismissedCount === 1 ? 'alert' : 'alerts'
                      } currently hidden from your feed.`}
                </p>
              </div>
              <button
                type="button"
                disabled={dismissedCount === 0}
                onClick={() => {
                  onRestoreDismissed?.();
                  showToast('Dismissed alerts restored');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F3EFE6] hover:bg-[#E7E0D2] disabled:opacity-50 text-[12px] font-bold text-[#3F3128] transition-colors cursor-pointer disabled:cursor-default"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore all
              </button>
            </div>

            <div className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-extrabold text-[#2E261F]">
                  Alert read history
                </h3>
                <p className="text-[12.5px] text-[#7A6D60] mt-0.5 tabular-nums">
                  {readHistoryCount === 0
                    ? 'Using default unread states.'
                    : `${readHistoryCount} saved read/unread ${
                        readHistoryCount === 1 ? 'override' : 'overrides'
                      } stored locally.`}
                </p>
              </div>
              <button
                type="button"
                disabled={readHistoryCount === 0}
                onClick={() => {
                  onResetAlertHistory?.();
                  showToast('Alert read history reset');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F3EFE6] hover:bg-[#E7E0D2] disabled:opacity-50 text-[12px] font-bold text-[#3F3128] transition-colors cursor-pointer disabled:cursor-default"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <div className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-extrabold text-[#2E261F]">
                  Unsent local drafts
                </h3>
                <p className="text-[12.5px] text-[#7A6D60] mt-0.5 tabular-nums">
                  {draftCount === 0
                    ? 'No unsent draft entries detected in this browser.'
                    : `${draftCount} saved ${
                        draftCount === 1 ? 'draft' : 'drafts'
                      } stored locally.`}
                </p>
              </div>

              {confirmClearDrafts ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClearDrafts(false)}
                    className="px-3 py-1.5 rounded-full bg-[#F3EFE6] text-[12px] font-bold text-[#5C4B3E] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleClearDrafts}
                    className="px-3.5 py-1.5 rounded-full bg-[#C94A38] hover:bg-[#B03D2D] text-[#FAF9F6] text-[12px] font-bold transition-colors cursor-pointer"
                  >
                    Confirm clear
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={draftCount === 0}
                  onClick={() => setConfirmClearDrafts(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F9EAE7] hover:bg-[#F3DCD7] disabled:bg-[#F3EFE6] disabled:text-[#8A7E70] disabled:opacity-60 text-[12px] font-bold text-[#A23626] transition-colors cursor-pointer disabled:cursor-default"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear drafts
                </button>
              )}
            </div>

            <div className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[14px] font-extrabold text-[#2E261F]">
                  Portal preferences
                </h3>
                <p className="text-[12.5px] text-[#7A6D60] mt-0.5">
                  Restore default theme, ward, alert toggles, language, and map style.
                </p>
              </div>

              {confirmResetPrefs ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmResetPrefs(false)}
                    className="px-3 py-1.5 rounded-full bg-[#F3EFE6] text-[12px] font-bold text-[#5C4B3E] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAllPrefs}
                    className="px-3.5 py-1.5 rounded-full bg-[#4A3B31] hover:bg-[#352A22] text-[#FAF9F6] text-[12px] font-bold transition-colors cursor-pointer"
                  >
                    Confirm reset
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetPrefs(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F3EFE6] hover:bg-[#E7E0D2] text-[12px] font-bold text-[#3F3128] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset defaults
                </button>
              )}
            </div>
          </div>
        </section>

        <footer className="pt-2 text-[12px] text-[#8A7E70]">
          Preferences stay in this browser&apos;s local storage and do not alter submitted reports.
        </footer>
      </div>

      {toast && (
        <div
          role="status"
          className="ns-set-toast fixed bottom-20 md:bottom-8 left-1/2 z-50 px-4 py-2 rounded-full bg-[#4A3B31] text-[#FAF9F6] text-[12px] font-bold shadow-[0_10px_24px_-8px_rgba(46,38,31,0.45)] whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
