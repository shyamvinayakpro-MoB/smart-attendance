import { KeyRound, ShieldCheck, Sparkles } from 'lucide-react';

export default function EmptyZohoState({ onOpenConnect }) {
  return (
    <section
      className="panel"
      style={{
        maxWidth: 760,
        margin: '32px auto',
        padding: '36px 32px',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 16,
          background: 'var(--primary-soft)',
          color: 'var(--primary)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 16,
        }}
      >
        <ShieldCheck size={28} />
      </div>

      <h2 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em' }}>
        Connect Your Zoho People Account
      </h2>
      <p style={{ margin: '0 auto 24px', maxWidth: 540, color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>
        Smart Attendance never displays synthetic or placeholder attendance records. Authorize with
        your Zoho OAuth Client to automatically fetch live punches, leaves, holidays, and 40-hour
        weekly compliance directly from Zoho People.
      </p>

      <div className="grid-3" style={{ textAlign: 'left', marginBottom: 24 }}>
        <div className="metric-card">
          <div className="metric-label">1. Zoho API Console</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Copy your <strong>Client ID</strong> (starts with <code className="mono">1000.</code>) and{' '}
            <strong>Client Secret</strong> from <code className="mono">api-console.zoho.com</code>.
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">2. Authorize OAuth</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Use either a <strong>Self-Client Grant Token</strong> or{' '}
            <strong>OAuth Redirect Login</strong> with OneAuth MFA.
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">3. Live Auto-Sync</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Automatically computes 8h daily targets, breaks, expected checkout, and 40h weekly
            Green/Red status.
          </div>
        </div>
      </div>

      <button type="button" className="btn btn-primary" style={{ padding: '11px 20px', fontSize: 14 }} onClick={onOpenConnect}>
        <KeyRound size={16} />
        Connect Zoho People Now
      </button>

      <div style={{ marginTop: 14, fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <Sparkles size={13} />
        Credentials are stored locally on your server and never hardcoded.
      </div>
    </section>
  );
}
