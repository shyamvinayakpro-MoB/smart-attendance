import { useState } from 'react';
import { KeyRound, Server, ShieldCheck, Sparkles } from 'lucide-react';
import { getServerBaseUrl, setServerBaseUrl } from '../utils/apiUrl.js';

export default function EmptyZohoState({
  needsMobileServer = false,
  onServerSaved,
  onOpenConnect,
}) {
  const [serverInput, setServerInput] = useState(() => getServerBaseUrl());
  const [serverError, setServerError] = useState('');

  function handleSaveServer(e) {
    e.preventDefault();
    const cleaned = serverInput.trim().replace(/\/+$/, '');
    if (!/^https?:\/\/.+/i.test(cleaned)) {
      setServerError('Enter a valid http:// or https:// backend URL.');
      return;
    }
    setServerError('');
    setServerBaseUrl(cleaned);
    if (onServerSaved) {
      onServerSaved();
    } else {
      window.location.reload();
    }
  }

  return (
    <section
      className="card"
      style={{
        maxWidth: 760,
        margin: '24px auto',
        padding: '32px 24px',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          background: 'var(--surface-low)',
          color: 'var(--primary)',
          border: '1px solid var(--outline-variant)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 16,
        }}
      >
        {needsMobileServer ? <Server size={26} /> : <ShieldCheck size={28} />}
      </div>

      <h2 style={{ margin: '0 0 8px', fontSize: 21, fontWeight: 700, letterSpacing: '-0.02em' }}>
        {needsMobileServer ? 'Connect Your Attendance Server' : 'Connect Your Zoho People Account'}
      </h2>

      <p
        style={{
          margin: '0 auto 24px',
          maxWidth: 540,
          color: 'var(--on-surface-variant)',
          fontSize: 13.5,
          lineHeight: 1.6,
        }}
      >
        {needsMobileServer
          ? 'This mobile app ships with no static server or preloaded attendance data. Enter your Smart Attendance server URL first, then configure your Zoho OAuth credentials.'
          : 'No static or sample attendance records are loaded. Configure your Zoho OAuth credentials to sync live punches, leaves, holidays, and 40-hour weekly compliance from Zoho People.'}
      </p>

      {needsMobileServer ? (
        <form
          onSubmit={handleSaveServer}
          style={{
            maxWidth: 480,
            margin: '0 auto 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            textAlign: 'left',
          }}
        >
          <div className="field">
            <label htmlFor="empty-server-url">Smart Attendance Server URL</label>
            <input
              id="empty-server-url"
              className="input mono"
              type="url"
              placeholder="https://your-smart-attendance-server"
              value={serverInput}
              onChange={(e) => setServerInput(e.target.value)}
            />
          </div>
          {serverError && (
            <div style={{ fontSize: 12.5, color: 'var(--error-text)' }}>{serverError}</div>
          )}
          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'center', padding: '0 20px' }}>
            <Server size={15} />
            Save &amp; Connect Server
          </button>
        </form>
      ) : (
        <>
          <div className="grid-3" style={{ textAlign: 'left', marginBottom: 24 }}>
            <div
              style={{
                background: 'var(--surface-low)',
                border: '1px solid var(--outline-variant)',
                borderRadius: 10,
                padding: 14,
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>1. Zoho API Console</div>
              <div style={{ fontSize: 12.5, color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>
                Create or copy your <strong>Client ID</strong> (<code className="mono">1000.…</code>) and{' '}
                <strong>Client Secret</strong> at <code className="mono">api-console.zoho.com</code>.
              </div>
            </div>
            <div
              style={{
                background: 'var(--surface-low)',
                border: '1px solid var(--outline-variant)',
                borderRadius: 10,
                padding: 14,
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>2. Authorize OAuth</div>
              <div style={{ fontSize: 12.5, color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>
                Authorize with <strong>OneAuth / Zoho OAuth</strong> or paste a{' '}
                <strong>Self-Client Grant Token</strong>.
              </div>
            </div>
            <div
              style={{
                background: 'var(--surface-low)',
                border: '1px solid var(--outline-variant)',
                borderRadius: 10,
                padding: 14,
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 4 }}>3. Live Sync Only</div>
              <div style={{ fontSize: 12.5, color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>
                Attendance KPIs, timeline punches, and 40h weekly status appear only after Zoho connects.
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            style={{ height: 40, padding: '0 20px', fontSize: 14 }}
            onClick={onOpenConnect}
          >
            <KeyRound size={16} />
            Configure Zoho People
          </button>
        </>
      )}

      <div
        style={{
          marginTop: 16,
          fontSize: 12,
          color: 'var(--on-surface-variant)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
        }}
      >
        <Sparkles size={13} style={{ flexShrink: 0 }} />
        <span>No static credentials or preloaded attendance data are bundled.</span>
      </div>
    </section>
  );
}
