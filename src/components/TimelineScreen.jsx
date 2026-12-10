import { useEffect, useState } from 'react';
import { AlertTriangle, Coffee, LogIn, LogOut, MapPin, RefreshCw } from 'lucide-react';
import { formatLongDate } from '../utils/attendanceFormatters.js';
import { apiFetch } from '../utils/apiUrl.js';

export default function TimelineScreen({ activeEmployee, selectedDate, onChangeDate }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const dayFromSnapshot = activeEmployee?.historyDays?.find((d) => d.date === selectedDate) || null;

  async function loadPunches(dateIso) {
    if (!activeEmployee || !dateIso) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (activeEmployee.email) params.set('emailId', activeEmployee.email);
      if (activeEmployee.empId) params.set('empId', activeEmployee.empId);
      const res = await apiFetch(`/api/attendance/day/${dateIso}?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch Zoho punches');
      setDetail(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setDetail(null);
    setError(null);
    if (selectedDate && activeEmployee) {
      loadPunches(selectedDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate, activeEmployee?.empId]);

  const analysis = detail?.analysis || dayFromSnapshot || null;
  const events = analysis?.timelineEvents || [];
  const sessions = analysis?.sessions || [];
  const breakEvents = events.filter((e) => e.type === 'break');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {error && (
        <div className="alert-banner error">
          <span>
            <strong>Could not fetch punches:</strong> {error}
          </span>
        </div>
      )}

      {analysis?.isIncomplete && (
        <div className="alert-banner error">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} />
            <span>
              <strong>Incomplete Punch Record:</strong> {analysis.incompleteReason}. Missing checkout times are never fabricated.
            </span>
          </div>
        </div>
      )}

      <div className="grid-8-4">
        {/* Left 8-col: Daily Punch Chronology */}
        <section className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 18 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Daily Punch Chronology</h2>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
                {sessions.length} work session(s) · {breakEvents.length} break(s) · {events.length} Zoho punch event(s) · {formatLongDate(selectedDate)}
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {analysis?.isCurrentlyClockedIn && (
                <span className="status-pill present">
                  <span className="dot green" />
                  Session {sessions.length} Active
                </span>
              )}
              <input
                type="date"
                className="input mono"
                value={selectedDate}
                onChange={(e) => onChangeDate(e.target.value)}
                aria-label="Timeline date"
              />
              <button
                type="button"
                className="icon-square-btn"
                onClick={() => loadPunches(selectedDate)}
                disabled={loading}
                title="Refresh Zoho punches"
              >
                <RefreshCw size={15} className={loading ? 'spin' : ''} />
              </button>
            </div>
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="skeleton" style={{ height: 74 }} />
              <div className="skeleton" style={{ height: 74 }} />
              <div className="skeleton" style={{ height: 74 }} />
            </div>
          ) : events.length === 0 ? (
            <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--on-surface-variant)', fontSize: 13 }}>
              No Zoho punch records available for <strong className="mono">{selectedDate}</strong>.
            </div>
          ) : (
            <div className="punch-timeline">
              {events.map((ev) => {
                const isActive = ev.type === 'active_session';
                const Icon =
                  ev.type === 'check_in' || isActive
                    ? LogIn
                    : ev.type === 'break'
                      ? Coffee
                      : ev.type === 'incomplete'
                        ? AlertTriangle
                        : LogOut;
                const badgeClass =
                  ev.type === 'check_in' || isActive
                    ? 'present'
                    : ev.type === 'break'
                      ? 'warning'
                      : ev.type === 'incomplete'
                        ? 'incomplete'
                        : 'neutral';

                return (
                  <div key={ev.id} className={`punch-card ${isActive ? 'active-session' : ''}`}>
                    <span className="punch-icon-node">
                      <Icon size={13} />
                    </span>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span className={`status-pill ${badgeClass}`}>{ev.type.replace('_', ' ')}</span>
                        <strong style={{ fontSize: 13.5 }}>{ev.label}</strong>
                      </div>
                      <span className="mono" style={{ fontSize: 13.5, fontWeight: 600 }}>{ev.time}</span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        fontSize: 12,
                        color: 'var(--on-surface-variant)',
                        gap: 8,
                        paddingTop: 6,
                        borderTop: '1px solid var(--outline-variant)',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        {ev.location && ev.location !== '-' && <MapPin size={12} />}
                        {ev.location && ev.location !== '-' ? `${ev.location} · ` : ''}
                        Source: {ev.source || 'Zoho People'}
                      </span>
                      {ev.durationFormatted && (
                        <span className="mono" style={{ fontWeight: 600, color: 'var(--on-surface)' }}>
                          {ev.durationFormatted}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right 4-col: Session Breakdown */}
        <section className="card">
          <h2 style={{ margin: '0 0 4px', fontSize: 16, fontWeight: 600 }}>Session Breakdown</h2>
          <p style={{ margin: '0 0 16px', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
            Non-break productive time summary
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {sessions.map((s) => (
              <div
                key={s.index}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 13,
                  paddingBottom: 10,
                  borderBottom: '1px solid var(--outline-variant)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>Session {s.index}</div>
                  <div className="mono" style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>
                    {s.inTime} – {s.outTime}
                  </div>
                </div>
                <span className="mono" style={{ fontWeight: 600 }}>{s.durationFormatted}</span>
              </div>
            ))}

            {breakEvents.map((b, idx) => (
              <div
                key={b.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 13,
                  paddingBottom: 10,
                  borderBottom: '1px solid var(--outline-variant)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, color: 'var(--warning-dot)' }}>Break {idx + 1}</div>
                  <div className="mono" style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>
                    {b.time}
                  </div>
                </div>
                <span className="mono" style={{ color: 'var(--on-surface-variant)' }}>
                  {b.durationFormatted}
                </span>
              </div>
            ))}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
              <strong style={{ fontSize: 13.5 }}>Total Productive</strong>
              <strong className="mono" style={{ fontSize: 16, color: 'var(--primary)' }}>
                {analysis?.effectiveWorkingFormatted || dayFromSnapshot?.workingFormatted || '00h 00m'}
              </strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              <span>Inside Office</span>
              <span className="mono">{analysis?.officeDurationFormatted || dayFromSnapshot?.spanFormatted || '00h 00m'}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              <span>Total Break</span>
              <span className="mono">{analysis?.breakFormatted || dayFromSnapshot?.breakFormatted || '00h 00m'}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
