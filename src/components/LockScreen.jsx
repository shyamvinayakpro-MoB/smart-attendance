import { useState } from 'react';
import { Lock } from 'lucide-react';
import { apiFetch } from '../utils/apiUrl.js';

export default function LockScreen({ onUnlocked }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Invalid password');
      onUnlocked();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--surface)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <form className="card" style={{ maxWidth: 400, width: '100%', padding: 28 }} onSubmit={handleSubmit}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div className="brand-mark">
            <Lock size={18} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Smart Attendance</h1>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
              Enter your access password to continue
            </div>
          </div>
        </div>

        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor="app-pass">Access Password</label>
          <input
            id="app-pass"
            className="input"
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
        </div>

        {error && (
          <div className="alert-banner error" style={{ marginTop: 12, marginBottom: 0 }}>
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          className="btn btn-primary"
          style={{ width: '100%', marginTop: 16 }}
          disabled={busy || !password}
        >
          {busy ? 'Unlocking…' : 'Unlock Dashboard'}
        </button>
      </form>
    </div>
  );
}
