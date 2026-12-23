import './styles/theme.css';
import { useState, useEffect, useMemo, useRef } from 'react';
import { LogOut, CheckCircle2 } from 'lucide-react';
import SidebarNav from './components/SidebarNav';
import CitizenHome from './pages/CitizenHome';
import LoginPage from './pages/LoginPage';
import CityMap from './pages/CityMap';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import { loadProfile, saveProfile } from './lib/profile';
import { runProfileMorph } from './lib/profileMorph';
import { deriveNotifications, loadAlertState, saveAlertState } from './lib/notifications';
import { DEFAULT_PREFS, loadPreferences, savePreferences, applyTheme } from './lib/preferences';
import MyReports from './pages/MyReports';
import ReportForm from './pages/ReportForm';
import AlertsCurtain from './components/AlertsCurtain';
import ReportDrawer from './components/ReportDrawer';
import TrackStatus from './pages/TrackStatus';
import { SAMPLE_ISSUES } from './lib/sampleData';
import { setToken } from './lib/api';
import AuthorityDashboard from './pages/AuthorityDashboard';
import { loadLocalReports,
  mergeIssues,
  removeLocalReport,
  upsertLocalReport, isMyIssue } from './lib/localReports';

function loadSavedUser() {
  try {
    const raw = localStorage.getItem('nagarsetu_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [user, setUser] = useState(loadSavedUser);
  const [offlineBanner, setOfflineBanner] = useState(false);
  const [toast, setToast] = useState('');
  const [issues, setIssues] = useState(() =>
    mergeIssues(SAMPLE_ISSUES, loadLocalReports())
  );
  const [activeTab, setActiveTab] = useState('home');
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [reportCategory, setReportCategory] = useState('Waste');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2800);
  };

  const syncLocalIssue = (id, updater) => {
    const saved = loadLocalReports();
    const match = saved.find((item) => String(item.id) === String(id));
    if (!match) return;
    upsertLocalReport(updater(match), { isLocal: Boolean(match.isLocal) });
  };

  const handleLoginSuccess = (loggedInUser, usedOfflineDemo) => {
    setUser(loggedInUser);
    setOfflineBanner(Boolean(usedOfflineDemo));
    setActiveTab('home');
    setSelectedIssueId(null);
  };

  const handleLogout = () => {
    setToken(null);
    localStorage.removeItem('nagarsetu_user');
    setUser(null);
    setOfflineBanner(false);
    setSelectedIssueId(null);
    setAlertsOpen(false);
    setActiveTab('home');
  };

  const handleTabChange = (tab) => {
    if (tab === 'profile') {
      handleOpenProfile();
      return;
    }
    if (tab === 'notifications') {
      if (!alertsOpen) alertsTriggerRef.current = document.activeElement;
      setAlertsOpen((prev) => !prev);
      return;
    }
    setAlertsOpen(false);
    setSelectedIssueId(null);
    if (activeTab === 'profile' && tab !== 'profile') {
      handleLeaveProfile(tab);
      return;
    }
    setActiveTab(tab);
  };

  const handleCategoryReport = (category) => {
    setReportCategory(category);
    setSelectedIssueId(null);
    setActiveTab('report');
  };

  const handleIssueCreated = (newIssue, usedOffline) => {
    const savedIssue = {
      ...newIssue,
      isMine: true,
      isLocal: Boolean(usedOffline || newIssue.isLocal),
      simulated: Boolean(usedOffline || newIssue.simulated),
    };
    upsertLocalReport(savedIssue, { isLocal: savedIssue.isLocal });
    setIssues((prev) => mergeIssues([savedIssue], prev));
    setSelectedIssueId(savedIssue.id);
    setActiveTab('my-reports');
    showToast(
      usedOffline
        ? `Report #${savedIssue.id} saved locally (demo mode).`
        : `Report #${savedIssue.id} submitted!`
    );
  };

  const handleDeleteLocal = (id) => {
    removeLocalReport(id);
    setIssues((prev) => prev.filter((item) => String(item.id) !== String(id)));
    if (String(selectedIssueId) === String(id)) {
      setSelectedIssueId(null);
    }
    showToast(`Removed local report #${id}.`);
  };

  const handleSupportIssue = (id) => {
    setIssues((prev) =>
      prev.map((item) =>
        String(item.id) === String(id)
          ? { ...item, supports: (item.supports ?? 0) + 1 }
          : item
      )
    );
    syncLocalIssue(id, (item) => ({
      ...item,
      supports: (item.supports ?? 0) + 1,
    }));
    showToast('Thanks! Your support raised this issue’s priority.');
  };

  const handleSupportDuplicate = (dup) => {
    handleSupportIssue(dup.id);
    setSelectedIssueId(dup.id);
  };

  const handleConfirmResolved = (id) => {
    setIssues((prev) =>
      prev.map((item) =>
        String(item.id) === String(id)
          ? { ...item, status: 'Citizen confirmed / closed' }
          : item
      )
    );
    syncLocalIssue(id, (item) => ({
      ...item,
      status: 'Citizen confirmed / closed',
    }));
    showToast('Marked as confirmed and closed.');
  };

  const handleReopen = (id, reason) => {
    setIssues((prev) =>
      prev.map((item) =>
        String(item.id) === String(id)
          ? { ...item, status: 'Reopened', reopenReason: reason }
          : item
      )
    );
    syncLocalIssue(id, (item) => ({
      ...item,
      status: 'Reopened',
      reopenReason: reason,
    }));
    showToast('Issue reopened and sent back to the department.');
  };

  const selectedIssue =
    issues.find((i) => String(i.id) === String(selectedIssueId)) || null;

  const [alertsOpen, setAlertsOpen] = useState(false);
  const alertsTriggerRef = useRef(null);
  const [alertState, setAlertState] = useState(() => loadAlertState());
  const [preferences, setPreferences] = useState(() => loadPreferences());
  const [profile, setProfile] = useState(() => loadProfile(user));
  const [previousTab, setPreviousTab] = useState('home');

  useEffect(() => {
    setProfile(loadProfile(user));
  }, [user?.id, user?.email, user?.username, user?.isGuest]);

  const handleSaveProfile = (nextProfile) => {
    setProfile(nextProfile);
    saveProfile(user, nextProfile);
  };

  const handleOpenProfile = () => {
    if (alertsOpen) setAlertsOpen(false);
    if (activeTab === 'profile') return;
    setPreviousTab(activeTab);
    const letter = (profile?.displayName || user?.name || user?.username || 'R')
      .charAt(0)
      .toUpperCase();
    runProfileMorph('to-profile', () => setActiveTab('profile'), {
      avatarUrl: profile?.avatarUrl || '',
      fallbackLetter: letter,
    });
  };

  const handleLeaveProfile = (nextTab) => {
    const dest = nextTab || previousTab || 'home';
    const letter = (profile?.displayName || user?.name || user?.username || 'R')
      .charAt(0)
      .toUpperCase();
    runProfileMorph('from-profile', () => setActiveTab(dest), {
      avatarUrl: profile?.avatarUrl || '',
      fallbackLetter: letter,
    });
  };

  useEffect(() => {
    savePreferences(preferences);
    applyTheme(preferences.theme);
  }, [preferences]);

  const handleUpdatePreferences = (next) => {
    setPreferences(next);
  };

  const handleResetPreferences = () => {
    setPreferences(DEFAULT_PREFS);
  };

  const handleResetAlertHistory = () => {
    setAlertState((prev) => ({
      ...prev,
      readIds: [],
      unreadOverrideIds: [],
    }));
  };

  useEffect(() => {
    saveAlertState(alertState);
  }, [alertState]);

  const notifications = useMemo(
    () => deriveNotifications(issues, alertState, preferences.alerts),
    [issues, alertState, preferences.alerts]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const handleMarkAlertRead = (alertId) => {
    setAlertState((prev) => ({
      ...prev,
      readIds: prev.readIds.includes(alertId) ? prev.readIds : [...prev.readIds, alertId],
      unreadOverrideIds: prev.unreadOverrideIds.filter((id) => id !== alertId),
    }));
  };

  const handleToggleAlertRead = (alertId) => {
    const target = notifications.find((n) => n.id === alertId);
    if (!target) return;
    if (target.unread) {
      handleMarkAlertRead(alertId);
    } else {
      setAlertState((prev) => ({
        ...prev,
        readIds: prev.readIds.filter((id) => id !== alertId),
        unreadOverrideIds: prev.unreadOverrideIds.includes(alertId)
          ? prev.unreadOverrideIds
          : [...prev.unreadOverrideIds, alertId],
      }));
    }
  };

  const handleMarkAllAlertsRead = () => {
    setAlertState((prev) => ({
      ...prev,
      readIds: Array.from(new Set([...prev.readIds, ...notifications.map((n) => n.id)])),
      unreadOverrideIds: [],
    }));
  };

  const handleDismissAlert = (alertId) => {
    setAlertState((prev) => ({
      ...prev,
      dismissedIds: prev.dismissedIds.includes(alertId)
        ? prev.dismissedIds
        : [...prev.dismissedIds, alertId],
    }));
  };

  const handleRestoreAlerts = () => {
    setAlertState((prev) => ({ ...prev, dismissedIds: [] }));
  };

  if (!user) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  if (user.role === 'admin') {
    return (
      <AuthorityDashboard
        user={user}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#ECEAE2]">
      <div className="min-h-screen w-full bg-[#ECEAE2] flex flex-col md:flex-row">
        <SidebarNav
          activeTab={activeTab}
          onTabChange={handleTabChange}
          unreadCount={unreadCount}
          user={user}
          onLogout={handleLogout}
        avatarUrl={profile?.avatarUrl || ''}
        displayName={profile?.displayName || ''}
        onOpenProfile={handleOpenProfile}
        isProfileActive={activeTab === 'profile'}
        />

        <main className="flex-1 min-w-0 relative">
          {toast && (
            <div className="fixed top-5 right-5 z-[80] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4A3B31] text-[#FAF9F6] text-xs font-extrabold shadow-lg">
              <CheckCircle2 className="w-4 h-4 text-[#8ED08B]" />
              <span>{toast}</span>
            </div>
          )}

          {offlineBanner && (
            <div className="mx-5 sm:mx-7 mt-4 px-3.5 py-2 rounded-xl bg-[#FAF9F6] border border-[#D8D1C2] text-[11px] font-bold text-[#6B5F53] flex items-center justify-between gap-2">
              <span>
                Backend offline — previewing in local demo mode as {user.name}.
              </span>
              <button
                type="button"
                onClick={() => setOfflineBanner(false)}
                className="text-[#85715C] hover:text-[#3F3128] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'home' ? (
            <CitizenHome
              issues={issues}
              onReportClick={() => handleTabChange('report')}
              onCategoryReport={handleCategoryReport}
              onIssueClick={(issue) => setSelectedIssueId(issue.id)}
              onNavigate={handleTabChange}
            />
          ) : activeTab === 'report' ? (
            <ReportForm
              initialCategory={reportCategory}
              existingIssues={issues}
              user={user}
              onSubmitted={handleIssueCreated}
              onSupportDuplicate={handleSupportDuplicate}
              onRequireLogin={handleLogout}
            />
          ) : activeTab === 'my-reports' ? (
            <MyReports
              issues={issues}
              user={user}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
              onNewReport={() => handleTabChange('report')}
              onDeleteLocal={handleDeleteLocal}
            />
          ) : activeTab === 'map' ? (
            <CityMap
              issues={issues}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
              onNewReport={() => handleTabChange('report')}
              defaultMapTone={preferences.defaultMapTone}
            />
          ) : activeTab === 'notifications' ? (
            <Notifications
              notifications={notifications}
              issues={issues}
              user={user}
              dismissedCount={alertState.dismissedIds.length}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
              onMarkRead={handleMarkAlertRead}
              onToggleRead={handleToggleAlertRead}
              onMarkAllRead={handleMarkAllAlertsRead}
              onDismiss={handleDismissAlert}
              onRestoreDismissed={handleRestoreAlerts}
              onConfirmResolved={handleConfirmResolved}
              onRequireLogin={handleLogout}
              onOpenSettings={() => handleTabChange('settings')}
            />
          ) : activeTab === 'profile' ? (
            <Profile
              user={user}
              profile={profile}
              issues={issues}
              preferences={preferences}
              isMyIssue={isMyIssue}
              onSaveProfile={handleSaveProfile}
              onUpdateWard={(ward) =>
                handleUpdatePreferences({ ...preferences, defaultWard: ward })
              }
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
              onNewReport={() => handleLeaveProfile('report')}
              onOpenSettings={() => handleLeaveProfile('settings')}
              onOpenCityMap={() => handleLeaveProfile('map')}
              onBack={() => handleLeaveProfile(previousTab)}
              onRequireLogin={handleLogout}
              onLogout={handleLogout}
            />
          ) : activeTab === 'settings' ? (
            <Settings
              user={user}
              preferences={preferences}
              dismissedCount={alertState.dismissedIds.length}
              readHistoryCount={
                alertState.readIds.length + alertState.unreadOverrideIds.length
              }
              onUpdatePreferences={handleUpdatePreferences}
              onResetPreferences={handleResetPreferences}
              onRestoreDismissed={handleRestoreAlerts}
              onResetAlertHistory={handleResetAlertHistory}
              onRequireLogin={handleLogout}
              onLogout={handleLogout}
            />
          ) : (
            <div className="px-5 sm:px-7 py-6 pb-24 md:pb-8 max-w-2xl">
              <h1 className="font-display text-2xl font-extrabold text-[#2E261F] capitalize">
                {activeTab}
              </h1>
              <div className="mt-4 bg-[#FAF9F6] rounded-[24px] p-6 border border-[#E6E1D6]">
                <p className="text-sm text-[#6B5F53]">
                  Next up — {activeTab} view!
                </p>
              </div>
            </div>
          )}
        </main>

        <AlertsCurtain
        isOpen={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        triggerRef={alertsTriggerRef}
        notifications={notifications}
        issues={issues}
        user={user}
        dismissedCount={alertState.dismissedIds.length}
        onSelectIssue={(issue) => {
          setAlertsOpen(false);
          setSelectedIssueId(issue.id);
        }}
        onMarkRead={handleMarkAlertRead}
        onToggleRead={handleToggleAlertRead}
        onMarkAllRead={handleMarkAllAlertsRead}
        onDismiss={handleDismissAlert}
        onRestoreDismissed={handleRestoreAlerts}
        onConfirmResolved={handleConfirmResolved}
        onRequireLogin={() => {
          setAlertsOpen(false);
          handleLogout();
        }}
        onOpenSettings={() => {
          setAlertsOpen(false);
          handleTabChange('settings');
        }}
      />

      <ReportDrawer
          issue={selectedIssue}
          user={user}
          onClose={() => setSelectedIssueId(null)}
          onSupport={handleSupportIssue}
          onConfirmResolved={handleConfirmResolved}
          onReopen={handleReopen}
          onRequireLogin={handleLogout}
        />
      </div>
    </div>
  );
}
