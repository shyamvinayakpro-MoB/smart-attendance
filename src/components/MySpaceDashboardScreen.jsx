import {
  Award,
  Cake,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Megaphone,
  Palmtree,
  Target,
  UserPlus,
} from 'lucide-react';
import UserAvatar from './UserAvatar.jsx';
import { formatMins, getStatusVisual } from '../utils/attendanceFormatters.js';

export default function MySpaceDashboardScreen({
  data,
  activeEmployee,
  activeEmployeeWeek,
  peopleHub,
  onNavigate,
  onOpenOAuthModal,
}) {
  const policy = data?.policy || {
    requiredDailyHours: 8,
    expectedOfficeHours: 9,
    weeklyTargetHours: 40,
  };
  const today = activeEmployee?.todaySummary;
  const vis = getStatusVisual(today, policy);

  const profile = peopleHub?.profiles?.[0] || null;
  const balances = peopleHub?.leaveTracker?.balances || [];
  const leaveSummary = peopleHub?.leaveTracker?.summary || {
    approvedDays: 0,
    pendingDays: 0,
    totalRequests: 0,
  };
  const pendingLeaves = (peopleHub?.leaveTracker?.entries || []).filter((e) =>
    String(e.approvalStatus || '').toLowerCase().includes('pend')
  );
  const approvals = peopleHub?.approvals || { count: 0, pendingCount: 0, list: [] };
  const upcomingHolidays = peopleHub?.holidays?.upcoming || [];

  const birthdays = peopleHub?.birthdays || { today: [], upcoming: [], nextYearRound: [] };
  const shownBirthdays = [...(birthdays.today || []), ...(birthdays.upcoming || [])];
  const displayBirthdays = shownBirthdays.length > 0 ? shownBirthdays : (birthdays.nextYearRound || []);

  const anniversaries = peopleHub?.anniversaries || { today: [], upcoming: [], nextYearRound: [] };
  const shownAnniversaries = [...(anniversaries.today || []), ...(anniversaries.upcoming || [])];
  const displayAnniversaries =
    shownAnniversaries.length > 0 ? shownAnniversaries : (anniversaries.nextYearRound || []);

  const newHires = peopleHub?.newHires?.recent || [];
  const announcements = peopleHub?.announcements || { status: 'empty', announcements: [] };
  const performance = peopleHub?.performance || { status: 'empty', goals: [], kras: [] };

  const weeklyMins = activeEmployeeWeek?.effectiveWorkingMinutes ?? 0;
  const weeklyTargetMins = Math.round((policy.weeklyTargetHours || 40) * 60);
  const weeklyComplete = activeEmployeeWeek?.completed40h ?? (weeklyMins >= weeklyTargetMins);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Row 1: Quick Profile + Today Attendance Snapshot */}
      <div className="grid-2">
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              <UserAvatar
                name={profile?.name || activeEmployee?.name}
                avatarUrl={profile?.avatarUrl || activeEmployee?.avatarUrl}
                size={46}
                radius={23}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 700 }}>{profile?.name || activeEmployee?.name || 'Zoho Employee'}</div>
                <div className="wrap-anywhere" style={{ fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
                  {[profile?.designation || activeEmployee?.designation, profile?.department || activeEmployee?.department]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              </div>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate('team')}>
              Team profile
            </button>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Employee ID</div>
              <div className="mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                {profile?.empId || activeEmployee?.empId || '—'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Workstation &amp; Location</div>
              <div className="mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                {[profile?.workstation || activeEmployee?.workstation, profile?.location || activeEmployee?.location]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Reporting Manager</div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                {profile?.reportingManager || activeEmployee?.reportingManager || '—'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Date of Joining</div>
              <div className="mono" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                {profile?.joiningDateLabel || '—'}
              </div>
            </div>
          </div>
        </section>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Clock size={16} color="var(--primary)" />
              Attendance &amp; Weekly Goal
            </h2>
            <span className={`status-pill ${vis.pillClass}`}>
              <span className={`dot ${vis.dotClass}`} />
              {vis.label}
            </span>
          </div>

          <div className="grid-3" style={{ gap: 10, marginBottom: 14 }}>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)' }}>
              <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Today Worked</div>
              <div className="mono" style={{ fontSize: 17, fontWeight: 700, marginTop: 2 }}>
                {formatMins(today?.effectiveWorkingMinutes || 0)}
              </div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)' }}>
              <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>First In / Last Out</div>
              <div className="mono" style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>
                {today?.firstIn || '-'} / {today?.lastOut || '-'}
              </div>
            </div>
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)' }}>
              <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>{policy.weeklyTargetHours || 40}h Week</div>
              <div
                className="mono"
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  marginTop: 2,
                  color: weeklyComplete ? 'var(--present-dot)' : 'var(--error-dot)',
                }}
              >
                {formatMins(weeklyMins)}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('overview')}>
              Open Full Overview
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('attendance')}>
              My Attendance
            </button>
          </div>
        </section>
      </div>

      {/* Row 2: Leave Balances, Upcoming Holidays, Approvals */}
      <div className="grid-3">
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Palmtree size={15} color="var(--primary)" />
              Leave Balances
            </h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('leaves')}>
              Leave Tracker
            </button>
          </div>

          {balances.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              YTD Approved: <strong className="mono">{leaveSummary.approvedDays}d</strong> · Pending: <strong className="mono">{leaveSummary.pendingDays}d</strong>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {balances.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                    fontSize: 13,
                  }}
                >
                  <span style={{ fontWeight: 500 }}>{b.leaveType}</span>
                  <span className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                    {b.available} {b.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <CheckCircle2 size={15} color="var(--primary)" />
              Upcoming Holidays
            </h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('leaves')}>
              All holidays
            </button>
          </div>

          {upcomingHolidays.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              No remaining holidays returned by Zoho People for this year.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {upcomingHolidays.slice(0, 4).map((h) => (
                <div
                  key={`${h.date}-${h.name}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {h.name}
                    </div>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>
                      {h.dayName} · {h.shortDate}
                    </div>
                  </div>
                  <span className="status-pill holiday" style={{ flexShrink: 0 }}>
                    {h.isToday ? 'Today' : `In ${h.daysUntil}d`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <ClipboardCheck size={15} color="var(--primary)" />
              Approvals &amp; Requests
            </h2>
            <span className="status-pill neutral">
              {approvals.pendingCount + pendingLeaves.length} pending
            </span>
          </div>

          {approvals.list.length === 0 && pendingLeaves.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              No pending attendance regularization or leave approval requests.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pendingLeaves.slice(0, 2).map((l) => (
                <div
                  key={l.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{l.leaveType}</div>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>
                      {l.fromDate} ({l.days}d)
                    </div>
                  </div>
                  <span className="status-pill warning">Pending</span>
                </div>
              ))}
              {approvals.list.slice(0, 3).map((a) => (
                <div
                  key={a.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.title}
                    </div>
                    {a.date && <div className="mono" style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>{a.date}</div>}
                  </div>
                  <span className={`status-pill ${a.isPending ? 'warning' : 'present'}`}>{a.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 3: Birthdays, Work Anniversaries, New Hires */}
      <div className="grid-3">
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Cake size={15} color="var(--primary)" />
              Birthdays
            </h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('team')}>
              Team view
            </button>
          </div>
          {displayBirthdays.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>No birthdays available.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {displayBirthdays.slice(0, 3).map((b) => (
                <div
                  key={`${b.empId}-${b.nextOccurrenceIso}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <UserAvatar name={b.name} avatarUrl={b.avatarUrl} size={30} radius={15} />
                    <span style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {b.name}
                    </span>
                  </div>
                  <span className="status-pill holiday mono" style={{ flexShrink: 0 }}>
                    {b.isToday ? 'Today!' : b.monthDayLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Award size={15} color="var(--primary)" />
              Work Anniversaries
            </h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('team')}>
              Team view
            </button>
          </div>
          {displayAnniversaries.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>No work anniversaries available.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {displayAnniversaries.slice(0, 3).map((a) => (
                <div
                  key={`${a.empId}-${a.nextOccurrenceIso}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <UserAvatar name={a.name} avatarUrl={a.avatarUrl} size={30} radius={15} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {a.name}
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>
                        {a.yearsCompleting} yr{a.yearsCompleting === 1 ? '' : 's'} · {a.monthDayLabel}
                      </div>
                    </div>
                  </div>
                  <span className="status-pill present mono" style={{ flexShrink: 0 }}>
                    {a.isToday ? 'Today!' : `In ${a.daysUntil}d`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <UserPlus size={15} color="var(--primary)" />
              New Hires
            </h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('team')}>
              Directory
            </button>
          </div>
          {newHires.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              No new hires in the last 90 days across accessible profiles.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {newHires.slice(0, 3).map((emp) => (
                <div
                  key={`${emp.empId}-${emp.joiningDate}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{emp.name}</span>
                  <span className="status-pill present mono">{emp.daysSinceJoin}d ago</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Row 4: Announcements & Performance */}
      <div className="grid-2">
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Megaphone size={15} color="var(--primary)" />
              Announcements
            </h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('organization')}>
              Organization
            </button>
          </div>
          {announcements.status === 'scope_required' ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              <span>{announcements.errorMessage}</span>
              {onOpenOAuthModal && (
                <button type="button" className="btn btn-secondary" style={{ height: 30, fontSize: 12 }} onClick={onOpenOAuthModal}>
                  Authorize
                </button>
              )}
            </div>
          ) : (announcements.announcements || []).length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>No active announcements returned from Zoho People.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {announcements.announcements.slice(0, 3).map((a) => (
                <div key={a.id} style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)' }}>
                  <strong style={{ fontSize: 13 }}>{a.subject}</strong>
                  {a.message && (
                    <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 3 }}>
                      {a.message.slice(0, 120)}{a.message.length > 120 ? '…' : ''}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Target size={15} color="var(--primary)" />
              Performance Goals &amp; KRAs
            </h2>
            <button type="button" className="link-btn" onClick={() => onNavigate('organization')}>
              View details
            </button>
          </div>
          {performance.status === 'scope_required' ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              <span>{performance.errorMessage}</span>
              {onOpenOAuthModal && (
                <button type="button" className="btn btn-secondary" style={{ height: 30, fontSize: 12 }} onClick={onOpenOAuthModal}>
                  Authorize
                </button>
              )}
            </div>
          ) : (performance.goals || []).length === 0 && (performance.kras || []).length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>No Goals or KRAs returned for your Zoho account.</div>
          ) : (
            <div style={{ fontSize: 13 }}>
              <strong className="mono">{performance.goals.length}</strong> goals · <strong className="mono">{performance.kras.length}</strong> KRAs active
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
