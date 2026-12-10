import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, LogOut, Moon, RefreshCw, Sun } from 'lucide-react';
import { formatMins, formatRelativeSync } from '../utils/attendanceFormatters.js';
import { apiFetch, getServerBaseUrl, setServerBaseUrl } from '../utils/apiUrl.js';

export default function SettingsScreen({
  config,
  meta,
  data,
  theme,
  onToggleTheme,
  onSyncNow,
  onChangeInterval,
  onOpenOAuthModal,
  onDisconnectZoho,
  onPolicySaved,
}) {
  const policy = config?.policy || data?.policy || {
    requiredDailyHours: 8,
    expectedOfficeHours: 9,
    weeklyTargetHours: 40,
    shiftStartTime: '09:00',
    lateGraceMinutes: 15,
  };

  const [requiredDailyHours, setRequiredDailyHours] = useState(policy.requiredDailyHours);
  const [expectedOfficeHours, setExpectedOfficeHours] = useState(policy.expectedOfficeHours);
  const [weeklyTargetHours, setWeeklyTargetHours] = useState(policy.weeklyTargetHours);
  const [shiftStartTime, setShiftStartTime] = useState(policy.shiftStartTime);
  const [lateGraceMinutes, setLateGraceMinutes] = useState(policy.lateGraceMinutes);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [serverUrlInput, setServerUrlInput] = useState(() => getServerBaseUrl());

  useEffect(() => {
    setRequiredDailyHours(policy.requiredDailyHours);
    setExpectedOfficeHours(policy.expectedOfficeHours);
    setWeeklyTargetHours(policy.weeklyTargetHours);
    setShiftStartTime(policy.shiftStartTime);
    setLateGraceMinutes(policy.lateGraceMinutes);
  }, [
    policy.requiredDailyHours,
    policy.expectedOfficeHours,
    policy.weeklyTargetHours,
    policy.shiftStartTime,
    policy.lateGraceMinutes,
  ]);

  const isConnected = meta?.source === 'live' && !meta?.requiresSetup;
  const connectedUser = meta?.connectedUser || config?.signedInUser;
  const tokenHealth = meta?.tokenHealth || config?.tokenHealth;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  async function handleSavePolicy(e) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await apiFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          policy: {
            requiredDailyHours: Number(requiredDailyHours),
            expectedOfficeHours: Number(expectedOfficeHours),
            weeklyTargetHours: Number(weeklyTargetHours),
            shiftStartTime,
            lateGraceMinutes: Number(lateGraceMinutes),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save policy');
      setNotice({ type: 'ok', text: 'Working hours policy updated and recalculated.' });
      onPolicySaved(json.config, json.dashboard);
    } catch (err) {
      setNotice({ type: 'err', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Card 1: Zoho People Integration */}
      <section className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Zoho People Integration</h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              Live OAuth2 connection &amp; automatic token renewal
            </p>
          </div>
          <span className={`status-pill ${isConnected ? 'present' : 'warning'}`}>
            <span className={`dot ${isConnected ? 'green' : 'amber'}`} />
            {isConnected ? 'Connected' : 'Not Connected'}
          </span>
        </div>

        <div className="grid-2" style={{ marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>Employee Email</div>
            <div className="mono wrap-anywhere" style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {connectedUser?.email || config?.employeeEmail || '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>Employee ID</div>
            <div className="mono wrap-anywhere" style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {connectedUser?.empId || '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>Department</div>
            <div className="wrap-anywhere" style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {connectedUser?.department || '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>Designation</div>
            <div className="wrap-anywhere" style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {connectedUser?.designation || '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>Zoho Data Center</div>
            <div className="mono wrap-anywhere" style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              zoho.{config?.dc || 'com'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>Last Synchronization</div>
            <div className="mono wrap-anywhere" style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {formatRelativeSync(meta?.lastSyncedAt)}
            </div>
          </div>
        </div>

        {tokenHealth?.hasRefreshToken && (
          <div
            className={`alert-banner ${tokenHealth.requiresReauth ? 'error' : 'success'}`}
            style={{ marginBottom: 16 }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5 }}>
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Token Auto-Renewal:</strong>{' '}
                {tokenHealth.requiresReauth
                  ? `Re-authorization required (${tokenHealth.tokenError})`
                  : tokenHealth.accessTokenValid
                    ? `Active • Access token auto-renews ~5m before expiry (${tokenHealth.accessTokenMinutesLeft}m left) • Refresh token permanent`
                    : 'Refresh token active • Access token will auto-renew on next sync'}
              </span>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onSyncNow}
            disabled={meta?.isSyncing || meta?.requiresSetup}
          >
            <RefreshCw size={14} className={meta?.isSyncing ? 'spin' : ''} />
            Sync Now
          </button>
          <button type="button" className="btn btn-secondary" onClick={onOpenOAuthModal}>
            <KeyRound size={14} />
            OAuth Connection Settings
          </button>
          {isConnected && onDisconnectZoho && (
            <button type="button" className="btn btn-secondary" onClick={onDisconnectZoho}>
              <LogOut size={14} />
              Disconnect
            </button>
          )}
        </div>
      </section>

      {/* Card 2: Working Hours Policy */}
      <section className="card">
        <div style={{ marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Working Hours Policy</h2>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
            Configurable daily, office, and weekly 40h compliance rules (Monday – Friday)
          </p>
        </div>

        <form onSubmit={handleSavePolicy}>
          <div className="grid-3" style={{ marginBottom: 16 }}>
            <div className="field">
              <label htmlFor="set-daily">Daily Target (hrs)</label>
              <input
                id="set-daily"
                className="input mono"
                type="number"
                min="1"
                max="16"
                step="0.5"
                value={requiredDailyHours}
                onChange={(e) => setRequiredDailyHours(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="set-office">Office Duration (hrs)</label>
              <input
                id="set-office"
                className="input mono"
                type="number"
                min="1"
                max="18"
                step="0.5"
                value={expectedOfficeHours}
                onChange={(e) => setExpectedOfficeHours(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="set-weekly">Weekly Target (hrs)</label>
              <input
                id="set-weekly"
                className="input mono"
                type="number"
                min="1"
                max="80"
                step="1"
                value={weeklyTargetHours}
                onChange={(e) => setWeeklyTargetHours(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="set-shift">Shift Start Time</label>
              <input
                id="set-shift"
                className="input mono"
                type="time"
                value={shiftStartTime}
                onChange={(e) => setShiftStartTime(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="set-grace">Late Grace (minutes)</label>
              <input
                id="set-grace"
                className="input mono"
                type="number"
                min="0"
                max="180"
                value={lateGraceMinutes}
                onChange={(e) => setLateGraceMinutes(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Exemption Threshold</label>
              <div className="input mono" style={{ display: 'flex', alignItems: 'center', color: 'var(--warning-dot)', fontWeight: 600 }}>
                {formatMins((Number(requiredDailyHours) - 1.5) * 60)}
              </div>
            </div>
          </div>

          {notice && (
            <div className={`alert-banner ${notice.type === 'ok' ? 'success' : 'error'}`}>
              <span>{notice.text}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save Policy Rules'}
          </button>
        </form>
      </section>

      {/* Card 3: Preferences */}
      <section className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 600 }}>Preferences</h2>
        <div className="grid-3">
          <div className="field">
            <label>Appearance</label>
            <button type="button" className="btn btn-secondary" onClick={onToggleTheme}>
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            </button>
          </div>

          <div className="field">
            <label htmlFor="pref-sync">Auto Synchronization Interval</label>
            <select
              id="pref-sync"
              className="select"
              value={Number(config?.autoSyncIntervalMinutes ?? 5)}
              onChange={(e) => onChangeInterval(Number(e.target.value))}
            >
              <option value={1}>Every 1 minute</option>
              <option value={5}>Every 5 minutes</option>
              <option value={15}>Every 15 minutes</option>
              <option value={30}>Every 30 minutes</option>
              <option value={0}>Manual only</option>
            </select>
          </div>

          <div className="field">
            <label>Browser Timezone</label>
            <div className="input mono" style={{ display: 'flex', alignItems: 'center' }}>
              {timezone}
            </div>
          </div>

          <div className="field full" style={{ marginTop: 6 }}>
            <label htmlFor="pref-server-url">
              Mobile App Backend URL (for Android / iOS app — leave blank on web)
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <input
                id="pref-server-url"
                className="input mono"
                style={{ flex: '1 1 200px', minWidth: 0 }}
                type="url"
                placeholder="https://your-smart-attendance-url"
                value={serverUrlInput}
                onChange={(e) => setServerUrlInput(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setServerBaseUrl(serverUrlInput);
                  window.location.reload();
                }}
              >
                Save Server URL
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
