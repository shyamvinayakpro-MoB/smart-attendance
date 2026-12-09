import { useMemo, useState } from 'react';
import { ArrowRight, Download } from 'lucide-react';
import { downloadCsv, formatLongDate, getStatusVisual } from '../utils/attendanceFormatters.js';

export default function MyAttendanceScreen({
  data,
  activeEmployee,
  onInspectDate,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(
    () => activeEmployee?.todaySummary?.date || activeEmployee?.historyDays?.[0]?.date || ''
  );

  const policy = data?.policy || { requiredDailyHours: 8 };
  const historyDays = activeEmployee?.historyDays || [];

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return historyDays.filter((d) => {
      if (statusFilter === 'late' && !d.isLateArrival) return false;
      if (statusFilter !== 'all' && statusFilter !== 'late' && d.category !== statusFilter) {
        return false;
      }
      if (q) {
        return (
          d.date.toLowerCase().includes(q) ||
          d.dayName.toLowerCase().includes(q) ||
          d.status.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [historyDays, statusFilter, searchQuery]);

  const selectedDay =
    historyDays.find((d) => d.date === selectedDate) || filtered[0] || historyDays[0] || null;
  const selectedVis = getStatusVisual(selectedDay, policy);

  function handleExport() {
    downloadCsv(
      `attendance-${activeEmployee?.empId || 'zoho'}.csv`,
      ['Date', 'Day', 'First In', 'Last Out', 'Productive Hours', 'Break Duration', 'Office Duration', 'Status'],
      filtered.map((d) => [
        d.date,
        d.dayName,
        d.firstIn,
        d.lastOut,
        d.workingFormatted,
        d.breakFormatted,
        d.spanFormatted,
        getStatusVisual(d, policy).label,
      ])
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Toolbar */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <select
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter attendance statuses"
          >
            <option value="all">All statuses ({historyDays.length})</option>
            <option value="present">Present</option>
            <option value="leave">Leave</option>
            <option value="holiday">Holiday</option>
            <option value="incomplete">Incomplete</option>
            <option value="absent">Absent</option>
            <option value="late">Late Arrivals</option>
          </select>

          <input
            type="search"
            className="input"
            placeholder="Search date or day…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <button type="button" className="btn btn-secondary" onClick={handleExport}>
          <Download size={14} />
          Export Attendance
        </button>
      </div>

      {/* Selected Day Summary Card */}
      {selectedDay && (
        <section className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15 }}>Selected Day: {formatLongDate(selectedDay.date)}</strong>
              <span className={`status-pill ${selectedVis.pillClass}`}>
                <span className={`dot ${selectedVis.dotClass}`} />
                {selectedVis.label}
              </span>
            </div>

            <button
              type="button"
              className="link-btn"
              onClick={() => onInspectDate(selectedDay.date)}
            >
              Inspect punches <ArrowRight size={13} />
            </button>
          </div>

          <div className="grid-5">
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Productive Hours</div>
              <div className="mono" style={{ fontSize: 17, fontWeight: 700 }}>{selectedDay.workingFormatted}</div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Office Duration</div>
              <div className="mono" style={{ fontSize: 17, fontWeight: 700 }}>{selectedDay.spanFormatted}</div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Break Duration</div>
              <div className="mono" style={{ fontSize: 17, fontWeight: 700 }}>{selectedDay.breakFormatted}</div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>First Check-in</div>
              <div className="mono" style={{ fontSize: 17, fontWeight: 700 }}>{selectedDay.firstIn}</div>
            </div>
            <div>
              <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Last Check-out</div>
              <div
                className="mono"
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  color: selectedDay.isCurrentlyClockedIn ? 'var(--present-dot)' : 'var(--on-surface)',
                }}
              >
                {selectedDay.lastOut}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 6-Column Attendance Table */}
      <section className="card" style={{ padding: '4px 8px' }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>First In</th>
                <th>Last Out</th>
                <th>Productive Hours</th>
                <th>Break Duration</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--on-surface-variant)' }}>
                    No attendance records match the current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => {
                  const vis = getStatusVisual(d, policy);
                  const isSelected = selectedDay?.date === d.date;
                  return (
                    <tr
                      key={d.date}
                      className={`clickable-row ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedDate(d.date)}
                    >
                      <td>
                        <div className="mono" style={{ fontWeight: 600 }}>{d.date}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>{d.dayName}</div>
                      </td>
                      <td className="mono">{d.firstIn}</td>
                      <td
                        className="mono"
                        style={{
                          color: d.isIncomplete
                            ? 'var(--incomplete-dot)'
                            : d.isCurrentlyClockedIn
                              ? 'var(--present-dot)'
                              : 'var(--on-surface)',
                          fontWeight: d.isIncomplete || d.isCurrentlyClockedIn ? 600 : 400,
                        }}
                      >
                        {d.isIncomplete ? 'Missing' : d.lastOut}
                      </td>
                      <td className="mono" style={{ fontWeight: 600 }}>{d.workingFormatted}</td>
                      <td className="mono" style={{ color: 'var(--on-surface-variant)' }}>{d.breakFormatted}</td>
                      <td>
                        <span className={`status-pill ${vis.pillClass}`}>
                          <span className={`dot ${vis.dotClass}`} />
                          {vis.label}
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
