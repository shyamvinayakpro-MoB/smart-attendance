import { ArrowRight, CalendarCheck2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { formatMins, getStatusVisual } from '../utils/attendanceFormatters.js';

export default function OverviewScreen({
  data,
  activeEmployee,
  activeWeek,
  activeEmployeeWeek,
  onNavigate,
  onInspectDate,
}) {
  const policy = data?.policy || { requiredDailyHours: 8, expectedOfficeHours: 9, weeklyTargetHours: 40 };
  const requiredDailyMins = Math.round(policy.requiredDailyHours * 60);
  const weeklyTargetMins = Math.round(policy.weeklyTargetHours * 60);

  const today = activeEmployee?.todaySummary || null;
  const monthly = activeEmployee?.monthlyStats || null;

  const workingMins = today?.effectiveWorkingMinutes || 0;
  const pct = Math.min(100, Math.round((workingMins / requiredDailyMins) * 100));
  const ringRadius = 48;
  const circumference = 2 * Math.PI * ringRadius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const sessions = today?.sessions || [];
  const morningMins = sessions[0]?.durationMinutes || Math.min(workingMins, Math.round(requiredDailyMins / 2));
  const afternoonMins = sessions.length > 1
    ? sessions.slice(1).reduce((sum, s) => sum + (s.durationMinutes || 0), 0)
    : Math.max(0, workingMins - morningMins);
  const breakMins = today?.breakMinutes || 0;
  const remainingMins = today?.remainingDailyMinutes ?? requiredDailyMins;

  const barTotal = Math.max(requiredDailyMins + breakMins, workingMins + breakMins, 1);
  const morningBarPct = Math.round((morningMins / barTotal) * 100);
  const breakBarPct = Math.round((breakMins / barTotal) * 100);
  const afternoonBarPct = Math.round((afternoonMins / barTotal) * 100);

  const statusVis = getStatusVisual(today, policy);
  const reverseEvents = [...(today?.timelineEvents || [])].reverse();

  // Weekly 5 working-day blocks (Mon..Fri)
  const monToFri = (activeEmployeeWeek?.dailyLogs || []).slice(0, 5);
  const weeklyCompleted = activeEmployeeWeek?.completed40h ?? false;
  const weeklyMins = activeEmployeeWeek?.effectiveWorkingMinutes || 0;
  const weeklyRemaining = Math.max(0, weeklyTargetMins - weeklyMins);

  const attendancePct =
    monthly?.totalWorkingDays > 0
      ? Math.round((monthly.presentDays / monthly.totalWorkingDays) * 100)
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* HERO CARD */}
      <section className="card" style={{ padding: '24px 28px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 24,
            marginBottom: 20,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
              <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--on-surface-variant)' }}>
                Today&apos;s Productive Working Hours
              </span>
              <span className={`status-pill ${statusVis.pillClass}`}>
                <span className={`dot ${statusVis.dotClass}`} />
                {statusVis.label}
              </span>
              {today?.isLateArrival && (
                <span className="status-pill warning">
                  Late (+{today.lateByMinutes}m)
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <span className="mono" style={{ fontSize: 32, lineHeight: '38px', letterSpacing: '-0.75px', fontWeight: 600 }}>
                {formatMins(workingMins)}
              </span>
              <span style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}>
                / {formatMins(requiredDailyMins)} daily target
              </span>
            </div>

            <div style={{ marginTop: 8, fontSize: 13, color: 'var(--on-surface-variant)' }}>
              {remainingMins > 0 ? (
                <>
                  <strong style={{ color: 'var(--on-surface)' }}>{formatMins(remainingMins)} remaining</strong>
                  {today?.expectedCheckout8h && (
                    <>
                      {' · '}Expected {policy.requiredDailyHours}h target checkout at{' '}
                      <span className="mono" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                        {today.expectedCheckout8h}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <>
                  <strong style={{ color: 'var(--present-dot)' }}>Daily target completed</strong>
                  {today?.extraDailyMinutes > 0 && (
                    <> · +{formatMins(today.extraDailyMinutes)} extra logged</>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Circular Progress Ring + Breakdown Legend */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 20 }}>
            <div style={{ position: 'relative', width: 112, height: 112, flexShrink: 0 }}>
              <svg width="112" height="112" viewBox="0 0 112 112" style={{ transform: 'rotate(-90deg)' }}>
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--surface-container)"
                  strokeWidth="8"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--primary-container)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span className="mono" style={{ fontSize: 18, fontWeight: 700 }}>{pct}%</span>
                <span style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Target</span>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="dot indigo" />
                <span style={{ color: 'var(--on-surface-variant)' }}>Session 1:</span>
                <strong className="mono">{formatMins(morningMins)}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="dot violet" />
                <span style={{ color: 'var(--on-surface-variant)' }}>Later:</span>
                <strong className="mono">{formatMins(afternoonMins)}</strong>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="dot muted" />
                <span style={{ color: 'var(--on-surface-variant)' }}>Remaining:</span>
                <strong className="mono">{formatMins(remainingMins)}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Horizontal Segmented Timeline Bar */}
        <div style={{ marginBottom: 20 }}>
          <div
            className="mono"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: '4px 12px',
              fontSize: 11,
              color: 'var(--on-surface-variant)',
              marginBottom: 6,
            }}
          >
            <span>{today?.firstIn && today.firstIn !== '-' ? `${today.firstIn} In` : 'Awaiting Check-In'}</span>
            <span>{breakMins > 0 ? `Break (${formatMins(breakMins)})` : 'No breaks recorded'}</span>
            <span>{today?.expectedCheckout8h ? `${today.expectedCheckout8h} Target` : `${policy.requiredDailyHours}h Target`}</span>
          </div>
          <div className="segmented-bar">
            {morningBarPct > 0 && <div className="seg-morning" style={{ width: `${morningBarPct}%` }} />}
            {breakBarPct > 0 && <div className="seg-break" style={{ width: `${breakBarPct}%` }} />}
            {afternoonBarPct > 0 && <div className="seg-afternoon" style={{ width: `${afternoonBarPct}%` }} />}
          </div>
        </div>

        {/* 6-Column KPI Strip */}
        <div
          className="grid-6"
          style={{ paddingTop: 16, borderTop: '1px solid var(--outline-variant)' }}
        >
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>First Check-in</div>
            <div className="mono" style={{ fontSize: 14.5, fontWeight: 600 }}>{today?.firstIn || '-'}</div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Last Check-out</div>
            <div
              className="mono"
              style={{
                fontSize: 14.5,
                fontWeight: 600,
                color: today?.isCurrentlyClockedIn ? 'var(--present-dot)' : 'var(--on-surface)',
              }}
            >
              {today?.lastOut || '-'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Office Duration</div>
            <div className="mono" style={{ fontSize: 14.5, fontWeight: 600 }}>
              {today?.officeDurationFormatted || '00h 00m'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Break Duration</div>
            <div className="mono" style={{ fontSize: 14.5, fontWeight: 600 }}>
              {today?.breakFormatted || '00h 00m'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Remaining Hours</div>
            <div className="mono" style={{ fontSize: 14.5, fontWeight: 600 }}>
              {formatMins(remainingMins)}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>Extra Hours</div>
            <div className="mono" style={{ fontSize: 14.5, fontWeight: 600 }}>
              {today?.extraDailyFormatted || '00h 00m'}
            </div>
          </div>
        </div>
      </section>

      {/* LOWER 2-COLUMN ASYMMETRIC GRID */}
      <div className="grid-2-asym">
        {/* Left: Today's Activity */}
        <section className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 18 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Today&apos;s Activity</h2>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
                Chronological punch log synced from Zoho People
              </p>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => (today ? onInspectDate(today.date) : onNavigate('timeline'))}
            >
              Full timeline <ArrowRight size={13} />
            </button>
          </div>

          {reverseEvents.length === 0 ? (
            <div style={{ padding: '28px 0', textAlign: 'center', fontSize: 13, color: 'var(--on-surface-variant)' }}>
              No Zoho punch events recorded for {today?.date || data?.anchorDate} yet.
            </div>
          ) : (
            <div className="activity-list">
              {reverseEvents.map((ev) => {
                const nodeCls =
                  ev.type === 'active_session' || ev.type === 'check_in'
                    ? 'green'
                    : ev.type === 'break'
                      ? 'amber'
                      : ev.type === 'incomplete'
                        ? 'amber'
                        : 'indigo';
                return (
                  <div key={ev.id} className="activity-row">
                    <span className={`activity-node ${nodeCls}`} />
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{ev.label}</div>
                      <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 2 }}>
                        {[
                          ev.durationFormatted,
                          ev.location && ev.location !== '-' ? ev.location : '',
                          ev.source,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--on-surface-variant)', whiteSpace: 'nowrap' }}>
                      {ev.time}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Weekly Target + Monthly Summary */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Weekly Target</h2>
                <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
                  {policy.weeklyTargetHours}h Mon–Fri commitment
                </p>
              </div>
              <button type="button" className="link-btn" onClick={() => onNavigate('weekly')}>
                Analytics
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="mono" style={{ fontSize: 22, fontWeight: 700 }}>
                  {formatMins(weeklyMins)}
                </span>
                <span className={`status-pill ${weeklyCompleted ? 'present' : 'error'}`}>
                  {weeklyCompleted ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                  {weeklyCompleted ? `${policy.weeklyTargetHours}h Completed` : `Under ${policy.weeklyTargetHours}h`}
                </span>
              </div>
              <span className="mono" style={{ fontSize: 12.5, color: weeklyCompleted ? 'var(--present-dot)' : 'var(--error-dot)', fontWeight: 600 }}>
                {weeklyCompleted
                  ? `+${formatMins(weeklyMins - weeklyTargetMins)} extra`
                  : `${formatMins(weeklyRemaining)} left`}
              </span>
            </div>

            {/* 5 Mon–Fri vertical block tiles */}
            <div className="grid-5 weekly-five-grid" style={{ gap: 8 }}>
              {monToFri.map((d) => {
                const fillPct = Math.min(100, Math.round(((d?.effectiveWorkingMinutes || 0) / requiredDailyMins) * 100));
                const isToday = d?.isToday;
                return (
                  <button
                    key={d?.date}
                    type="button"
                    onClick={() => d && onInspectDate(d.date)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      padding: 0,
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                    title={`${d?.dayName} ${d?.date}: ${d?.workingFormatted}`}
                  >
                    <div
                      style={{
                        height: 54,
                        borderRadius: 8,
                        background: 'var(--surface-low)',
                        overflow: 'hidden',
                        display: 'flex',
                        alignItems: 'flex-end',
                        border: isToday ? '1.5px solid var(--primary-container)' : '1px solid var(--outline-variant)',
                      }}
                    >
                      <div
                        style={{
                          width: '100%',
                          height: `${fillPct}%`,
                          background: isToday ? 'var(--secondary)' : 'var(--primary-container)',
                          transition: 'height 0.25s ease',
                        }}
                      />
                    </div>
                    <div style={{ fontSize: 11.5, fontWeight: 600, marginTop: 6 }}>{d?.dayName}</div>
                    <div
                      className="mono"
                      style={{
                        fontSize: 10.5,
                        color: isToday ? 'var(--primary)' : 'var(--on-surface-variant)',
                        fontWeight: isToday ? 600 : 400,
                      }}
                    >
                      {d?.effectiveWorkingMinutes > 0
                        ? `${Math.floor(d.effectiveWorkingMinutes / 60)}h ${String(d.effectiveWorkingMinutes % 60).padStart(2, '0')}m`
                        : '—'}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
                <CalendarCheck2 size={16} />
                {monthly?.monthLabel || 'Month'} Summary
              </h2>
              <button type="button" className="link-btn" onClick={() => onNavigate('calendar')}>
                Calendar
              </button>
            </div>

            <div className="grid-3">
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 3 }}>Present</div>
                <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>
                  {monthly?.presentDays ?? 0} / {monthly?.totalWorkingDays ?? 0}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 3 }}>Avg Hours</div>
                <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>
                  {monthly?.avgDailyWorkingFormatted || '0h 00m'}
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 3 }}>Attendance</div>
                <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--present-dot)' }}>
                  {attendancePct}%
                </div>
              </div>
            </div>
          </section>

          {data?.peopleHub && (
            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>People &amp; Leave Highlights</h2>
                <button type="button" className="link-btn" onClick={() => onNavigate('leaves')}>
                  Leave Tracker
                </button>
              </div>
              <div className="grid-2" style={{ gap: 10 }}>
                <button
                  type="button"
                  onClick={() => onNavigate('leaves')}
                  style={{
                    textAlign: 'left',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--outline-variant)',
                    background: 'var(--surface-low)',
                    color: 'var(--on-surface)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Next Holiday</div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                    {data.peopleHub.holidays?.upcoming?.[0]
                      ? `${data.peopleHub.holidays.upcoming[0].name} (${data.peopleHub.holidays.upcoming[0].shortDate})`
                      : 'None remaining'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('leaves')}
                  style={{
                    textAlign: 'left',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--outline-variant)',
                    background: 'var(--surface-low)',
                    color: 'var(--on-surface)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Leave Report (YTD)</div>
                  <div className="mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                    {data.peopleHub.leaveTracker?.summary?.approvedDays ?? 0}d approved · {data.peopleHub.leaveTracker?.summary?.pendingDays ?? 0}d pending
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  style={{
                    textAlign: 'left',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--outline-variant)',
                    background: 'var(--surface-low)',
                    color: 'var(--on-surface)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>People &amp; Birthdays</div>
                  <div className="mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                    {(data.peopleHub.birthdays?.today?.length || 0) + (data.peopleHub.birthdays?.upcoming?.length || 0) > 0
                      ? `${(data.peopleHub.birthdays?.today?.length || 0) + (data.peopleHub.birthdays?.upcoming?.length || 0)} birthdays · ${data.peopleHub.newHires?.recent?.length || 0} new hires`
                      : data.peopleHub.birthdays?.nextYearRound?.[0]
                        ? `Next bday: ${data.peopleHub.birthdays.nextYearRound[0].monthDayLabel}`
                        : `${data.peopleHub.profiles?.length || 0} profile · ${data.peopleHub.newHires?.recent?.length || 0} new hires`}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  style={{
                    textAlign: 'left',
                    padding: 10,
                    borderRadius: 8,
                    border: '1px solid var(--outline-variant)',
                    background: 'var(--surface-low)',
                    color: 'var(--on-surface)',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Performance</div>
                  <div className="mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                    {data.peopleHub.performance?.status === 'scope_required'
                      ? 'Scope needed'
                      : `${data.peopleHub.performance?.goals?.length || 0} goals · ${data.peopleHub.performance?.kras?.length || 0} KRAs`}
                  </div>
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
