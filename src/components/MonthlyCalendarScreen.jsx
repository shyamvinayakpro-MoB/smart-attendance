import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { formatShortHumanDate, getStatusVisual } from '../utils/attendanceFormatters.js';

export default function MonthlyCalendarScreen({ data, activeEmployee, onInspectDate }) {
  const policy = data?.policy || { requiredDailyHours: 8 };
  const monthly = activeEmployee?.monthlyStats || {};
  const monthDays = activeEmployee?.monthCalendarDays || [];

  const [selectedDate, setSelectedDate] = useState(
    () => activeEmployee?.todaySummary?.date || monthDays[0]?.date || ''
  );

  const selectedDay = monthDays.find((d) => d.date === selectedDate) || monthDays[0] || null;
  const selectedVis = getStatusVisual(selectedDay, policy);

  const leadingBlanks = useMemo(() => {
    if (monthDays.length === 0) return 0;
    const first = new Date(`${monthDays[0].date}T00:00:00Z`);
    const utcDay = first.getUTCDay();
    return utcDay === 0 ? 6 : utcDay - 1;
  }, [monthDays]);

  const attendancePct =
    monthly.totalWorkingDays > 0
      ? Math.round((monthly.presentDays / monthly.totalWorkingDays) * 1000) / 10
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 6-Card Compact KPI Strip */}
      <div className="grid-6">
        <div className="card-sm">
          <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Working Days</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{monthly.totalWorkingDays ?? 0}</div>
        </div>
        <div className="card-sm">
          <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Present Days</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--present-dot)' }}>{monthly.presentDays ?? 0}</div>
        </div>
        <div className="card-sm">
          <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Leave Days</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--leave-dot)' }}>{monthly.leaveDays ?? 0}</div>
        </div>
        <div className="card-sm">
          <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Total Hours</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{monthly.effectiveWorkingFormatted || '00h 00m'}</div>
        </div>
        <div className="card-sm">
          <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Avg Hours</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700 }}>{monthly.avgDailyWorkingFormatted || '00h 00m'}</div>
        </div>
        <div className="card-sm">
          <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Attendance %</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 700, color: 'var(--present-dot)' }}>{attendancePct}%</div>
        </div>
      </div>

      {/* 8-col / 4-col Split */}
      <div className="grid-8-4">
        <section className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{monthly.monthLabel || 'Month'}</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: 11.5, color: 'var(--on-surface-variant)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span className="dot green" /> Present</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span className="dot red" /> Absent</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span className="dot leave" /> Leave</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span className="dot incomplete" /> Incomplete</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><span className="dot violet" /> Holiday</span>
            </div>
          </div>

          <div className="calendar-grid">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="cal-head">{d}</div>
            ))}
            {Array.from({ length: leadingBlanks }).map((_, idx) => (
              <div key={`blank-${idx}`} className="cal-cell blank" />
            ))}
            {monthDays.map((d) => {
              const vis = getStatusVisual(d, policy);
              const isSelected = selectedDay?.date === d.date;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setSelectedDate(d.date)}
                  className={`cal-cell ${d.isWeekend ? 'weekend' : ''} ${isSelected ? 'selected' : ''}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="mono" style={{ fontSize: 12, fontWeight: 600 }}>
                      {Number(d.date.slice(8))}
                    </span>
                    <span className={`dot ${vis.dotClass}`} />
                  </div>
                  <div className="mono" style={{ fontSize: 11.5, fontWeight: 600 }}>
                    {d.effectiveWorkingMinutes > 0
                      ? d.workingFormatted
                      : d.category === 'holiday'
                        ? 'Holiday'
                        : d.category === 'leave'
                          ? 'Leave'
                          : '—'}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Date Detail Card */}
        <section className="card">
          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--on-surface-variant)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: 6 }}>
            Selected Date
          </div>
          {selectedDay ? (
            <>
              <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 600 }}>
                {formatShortHumanDate(selectedDay.date)}
              </h3>
              <span className={`status-pill ${selectedVis.pillClass}`} style={{ marginBottom: 16 }}>
                <span className={`dot ${selectedVis.dotClass}`} />
                {selectedDay.isToday ? `${selectedVis.label} (Today)` : selectedVis.label}
              </span>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, margin: '12px 0 18px', fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid var(--outline-variant)' }}>
                  <span style={{ color: 'var(--on-surface-variant)' }}>First Check-in</span>
                  <strong className="mono">{selectedDay.firstIn}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid var(--outline-variant)' }}>
                  <span style={{ color: 'var(--on-surface-variant)' }}>Last Check-out</span>
                  <strong className="mono">{selectedDay.lastOut}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 8, borderBottom: '1px solid var(--outline-variant)' }}>
                  <span style={{ color: 'var(--on-surface-variant)' }}>Productive Hours</span>
                  <strong className="mono">{selectedDay.workingFormatted}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--on-surface-variant)' }}>Break Duration</span>
                  <strong className="mono">{selectedDay.breakFormatted}</strong>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: '100%' }}
                onClick={() => onInspectDate(selectedDay.date)}
              >
                View Day Timeline <ArrowRight size={14} />
              </button>
            </>
          ) : (
            <div style={{ color: 'var(--on-surface-variant)', fontSize: 13 }}>Select a day on the calendar.</div>
          )}
        </section>
      </div>
    </div>
  );
}
