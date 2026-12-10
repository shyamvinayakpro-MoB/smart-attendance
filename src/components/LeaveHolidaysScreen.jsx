import { useMemo, useState } from 'react';
import { CalendarDays, Download, Palmtree, Sparkles } from 'lucide-react';
import { downloadCsv } from '../utils/attendanceFormatters.js';

function statusPillForLeave(status = '') {
  const s = String(status).toLowerCase();
  if (s.includes('reject') || s.includes('cancel')) {
    return { pill: 'error', dot: 'red' };
  }
  if (s.includes('pend') || s.includes('await')) {
    return { pill: 'warning', dot: 'amber' };
  }
  return { pill: 'present', dot: 'green' };
}

export default function LeaveHolidaysScreen({ peopleHub }) {
  const leaveTracker = peopleHub?.leaveTracker || null;
  const holidays = peopleHub?.holidays || null;

  const balances = leaveTracker?.balances || [];
  const entries = leaveTracker?.entries || [];
  const summary = leaveTracker?.summary || {
    totalRequests: 0,
    approvedDays: 0,
    pendingDays: 0,
    rejectedDays: 0,
    byType: [],
  };

  const upcomingHolidays = holidays?.upcoming || [];
  const allHolidays = holidays?.all || [];

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [showAllHolidays, setShowAllHolidays] = useState(false);

  const leaveTypeOptions = useMemo(() => {
    const set = new Set();
    for (const b of balances) set.add(b.leaveType);
    for (const e of entries) set.add(e.leaveType);
    return Array.from(set).filter(Boolean);
  }, [balances, entries]);

  const filteredEntries = useMemo(() => {
    return entries.filter((item) => {
      if (statusFilter !== 'ALL') {
        const s = String(item.approvalStatus || '').toLowerCase();
        if (statusFilter === 'APPROVED' && (s.includes('pend') || s.includes('reject') || s.includes('cancel'))) {
          return false;
        }
        if (statusFilter === 'PENDING' && !s.includes('pend') && !s.includes('await')) {
          return false;
        }
        if (statusFilter === 'REJECTED' && !s.includes('reject') && !s.includes('cancel')) {
          return false;
        }
      }
      if (typeFilter !== 'ALL' && item.leaveType !== typeFilter) return false;
      return true;
    });
  }, [entries, statusFilter, typeFilter]);

  const visibleHolidays = showAllHolidays ? allHolidays : upcomingHolidays;

  function handleExportLeaveCsv() {
    downloadCsv(
      `zoho-leave-report-${new Date().getFullYear()}.csv`,
      ['From Date', 'To Date', 'Leave Type', 'Days', 'Approval Status', 'Reason'],
      filteredEntries.map((item) => [
        item.fromDate,
        item.toDate,
        item.leaveType,
        item.days,
        item.approvalStatus,
        item.reason || '',
      ])
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top KPI Strip */}
      <section className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Leave Tracker &amp; Annual Summary</h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              Live leave balances, leave applications, and holiday schedule synced from Zoho People
            </p>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleExportLeaveCsv}
            disabled={filteredEntries.length === 0}
          >
            <Download size={14} />
            Export Leave Report
          </button>
        </div>

        <div className="grid-4">
          <div style={{ background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Approved Leave Days</div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--present-dot)' }}>
              {summary.approvedDays}d
            </div>
          </div>
          <div style={{ background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Pending Approval</div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--warning-dot)' }}>
              {summary.pendingDays}d
            </div>
          </div>
          <div style={{ background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Leave Requests</div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>
              {summary.totalRequests}
            </div>
          </div>
          <div style={{ background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Upcoming Holidays</div>
            <div className="mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--primary)' }}>
              {upcomingHolidays.length}
            </div>
          </div>
        </div>
      </section>

      {/* Leave Balances Strip */}
      <section className="card">
        <div style={{ marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Leave Balances by Type</h2>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
            Available vs booked balance from Zoho Leave Tracker
          </p>
        </div>

        {balances.length === 0 ? (
          <div style={{ padding: '20px 14px', background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', borderRadius: 10, fontSize: 13, color: 'var(--on-surface-variant)' }}>
            {summary.byType.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                {summary.byType.map((b) => (
                  <span key={b.leaveType} className="status-pill neutral">
                    <strong>{b.leaveType}:</strong> {b.days}d ({b.requests} request{b.requests === 1 ? '' : 's'})
                  </span>
                ))}
              </div>
            ) : (
              'No leave type balance rows returned for the active Zoho user yet.'
            )}
          </div>
        ) : (
          <div className="grid-3">
            {balances.map((b) => {
              const denom = b.total > 0 ? b.total : b.available + b.booked || 1;
              const usedPct = Math.min(100, Math.round((b.booked / denom) * 100));
              return (
                <div
                  key={b.id}
                  style={{
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                    borderRadius: 10,
                    padding: 14,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <strong style={{ fontSize: 13.5 }}>{b.leaveType}</strong>
                    <span className="status-pill leave">{b.unit}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                    <div>
                      <span className="mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--primary)' }}>
                        {b.available}
                      </span>
                      <span style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginLeft: 4 }}>
                        available
                      </span>
                    </div>
                    <span className="mono" style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                      Booked {b.booked} / {b.total}
                    </span>
                  </div>
                  <div className="segmented-bar" style={{ height: 6 }}>
                    <div className="seg-morning" style={{ width: `${usedPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Main Split: Leave Report Table + Upcoming Holidays */}
      <div className="grid-2-asym">
        <section className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Leave Report</h2>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
                {filteredEntries.length} matching leave request{filteredEntries.length === 1 ? '' : 's'}
              </p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <select
                aria-label="Filter leave by status"
                className="select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="APPROVED">Approved</option>
                <option value="PENDING">Pending</option>
                <option value="REJECTED">Rejected / Cancelled</option>
              </select>

              <select
                aria-label="Filter leave by type"
                className="select"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="ALL">All Leave Types</option>
                {leaveTypeOptions.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Dates</th>
                  <th>Type</th>
                  <th>Days</th>
                  <th>Status</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: 28, color: 'var(--on-surface-variant)' }}>
                      No leave requests found for the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((item) => {
                    const vis = statusPillForLeave(item.approvalStatus);
                    return (
                      <tr key={item.id}>
                        <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                          {item.fromDate === item.toDate ? item.fromDate : `${item.fromDate} -> ${item.toDate}`}
                        </td>
                        <td>{item.leaveType}</td>
                        <td className="mono">{item.days}d</td>
                        <td>
                          <span className={`status-pill ${vis.pill}`}>
                            <span className={`dot ${vis.dot}`} />
                            {item.approvalStatus}
                          </span>
                        </td>
                        <td style={{ color: 'var(--on-surface-variant)', maxWidth: 220 }}>
                          {item.reason || '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Palmtree size={16} color="var(--primary)" />
              {showAllHolidays ? 'All Holidays' : 'Upcoming Holidays'}
            </h2>
            <button
              type="button"
              className="link-btn"
              onClick={() => setShowAllHolidays((v) => !v)}
            >
              {showAllHolidays ? `Upcoming (${upcomingHolidays.length})` : `Show all (${allHolidays.length})`}
            </button>
          </div>

          {visibleHolidays.length === 0 ? (
            <div style={{ padding: '24px 0', textAlign: 'center', fontSize: 13, color: 'var(--on-surface-variant)' }}>
              <CalendarDays size={22} style={{ marginBottom: 6, opacity: 0.6 }} />
              <div>No {showAllHolidays ? '' : 'upcoming '}holidays returned by Zoho People.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {visibleHolidays.map((h) => (
                <div
                  key={`${h.date}-${h.name}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600 }}>{h.name}</div>
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginTop: 2 }}>
                      {h.dayName} · {h.shortDate} ({h.date})
                    </div>
                  </div>
                  <span
                    className={`status-pill ${h.isToday ? 'present' : h.isUpcoming ? 'holiday' : 'neutral'}`}
                    style={{ flexShrink: 0 }}
                  >
                    {h.isToday
                      ? 'Today'
                      : h.daysUntil > 0
                        ? `In ${h.daysUntil}d`
                        : `${Math.abs(h.daysUntil)}d ago`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {leaveTypeOptions.length > 0 && (
            <div
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid var(--outline-variant)',
                fontSize: 12,
                color: 'var(--on-surface-variant)',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Sparkles size={13} style={{ flexShrink: 0 }} />
              <span>Synced directly from Zoho Leave Tracker APIs.</span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
