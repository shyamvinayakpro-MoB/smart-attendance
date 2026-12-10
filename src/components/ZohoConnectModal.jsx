import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, Sliders, X } from 'lucide-react';
import { apiFetch } from '../utils/apiUrl.js';

export default function ZohoConnectModal({ isOpen, config, onClose, onSaved }) {
  const wasOpenRef = useRef(false);
  const [tab, setTab] = useState('zoho'); // zoho | policy
  const [dc, setDc] = useState('com');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [refreshToken, setRefreshToken] = useState('');
  const [grantToken, setGrantToken] = useState('');
  const [employeeEmail, setEmployeeEmail] = useState('');

  // Policy rules
  const [requiredDailyHours, setRequiredDailyHours] = useState(8);
  const [expectedOfficeHours, setExpectedOfficeHours] = useState(9);
  const [weeklyTargetHours, setWeeklyTargetHours] = useState(40);
  const [shiftStartTime, setShiftStartTime] = useState('09:00');
  const [lateGraceMinutes, setLateGraceMinutes] = useState(15);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    // Initialize form fields only once when transitioning closed -> open so background polling never wipes typed inputs.
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    setDc(config?.dc || 'com');
    setClientId(config?.clientId || '');
    setEmployeeEmail(config?.employeeEmail || '');
    setClientSecret('');
    setRefreshToken('');
    setGrantToken('');
    setRequiredDailyHours(config?.policy?.requiredDailyHours ?? 8);
    setExpectedOfficeHours(config?.policy?.expectedOfficeHours ?? 9);
    setWeeklyTargetHours(config?.policy?.weeklyTargetHours ?? 40);
    setShiftStartTime(config?.policy?.shiftStartTime ?? '09:00');
    setLateGraceMinutes(config?.policy?.lateGraceMinutes ?? 15);
    setFeedback(null);
  }, [isOpen, config]);

  if (!isOpen) return null;

  async function handleSaveAll() {
    if (clientId.includes('@')) {
      setFeedback({
        type: 'error',
        text: 'Client ID cannot be an email address. Enter your OAuth Client ID (starts with "1000.").',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dc,
          clientId,
          clientSecret,
          refreshToken,
          employeeEmail,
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
      if (!res.ok) throw new Error(json.error || 'Failed to save settings');
      onSaved(json.config, json.dashboard);
      if (json.dashboard?.meta?.lastError) {
        setFeedback({ type: 'error', text: json.dashboard.meta.lastError });
      } else if (json.dashboard?.data) {
        setFeedback({ type: 'ok', text: 'Settings saved and synced live with Zoho.' });
      } else {
        setFeedback({ type: 'ok', text: 'Saved. Complete OAuth or enter a Refresh Token to sync data.' });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleExchangeGrant() {
    const cleanClientId = clientId.trim();
    const cleanSecret = clientSecret.trim();
    const cleanGrant = grantToken.trim();
    if (!cleanClientId) {
      setFeedback({
        type: 'error',
        text: 'Enter your Zoho Client ID (starts with "1000.") first.',
      });
      return;
    }
    if (cleanClientId.includes('@')) {
      setFeedback({
        type: 'error',
        text: 'Client ID cannot be an email address. Paste the "1000.XXXX..." Client ID from Zoho API Console.',
      });
      return;
    }
    if (!cleanSecret && !config?.hasClientSecret) {
      setFeedback({
        type: 'error',
        text: 'Enter your Zoho Client Secret first.',
      });
      return;
    }
    if (!cleanGrant) {
      setFeedback({
        type: 'error',
        text: refreshToken.trim()
          ? 'You entered a Refresh Token above — click "Save & Sync" below to connect directly, or paste a Self-Client Grant Token here.'
          : 'Paste the Self-Client Grant Token from Zoho API Console (Generate Code tab).',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/zoho/exchange-grant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dc,
          clientId: cleanClientId,
          clientSecret: cleanSecret,
          grantToken: cleanGrant,
          employeeEmail: employeeEmail.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to exchange Zoho grant token');
      setGrantToken('');
      onSaved(json.config, json.dashboard);
      if (json.dashboard?.meta?.lastError) {
        setFeedback({ type: 'error', text: json.dashboard.meta.lastError });
      } else {
        setFeedback({
          type: 'ok',
          text: 'Authorized! Refresh token saved and live Zoho attendance fetched.',
        });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleOAuthStart() {
    if (!clientId.trim()) {
      setFeedback({
        type: 'error',
        text: 'Enter your Zoho Client ID (starts with "1000.") first.',
      });
      return;
    }
    if (clientId.includes('@')) {
      setFeedback({
        type: 'error',
        text: 'Client ID cannot be an email address. Enter your OAuth Client ID (starts with "1000.").',
      });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const saveRes = await apiFetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dc, clientId, clientSecret, employeeEmail }),
      });
      const saveJson = await saveRes.json();
      if (!saveRes.ok) throw new Error(saveJson.error || 'Failed to save OAuth client');

      const res = await apiFetch(
        `/api/zoho/oauth/start?dc=${encodeURIComponent(dc)}&clientId=${encodeURIComponent(clientId)}`
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not start Zoho OAuth');
      window.location.href = json.authorizeUrl;
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
      setBusy(false);
    }
  }

  async function handleDisconnect() {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiFetch('/api/config/clear', { method: 'POST' });
      const json = await res.json();
      setDc('com');
      setClientId('');
      setEmployeeEmail('');
      setClientSecret('');
      setRefreshToken('');
      setGrantToken('');
      onSaved(json.config, json.dashboard);
      setFeedback({ type: 'ok', text: 'Disconnected Zoho credentials.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Settings">
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <KeyRound size={19} color="var(--primary)" />
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
              Zoho Integration &amp; Attendance Policy
            </h2>
          </div>
          <button type="button" className="btn btn-secondary" style={{ padding: '6px 10px' }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="nav-tabs" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`nav-tab ${tab === 'zoho' ? 'active' : ''}`}
            onClick={() => setTab('zoho')}
          >
            <KeyRound size={14} /> Zoho OAuth2
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'policy' ? 'active' : ''}`}
            onClick={() => setTab('policy')}
          >
            <Sliders size={14} /> Working Hours Policy
          </button>
        </div>

        {tab === 'zoho' ? (
          <>
            {config?.tokenHealth?.hasRefreshToken && (
              <div
                className={`alert-banner ${config.tokenHealth.requiresReauth ? 'error' : 'success'}`}
                style={{ marginBottom: 14 }}
              >
                <div style={{ fontSize: 12.5 }}>
                  <strong>OAuth Token Auto-Renewal:</strong>{' '}
                  {config.tokenHealth.requiresReauth
                    ? `Refresh token rejected (${config.tokenHealth.tokenError}) — re-authorize below.`
                    : config.tokenHealth.accessTokenValid
                      ? `Active • Access token auto-renews ~5m before expiry (${config.tokenHealth.accessTokenMinutesLeft}m remaining) • Refresh token permanent.`
                      : 'Refresh token active • Access token will auto-renew on next sync.'}
                </div>
              </div>
            )}

            <p style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginTop: 0, lineHeight: 1.5 }}>
              In the{' '}
              <a href="https://api-console.zoho.com/" target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>
                Zoho API Console <ExternalLink size={12} />
              </a>
              , open your <strong>Self Client</strong> or <strong>Server-based App</strong> (Redirect URI:{' '}
              <code className="mono wrap-anywhere">
                {typeof window !== 'undefined' && window.location.origin.startsWith('http')
                  ? `${window.location.origin}/api/zoho/oauth/callback`
                  : config?.redirectUri}
              </code>) and use scopes:
            </p>
            <pre className="code-box mono">
              ZOHOPEOPLE.attendance.READ,ZOHOPEOPLE.leave.READ,ZOHOPEOPLE.forms.READ,ZOHOPEOPLE.performance.READ,ZOHOPEOPLE.announcement.ALL,ZOHOPEOPLE.dashboard.ALL,AaaServer.profile.READ
            </pre>

            <div className="form-grid" style={{ marginTop: 14 }}>
              <div className="field">
                <label htmlFor="zoho-dc">Zoho Data Center</label>
                <select id="zoho-dc" className="select" value={dc} onChange={(e) => setDc(e.target.value)}>
                  <option value="com">US (zoho.com)</option>
                  <option value="in">India (zoho.in)</option>
                  <option value="eu">Europe (zoho.eu)</option>
                  <option value="com.au">Australia (zoho.com.au)</option>
                  <option value="jp">Japan (zoho.jp)</option>
                  <option value="ca">Canada (zoho.ca)</option>
                  <option value="sa">Saudi Arabia (zoho.sa)</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="zoho-emp-email">Employee Email (optional for Admin)</label>
                <input
                  id="zoho-emp-email"
                  className="input"
                  type="email"
                  placeholder="you@company.com"
                  value={employeeEmail}
                  onChange={(e) => setEmployeeEmail(e.target.value)}
                />
              </div>

              <div className="field full">
                <label htmlFor="zoho-client-id">Client ID (starts with 1000.)</label>
                <input
                  id="zoho-client-id"
                  className="input mono"
                  type="text"
                  placeholder="1000.XXXXXXXXXXXXXXXXXXXX"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="zoho-client-secret">
                  Client Secret {config?.hasClientSecret ? '(saved)' : ''}
                </label>
                <input
                  id="zoho-client-secret"
                  className="input"
                  type="password"
                  placeholder={config?.hasClientSecret ? '••••••••••••' : 'Paste Client Secret'}
                  value={clientSecret}
                  onChange={(e) => setClientSecret(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="zoho-refresh-token">
                  Refresh Token {config?.hasRefreshToken ? '(saved)' : '(optional)'}
                </label>
                <input
                  id="zoho-refresh-token"
                  className="input"
                  type="password"
                  placeholder={config?.hasRefreshToken ? '••••••••••••' : '1000.xxxx.xxxx'}
                  value={refreshToken}
                  onChange={(e) => setRefreshToken(e.target.value)}
                />
              </div>

              <div className="field full">
                <label htmlFor="zoho-grant-token">
                  Self-Client Grant Token (use this if your Zoho app is a <strong>Self Client</strong> — from the Generate Code tab)
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <input
                    id="zoho-grant-token"
                    className="input mono"
                    style={{ flex: '1 1 200px', minWidth: 0 }}
                    type="password"
                    placeholder="1000.xxxx.xxxx"
                    value={grantToken}
                    onChange={(e) => setGrantToken(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                    onClick={handleExchangeGrant}
                    disabled={busy}
                  >
                    {busy ? 'Exchanging…' : 'Exchange & Go Live'}
                  </button>
                </div>
                <span style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>
                  Note: Use <strong>Exchange &amp; Go Live</strong> for a Self Client. Only use <strong>Authorize via OAuth</strong> below if you created a Server-based App with Redirect URI <code className="mono wrap-anywhere">{typeof window !== 'undefined' && window.location.origin.startsWith('http') ? `${window.location.origin}/api/zoho/oauth/callback` : config?.redirectUri}</code>.
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pol-daily">Required Productive Hours / Day</label>
              <input
                id="pol-daily"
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
              <label htmlFor="pol-office">Expected Office Duration / Day (hrs)</label>
              <input
                id="pol-office"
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
              <label htmlFor="pol-weekly">Weekly Working Target (hrs)</label>
              <input
                id="pol-weekly"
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
              <label htmlFor="pol-shift">Shift Start Time (24h)</label>
              <input
                id="pol-shift"
                className="input mono"
                type="time"
                value={shiftStartTime}
                onChange={(e) => setShiftStartTime(e.target.value)}
              />
            </div>

            <div className="field full">
              <label htmlFor="pol-grace">Late Arrival Grace Period (minutes)</label>
              <input
                id="pol-grace"
                className="input mono"
                type="number"
                min="0"
                max="180"
                value={lateGraceMinutes}
                onChange={(e) => setLateGraceMinutes(e.target.value)}
              />
            </div>
          </div>
        )}

        {feedback && (
          <div className={`alert-banner ${feedback.type === 'ok' ? 'success' : 'error'}`} style={{ marginTop: 14, marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {feedback.type === 'ok' && <CheckCircle2 size={16} />}
              <span>{feedback.text}</span>
            </div>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 10,
            marginTop: 18,
            paddingTop: 14,
            borderTop: '1px solid var(--outline-variant)',
          }}
        >
          <div style={{ display: 'flex', gap: 8 }}>
            {tab === 'zoho' && (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleOAuthStart}
                  disabled={busy}
                >
                  Authorize via OAuth
                </button>
                {config?.hasCredentials && (
                  <button type="button" className="btn btn-secondary" onClick={handleDisconnect} disabled={busy}>
                    Disconnect
                  </button>
                )}
              </>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSaveAll} disabled={busy}>
              Save &amp; Sync
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
