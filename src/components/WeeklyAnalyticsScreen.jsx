import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { formatMins, formatSignedMins } from '../utils/attendanceFormatters.js';

export default function WeeklyAnalyticsScreen({
  data,
  activeWeek,
  activeEmployeeWeek,
  onInspectDate,
}) {
  const policy = data?.policy || { requiredDailyHours: 8, weeklyTargetHours: 40 };
  const requiredDailyMins = Math.round(policy.requiredDailyHours * 60);
  const minThresholdMins = Math.round((policy.requiredDailyHours - 1.5) * 60);
  const weeklyTargetMins = Math.round(policy.weeklyTargetHours * 60);

  const monToFri = (activeEmployeeWeek?.dailyLogs || []).slice(0, 5);
  const completedMins = activeEmployeeWeek?.effectiveWorkingMinutes || 0;
  const completionPct = Math.round((completedMins / weeklyTargetMins) * 1000) / 10;
  const completed40h = activeEmployeeWeek?.completed40h ?? false;

  const daysMeetingTarget = monToFri.filter((d) => (d?.effectiveWorkingMinutes || 0) >= requiredDailyMins).length;
  const belowThresholdDays = monToFri.filter(
    (d) =>
      !d?.isFuture &&
      !d?.isToday &&
      d?.category !== 'leave' &&
      d?.category !== 'holiday' &&
      (d?.effectiveWorkingMinutes || 0) < minThresholdMins
  );
  const extraMins = monToFri.reduce(
    (sum, d) => sum + Math.max(0, (d?.effectiveWorkingMinutes || 0) - requiredDailyMins),
    0
  );

  const maxChartHours = Math.max(10, policy.requiredDailyHours + 2);
  const targetLineBottomPct = Math.round((policy.requiredDailyHours / maxChartHours) * 100);
  const minLineBottomPct = Math.round(((policy.requiredDailyHours - 1.5) / maxChartHours) * 100);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 4-Card KPI Strip */}
      <div className="grid-4">
        <div className="card-sm">
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 6 }}>
            Completed Hours
          </div>
          <div className="mono" style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600 }}>
            {formatMins(completedMins)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 4 }}>
            Target: {formatMins(weeklyTargetMins)} ({formatSignedMins(completedMins - weeklyTargetMins)})
          </div>
        </div>

        <div
          className="card-sm"
          style={{
            borderColor: completed40h ? 'var(--present-dot)' : 'var(--error-dot)',
            background: completed40h ? 'var(--present-bg)' : 'var(--error-bg)',
          }}
        >
          <div style={{ fontSize: 12, color: completed40h ? 'var(--present-text)' : 'var(--error-text)', marginBottom: 6, fontWeight: 600 }}>
            Weekly {policy.weeklyTargetHours}h Completion
          </div>
          <div
            className="mono"
            style={{
              fontSize: 28,
              lineHeight: '34px',
              fontWeight: 700,
              color: completed40h ? 'var(--present-dot)' : 'var(--error-dot)',
            }}
          >
            {completionPct}%
          </div>
          <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4, color: completed40h ? 'var(--present-text)' : 'var(--error-text)' }}>
            {completed40h ? `${policy.weeklyTargetHours}h Completed (Green)` : `Not Completed (Red)`}
          </div>
        </div>

        <div className="card-sm">
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 6 }}>
            Days ≥ {policy.requiredDailyHours}h Target
          </div>
          <div className="mono" style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600, color: 'var(--present-dot)' }}>
            {daysMeetingTarget} / 5
          </div>
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 4 }}>
            Week {activeWeek?.isoWeek} ({activeWeek?.label})
          </div>
        </div>

        <div className="card-sm">
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 6 }}>
            Extra Hours Logged
          </div>
          <div className="mono" style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600, color: 'var(--secondary)' }}>
            +{formatMins(extraMins)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 4 }}>
            Above daily {policy.requiredDailyHours}h baseline
          </div>
        </div>
      </div>

      {/* Vertical Bar Chart Card */}
      <section className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
              Daily Productive Hours (Mon – Fri)
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              Click any bar to inspect that day&apos;s Zoho punch timeline
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 12 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="dot indigo" /> ≥ {policy.requiredDailyHours}h Target
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="dot violet" /> {formatMins(minThresholdMins)} – {policy.requiredDailyHours}h
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="dot amber" /> Below {formatMins(minThresholdMins)}
            </span>
          </div>
        </div>

        <div className="chart-canvas">
          <div
            className="ref-line"
            style={{ bottom: `${targetLineBottomPct}%`, borderColor: 'var(--primary-container)' }}
          >
            <span className="ref-label mono" style={{ color: 'var(--primary)' }}>
              {formatMins(requiredDailyMins)} target
            </span>
          </div>

          <div
            className="ref-line"
            style={{ bottom: `${minLineBottomPct}%`, borderColor: 'var(--warning-dot)' }}
          >
            <span className="ref-label mono" style={{ color: 'var(--warning-dot)' }}>
              {formatMins(minThresholdMins)} min
            </span>
          </div>

          {monToFri.map((d) => {
            const mins = d?.effectiveWorkingMinutes || 0;
            const hrs = mins / 60;
            const heightPct = Math.min(100, Math.round((hrs / maxChartHours) * 100));
            const barColor =
              mins >= requiredDailyMins
                ? 'var(--primary-container)'
                : mins >= minThresholdMins
                  ? 'var(--secondary)'
                  : 'var(--warning-dot)';

            return (
              <button
                key={d?.date}
                type="button"
                onClick={() => d && onInspectDate(d.date)}
                style={{
                  height: '100%',
                  border: 'none',
                  background: 'transparent',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: 6,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                <span className="mono" style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--on-surface)' }}>
                  {mins > 0 ? formatMins(mins) : d?.category === 'leave' ? 'Leave' : '—'}
                </span>
                <div
                  style={{
                    width: '100%',
                    maxWidth: 52,
                    height: `${mins > 0 ? Math.max(4, heightPct) : 2}%`,
                    background: mins > 0 ? barColor : 'var(--surface-container)',
                    borderRadius: '6px 6px 0 0',
                    transition: 'height 0.25s ease',
                  }}
                />
              </button>
            );
          })}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 16, padding: '8px 16px 0', textAlign: 'center' }}>
          {monToFri.map((d) => (
            <div key={d?.date}>
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>{d?.dayName}</div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>{d?.shortDate}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom 2-Column Insight Callouts */}
      <div className="grid-2">
        <div className="card-sm" style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <AlertTriangle size={18} color="var(--warning-dot)" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>
              {belowThresholdDays.length > 0
                ? `${belowThresholdDays.length} Day(s) Below ${formatMins(minThresholdMins)} Threshold`
                : `No Days Below ${formatMins(minThresholdMins)} Threshold`}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--on-surface-variant)', marginTop: 4 }}>
              {belowThresholdDays.length > 0
                ? belowThresholdDays.map((d) => `${d.dayName} (${d.workingFormatted})`).join(', ')
                : 'All completed working days this week met the minimum daily productive threshold.'}
            </div>
          </div>
        </div>

        <div className="card-sm" style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <CheckCircle2
            size={18}
            color={completed40h ? 'var(--present-dot)' : 'var(--primary)'}
            style={{ flexShrink: 0, marginTop: 2 }}
          />
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>
              {completed40h
                ? `${policy.weeklyTargetHours}h Weekly Target Achieved`
                : `${formatMins(Math.max(0, weeklyTargetMins - completedMins))} Needed for ${policy.weeklyTargetHours}h Target`}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--on-surface-variant)', marginTop: 4 }}>
              {completed40h
                ? `Completed ${formatMins(completedMins)} productive hours across ${activeEmployeeWeek?.presentDays || 0} present day(s).`
                : `Currently at ${completionPct}% of your ${policy.weeklyTargetHours}h weekly commitment.`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
