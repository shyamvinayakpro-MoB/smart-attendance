import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  LayoutDashboard,
  LayoutGrid,
  Users,
} from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import TopBar from './components/TopBar.jsx';
import EmptyZohoState from './components/EmptyZohoState.jsx';
import OverviewScreen from './components/OverviewScreen.jsx';
import MySpaceDashboardScreen from './components/MySpaceDashboardScreen.jsx';
import MyAttendanceScreen from './components/MyAttendanceScreen.jsx';
import TimelineScreen from './components/TimelineScreen.jsx';
import WeeklyAnalyticsScreen from './components/WeeklyAnalyticsScreen.jsx';
import MonthlyCalendarScreen from './components/MonthlyCalendarScreen.jsx';
import LeaveHolidaysScreen from './components/LeaveHolidaysScreen.jsx';
import TeamPerformanceScreen from './components/TeamPerformanceScreen.jsx';
import ReportsScreen from './components/ReportsScreen.jsx';
import SettingsScreen from './components/SettingsScreen.jsx';
import ZohoConnectModal from './components/ZohoConnectModal.jsx';
import LockScreen from './components/LockScreen.jsx';
import { formatLongDate, formatShortHumanDate } from './utils/attendanceFormatters.js';
import { apiFetch, getServerBaseUrl, isNativeCapacitor } from './utils/apiUrl.js';

const SCREEN_META = {
  overview: 'My Space · Overview',
  dashboard: 'My Space · Dashboard',
  calendar: 'My Space · Calendar',
  attendance: 'My Attendance',
  timeline: 'Attendance Timeline',
  weekly: 'Weekly Analytics',
  leaves: 'Leave & Holidays',
  team: 'Team',
  organization: 'Organization',
  reports: 'Reports',
  settings: 'Settings',
};

function shiftIsoDate(iso, deltaDays) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('sa-theme') || 'light');
  const [activeScreen, setActiveScreen] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [payload, setPayload] = useState(null);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState(null);
  const [connectedToast, setConnectedToast] = useState(false);

  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [selectedWeekIndex, setSelectedWeekIndex] = useState(0);
  const [timelineDate, setTimelineDate] = useState('');
  const [oauthModalOpen, setOauthModalOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('sa-theme', theme);
  }, [theme]);

  const loadData = useCallback(async () => {
    try {
      if (isNativeCapacitor() && !getServerBaseUrl()) {
        setPayload(null);
        setConfig(null);
        setError(null);
        setLoading(false);
        return;
      }

      const authRes = await apiFetch('/api/auth/status');
      if (authRes.ok) {
        const authJson = await authRes.json();
        if (authJson.authEnabled && !authJson.authenticated) {
          setAuthRequired(true);
          setLoading(false);
          return;
        }
      }
      setAuthRequired(false);

      const [attRes, cfgRes] = await Promise.all([
        apiFetch('/api/attendance'),
        apiFetch('/api/config'),
      ]);
      if (attRes.status === 401) {
        setAuthRequired(true);
        setLoading(false);
        return;
      }
      if (!attRes.ok) throw new Error('Failed to load attendance telemetry');
      const attJson = await attRes.json();
      const cfgJson = cfgRes.ok ? await cfgRes.json() : null;

      setPayload(attJson);
      if (cfgJson) setConfig(cfgJson);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('zoho') === 'connected') {
      setConnectedToast(true);
      window.history.replaceState({}, '', '/');
    }
    loadData();

    const pollId = setInterval(() => {
      if (isNativeCapacitor() && !getServerBaseUrl()) return;
      apiFetch('/api/attendance')
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json) setPayload(json);
        })
        .catch(() => {});
    }, 30000);
    return () => clearInterval(pollId);
  }, [loadData]);

  const data = payload?.data || null;
  const meta = payload?.meta || null;
  const employees = data?.employees || [];
  const weeks = data?.weeks || [];

  useEffect(() => {
    if (employees.length > 0 && !employees.some((e) => e.empId === selectedEmpId)) {
      setSelectedEmpId(employees[0].empId);
    }
  }, [employees, selectedEmpId]);

  useEffect(() => {
    if (data?.anchorDate && !timelineDate) {
      setTimelineDate(data.anchorDate);
    }
  }, [data?.anchorDate, timelineDate]);

  const activeEmployee = useMemo(
    () => employees.find((e) => e.empId === selectedEmpId) || employees[0] || null,
    [employees, selectedEmpId]
  );

  const activeWeek = weeks[selectedWeekIndex] || weeks[0] || null;
  const activeEmployeeWeek = useMemo(() => {
    if (!activeWeek || !activeEmployee) return null;
    return (
      activeWeek.employees.find((e) => e.empId === activeEmployee.empId) ||
      activeWeek.employees[0] ||
      null
    );
  }, [activeWeek, activeEmployee]);

  async function handleSyncNow() {
    setPayload((prev) =>
      prev ? { ...prev, meta: { ...prev.meta, isSyncing: true } } : prev
    );
    try {
      const res = await apiFetch('/api/attendance/sync', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Sync failed');
      setPayload(json);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleChangeInterval(minutes) {
    try {
      const res = await apiFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoSyncIntervalMinutes: minutes }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update interval');
      setConfig(json.config);
      setPayload(json.dashboard);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDisconnectZoho() {
    try {
      const res = await apiFetch('/api/config/clear', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to disconnect Zoho');
      setConfig(json.config);
      setPayload(json.dashboard);
      setSelectedEmpId('');
      setTimelineDate('');
      setConnectedToast(false);
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleInspectDate(dateIso) {
    setTimelineDate(dateIso);
    setActiveScreen('timeline');
  }

  // Contextual header subtitle & stepper
  const effectiveDate = timelineDate || data?.anchorDate || '';
  let headerSubtitle = '';
  let stepperLabel = null;
  let onPrevStep = null;
  let onNextStep = null;

  if (activeScreen === 'overview') {
    headerSubtitle = formatLongDate(data?.anchorDate);
  } else if (activeScreen === 'dashboard') {
    headerSubtitle = 'Zoho Home Widgets, Leaves, Holidays & Approvals';
  } else if (activeScreen === 'timeline') {
    headerSubtitle = formatLongDate(effectiveDate);
    stepperLabel = formatShortHumanDate(effectiveDate);
    onPrevStep = () => setTimelineDate(shiftIsoDate(effectiveDate, -1));
    onNextStep = () => setTimelineDate(shiftIsoDate(effectiveDate, 1));
  } else if (activeScreen === 'weekly' || activeScreen === 'reports') {
    headerSubtitle = activeWeek ? `${activeWeek.label}` : '';
    stepperLabel = activeWeek ? `Week ${activeWeek.isoWeek}` : null;
    onPrevStep = () => setSelectedWeekIndex((i) => Math.min(weeks.length - 1, i + 1));
    onNextStep = () => setSelectedWeekIndex((i) => Math.max(0, i - 1));
  } else if (activeScreen === 'calendar') {
    headerSubtitle = activeEmployee?.monthlyStats?.monthLabel || '';
  } else if (activeScreen === 'leaves') {
    headerSubtitle = 'Leave Tracker, Balances & Holidays';
  } else if (activeScreen === 'team') {
    headerSubtitle = 'Department Roster, Profile, Birthdays & New Hires';
  } else if (activeScreen === 'organization') {
    headerSubtitle = 'Announcements, Departments, Holidays & Performance';
  } else if (activeScreen === 'settings') {
    headerSubtitle = 'Zoho People & Policy';
  }

  const needsMobileServer = isNativeCapacitor() && !getServerBaseUrl();
  const isDisconnected = needsMobileServer || !data || Boolean(meta?.requiresSetup);
  const modalConfig = useMemo(
    () =>
      config
        ? { ...config, tokenHealth: meta?.tokenHealth || config.tokenHealth }
        : config,
    [config, meta?.tokenHealth]
  );

  if (authRequired) {
    return (
      <LockScreen
        onUnlocked={() => {
          setLoading(true);
          loadData();
        }}
      />
    );
  }

  return (
    <div className="layout-shell">
      <Sidebar
        activeScreen={activeScreen}
        onNavigate={setActiveScreen}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        meta={meta}
      />

      <div className="main-area">
        <TopBar
          title={SCREEN_META[activeScreen] || 'Overview'}
          subtitle={headerSubtitle}
          stepperLabel={stepperLabel}
          onPrevStep={onPrevStep}
          onNextStep={onNextStep}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          meta={meta}
          connectedUser={meta?.connectedUser || config?.signedInUser}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onSyncNow={handleSyncNow}
          onOpenProfile={() => setActiveScreen('settings')}
        />

        <main className="page-content">
          {connectedToast && (
            <div className="alert-banner success">
              <span>
                <strong>Connected to Zoho People!</strong> Authorized via OAuth and fetched live attendance records.
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ height: 28, fontSize: 12 }}
                onClick={() => setConnectedToast(false)}
              >
                Dismiss
              </button>
            </div>
          )}

          {(error || meta?.lastError) && (
            <div className="alert-banner error" role="alert">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertCircle size={16} />
                <span>
                  <strong>Zoho Sync Notice:</strong> {error || meta.lastError}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ height: 28, fontSize: 12 }}
                onClick={() => setOauthModalOpen(true)}
              >
                OAuth Settings
              </button>
            </div>
          )}

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="skeleton" style={{ height: 220 }} />
              <div className="grid-2-asym">
                <div className="skeleton" style={{ height: 240 }} />
                <div className="skeleton" style={{ height: 240 }} />
              </div>
            </div>
          ) : isDisconnected && activeScreen !== 'settings' ? (
            <EmptyZohoState
              needsMobileServer={needsMobileServer}
              onServerSaved={() => {
                setLoading(true);
                loadData();
              }}
              onOpenConnect={() => setOauthModalOpen(true)}
            />
          ) : (
            <>
              {activeScreen !== 'settings' && (
                <div className="zoho-nav-strip" role="navigation" aria-label="Zoho workspace sections">
                  <div className="zoho-space-tabs">
                    <button
                      type="button"
                      className={`zoho-space-tab ${activeScreen !== 'team' && activeScreen !== 'organization' ? 'active' : ''}`}
                      onClick={() => setActiveScreen('overview')}
                    >
                      My Space
                    </button>
                    <button
                      type="button"
                      className={`zoho-space-tab ${activeScreen === 'team' ? 'active' : ''}`}
                      onClick={() => setActiveScreen('team')}
                    >
                      Team
                    </button>
                    <button
                      type="button"
                      className={`zoho-space-tab ${activeScreen === 'organization' ? 'active' : ''}`}
                      onClick={() => setActiveScreen('organization')}
                    >
                      Organization
                    </button>
                  </div>

                  {activeScreen !== 'team' && activeScreen !== 'organization' && (
                    <div className="zoho-sub-tabs">
                      {[
                        { id: 'overview', label: 'Overview' },
                        { id: 'dashboard', label: 'Dashboard' },
                        { id: 'calendar', label: 'Calendar' },
                        { id: 'attendance', label: 'Attendance' },
                        { id: 'timeline', label: 'Timeline' },
                        { id: 'weekly', label: 'Weekly' },
                        { id: 'leaves', label: 'Leave Tracker' },
                        { id: 'reports', label: 'Reports' },
                      ].map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`zoho-sub-tab ${activeScreen === t.id ? 'active' : ''}`}
                          onClick={() => setActiveScreen(t.id)}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeScreen === 'overview' && (
                <OverviewScreen
                  data={data}
                  activeEmployee={activeEmployee}
                  activeWeek={activeWeek}
                  activeEmployeeWeek={activeEmployeeWeek}
                  onNavigate={setActiveScreen}
                  onInspectDate={handleInspectDate}
                />
              )}

              {activeScreen === 'dashboard' && (
                <MySpaceDashboardScreen
                  data={data}
                  activeEmployee={activeEmployee}
                  activeEmployeeWeek={activeEmployeeWeek}
                  peopleHub={data?.peopleHub}
                  onNavigate={setActiveScreen}
                  onOpenOAuthModal={() => setOauthModalOpen(true)}
                />
              )}

              {activeScreen === 'attendance' && (
                <MyAttendanceScreen
                  data={data}
                  activeEmployee={activeEmployee}
                  onInspectDate={handleInspectDate}
                />
              )}

              {activeScreen === 'timeline' && (
                <TimelineScreen
                  activeEmployee={activeEmployee}
                  selectedDate={effectiveDate}
                  onChangeDate={setTimelineDate}
                />
              )}

              {activeScreen === 'weekly' && (
                <WeeklyAnalyticsScreen
                  data={data}
                  activeWeek={activeWeek}
                  activeEmployeeWeek={activeEmployeeWeek}
                  onInspectDate={handleInspectDate}
                />
              )}

              {activeScreen === 'calendar' && (
                <MonthlyCalendarScreen
                  data={data}
                  activeEmployee={activeEmployee}
                  onInspectDate={handleInspectDate}
                />
              )}

              {activeScreen === 'leaves' && (
                <LeaveHolidaysScreen peopleHub={data?.peopleHub} />
              )}

              {activeScreen === 'team' && (
                <TeamPerformanceScreen
                  peopleHub={data?.peopleHub}
                  sectionMode="team"
                  onOpenOAuthModal={() => setOauthModalOpen(true)}
                />
              )}

              {activeScreen === 'organization' && (
                <TeamPerformanceScreen
                  peopleHub={data?.peopleHub}
                  sectionMode="organization"
                  onOpenOAuthModal={() => setOauthModalOpen(true)}
                />
              )}

              {activeScreen === 'reports' && (
                <ReportsScreen
                  data={data}
                  activeEmployee={activeEmployee}
                  activeWeek={activeWeek}
                  activeEmployeeWeek={activeEmployeeWeek}
                />
              )}

              {activeScreen === 'settings' && (
                <SettingsScreen
                  config={config}
                  meta={meta}
                  data={data}
                  theme={theme}
                  onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  onSyncNow={handleSyncNow}
                  onChangeInterval={handleChangeInterval}
                  onOpenOAuthModal={() => setOauthModalOpen(true)}
                  onDisconnectZoho={handleDisconnectZoho}
                  onPolicySaved={(nextCfg, nextDash) => {
                    if (nextCfg) setConfig(nextCfg);
                    if (nextDash) setPayload(nextDash);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ZohoConnectModal
        isOpen={oauthModalOpen}
        config={modalConfig}
        onClose={() => setOauthModalOpen(false)}
        onSaved={(nextCfg, nextDash) => {
          if (nextCfg) setConfig(nextCfg);
          if (nextDash) setPayload(nextDash);
          if (nextDash?.data) {
            setError(null);
            setConnectedToast(true);
            setOauthModalOpen(false);
          } else if (nextDash?.meta?.requiresSetup) {
            setSelectedEmpId('');
            setTimelineDate('');
            setConnectedToast(false);
          }
        }}
      />

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {[
          { id: 'overview', label: 'Overview', icon: LayoutGrid },
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'calendar', label: 'Calendar', icon: Calendar },
          { id: 'team', label: 'Team', icon: Users },
          { id: 'organization', label: 'Org', icon: Building2 },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-bottom-btn ${activeScreen === item.id ? 'active' : ''}`}
              onClick={() => setActiveScreen(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
