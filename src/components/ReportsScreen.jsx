import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  downloadCsv,
  formatMins,
  formatSignedMins,
  getStatusVisual,
} from '../utils/attendanceFormatters.js';

export default function ReportsScreen({
  data,
  activeEmployee,
  activeWeek,
  activeEmployeeWeek,
}) {
  const [period, setPeriod] = useState('weekly'); // daily | weekly | monthly | custom
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  const policy = data?.policy || { requiredDailyHours: 8, weeklyTargetHours: 40 };
  const requiredDailyMins = Math.round(policy.requiredDailyHours * 60);
  const historyDays = activeEmployee?.historyDays || [];

  const rows = useMemo(() => {
    if (period === 'daily') {
      const today = activeEmployee?.todaySummary;
      return today ? [today] : [];
    }
    if (period === 'weekly') {
      return (activeEmployeeWeek?.dailyLogs || []).filter((d) => !d?.isWeekend && !d?.isFuture);
    }
    if (period === 'monthly') {
      return (activeEmployee?.monthCalendarDays || []).filter((d) => !d?.isFuture && !d?.isWeekend);
    }
    return historyDays.filter((d) => {
      if (customFrom && d.date < customFrom) return false;
      if (customTo && d.date > customTo) return false;
      return !d.isWeekend;
    });
  }, [period, activeEmployee, activeEmployeeWeek, historyDays, customFrom, customTo]);

  const totals = useMemo(() => {
    const productive = rows.reduce((s, d) => s + (d?.effectiveWorkingMinutes || 0), 0);
    const office = rows.reduce((s, d) => s + (d?.officeDurationMinutes || 0), 0);
    const breaks = rows.reduce((s, d) => s + (d?.breakMinutes || 0), 0);
    const expected = rows.filter((d) => d?.isWorkingDay && d?.category !== 'holiday').length * requiredDailyMins;
    const compliance = expected > 0 ? Math.round((productive / expected) * 1000) / 10 : 0;
    return { productive, office, breaks, expected, compliance };
  }, [rows, requiredDailyMins]);

  const rangeLabel = useMemo(() => {
    if (period === 'daily') return activeEmployee?.todaySummary?.date || '';
    if (period === 'weekly') return activeWeek?.label || '';
    if (period === 'monthly') return activeEmployee?.monthlyStats?.monthLabel || '';
    return `${customFrom || 'Start'} – ${customTo || 'End'}`;
  }, [period, activeEmployee, activeWeek, customFrom, customTo]);

  function handleExportCsv() {
    downloadCsv(
      `zoho-attendance-report-${period}.csv`,
      ['Date', 'Day', 'Check-In', 'Check-Out', 'Productive', `Variance (${policy.requiredDailyHours}h)`, 'Status'],
      rows.map((d) => {
        const variance = (d.effectiveWorkingMinutes || 0) - requiredDailyMins;
        return [
          d.date,
          d.dayName,
          d.firstIn,
          d.lastOut,
          d.workingFormatted,
          formatSignedMins(variance),
          getStatusVisual(d, policy).label,
        ];
      })
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
          <div className="segmented" role="tablist">
            {[
              { id: 'daily', label: 'Daily' },
              { id: 'weekly', label: 'Weekly' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'custom', label: 'Custom Range' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={period === t.id}
                className={`seg-btn ${period === t.id ? 'active' : ''}`}
                onClick={() => setPeriod(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {period === 'custom' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="date" className="input mono" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
              <span style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>to</span>
              <input type="date" className="input mono" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
            </div>
          ) : (
            <span className="mono" style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              {rangeLabel}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={14} /> Export PDF
          </button>
          <button type="button" className="btn btn-primary" onClick={handleExportCsv}>
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {/* 4-Column Summary Card */}
      <section className="card">
        <div className="grid-4">
          <div>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Total Productive</div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{formatMins(totals.productive)}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Total Office</div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{formatMins(totals.office)}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Total Break</div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{formatMins(totals.breaks)}</div>
          </div>
          <div>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Compliance</div>
            <div
              className="mono"
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: totals.compliance >= 100 ? 'var(--present-dot)' : 'var(--error-dot)',
              }}
            >
              {totals.compliance}%
            </div>
          </div>
        </div>
      </section>

      {/* 6-Column Report Table */}
      <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Check-In</th>
                <th>Check-Out</th>
                <th>Productive</th>
                <th>Variance ({policy.requiredDailyHours}h)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--on-surface-variant)' }}>
                    No records in this report range.
                  </td>
                </tr>
              ) : (
                rows.map((d) => {
                  const variance = (d.effectiveWorkingMinutes || 0) - requiredDailyMins;
                  const vis = getStatusVisual(d, policy);
                  const isTargetMet = (d.effectiveWorkingMinutes || 0) >= requiredDailyMins;
                  return (
                    <tr key={d.date}>
                      <td>
                        <span className="mono" style={{ fontWeight: 600 }}>{d.date}</span>{' '}
                        <span style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>({d.dayName})</span>
                      </td>
                      <td className="mono">{d.firstIn}</td>
                      <td className="mono">{d.lastOut}</td>
                      <td className="mono" style={{ fontWeight: 600 }}>{d.workingFormatted}</td>
                      <td
                        className="mono"
                        style={{
                          fontWeight: 600,
                          color: variance >= 0 ? 'var(--present-dot)' : 'var(--warning-dot)',
                        }}
                      >
                        {d.effectiveWorkingMinutes > 0 ? formatSignedMins(variance) : '—'}
                      </td>
                      <td>
                        <span className={`status-pill ${isTargetMet ? 'present' : vis.pillClass}`}>
                          {isTargetMet ? 'Target Met' : vis.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
