import { useMemo, useState } from 'react';
import { Award, Building2, Cake, CalendarDays, KeyRound, Layers, Megaphone, Target, UserPlus, Users } from 'lucide-react';
import UserAvatar from './UserAvatar.jsx';

export default function TeamPerformanceScreen({ peopleHub, onOpenOAuthModal, sectionMode = 'all' }) {
  const [deptSearch, setDeptSearch] = useState('');
  const showTeamSection = sectionMode === 'all' || sectionMode === 'team';
  const showOrgSection = sectionMode === 'all' || sectionMode === 'organization';
  const profiles = peopleHub?.profiles || [];
  const teamDepartment = peopleHub?.teamDepartment || { departmentName: '', members: [] };
  const departments = peopleHub?.departments || { count: 0, list: [] };
  const holidays = peopleHub?.holidays || { upcoming: [], all: [], count: 0, upcomingCount: 0 };
  const birthdays = peopleHub?.birthdays || {
    today: [],
    upcoming: [],
    nextYearRound: [],
    allCount: 0,
    hasDobField: false,
    directoryCount: 0,
  };
  const anniversaries = peopleHub?.anniversaries || {
    today: [],
    upcoming: [],
    nextYearRound: [],
    allCount: 0,
    hasJoiningField: false,
    directoryCount: 0,
  };
  const newHires = peopleHub?.newHires || {
    recent: [],
    hasJoiningField: false,
    directoryCount: 0,
    windowDays: 90,
  };
  const performance = peopleHub?.performance || {
    status: 'empty',
    errorMessage: null,
    goals: [],
    kras: [],
  };
  const announcements = peopleHub?.announcements || {
    status: 'empty',
    errorMessage: null,
    announcements: [],
  };

  const nearbyBirthdays = [
    ...(birthdays.today || []),
    ...(birthdays.upcoming || []),
  ];
  const shownBirthdays =
    nearbyBirthdays.length > 0 ? nearbyBirthdays : (birthdays.nextYearRound || []);
  const nearbyAnniversaries = [
    ...(anniversaries.today || []),
    ...(anniversaries.upcoming || []),
  ];
  const shownAnniversaries =
    nearbyAnniversaries.length > 0 ? nearbyAnniversaries : (anniversaries.nextYearRound || []);
  const isSelfOnlyDirectory = (birthdays.directoryCount || profiles.length) <= 1;

  const filteredDepartments = useMemo(() => {
    const q = deptSearch.trim().toLowerCase();
    const list = departments.list || [];
    if (!q) return list;
    return list.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.head?.toLowerCase().includes(q) ||
        d.parentDepartment?.toLowerCase().includes(q) ||
        d.code?.toLowerCase().includes(q)
    );
  }, [departments.list, deptSearch]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {showTeamSection && (
        <>
          {/* Zoho People Profile Details */}
          <section className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Building2 size={16} color="var(--primary)" />
              Zoho People Directory &amp; Profile Details
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              {isSelfOnlyDirectory
                ? 'Live employee profile returned by Zoho People (employee directory permission is self-only)'
                : `${profiles.length} active profiles returned by Zoho People`}
            </p>
          </div>
          <span className="status-pill neutral">
            {profiles.length} profile{profiles.length === 1 ? '' : 's'}
          </span>
        </div>

        {profiles.length === 0 ? (
          <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            No employee profile records returned from Zoho People yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {profiles.map((p) => (
              <div
                key={p.empId || p.email || p.name}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  background: 'var(--surface-low)',
                  border: '1px solid var(--outline-variant)',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <UserAvatar name={p.name} avatarUrl={p.avatarUrl} size={44} radius={22} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>{p.name}</div>
                      <div className="wrap-anywhere" style={{ fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
                        {[p.designation, p.department, p.subDepartment].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {p.empId && <span className="status-pill neutral mono">{p.empId}</span>}
                    <span className="status-pill present">{p.employeeStatus || 'Active'}</span>
                  </div>
                </div>

                <div className="grid-4" style={{ gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Department</div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {[p.department, p.subDepartment].filter(Boolean).join(' · ') || '—'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Email</div>
                    <div className="mono wrap-anywhere" style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {p.email || '—'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Location &amp; Floor</div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {[p.location, p.floor ? `Floor ${p.floor}` : ''].filter(Boolean).join(' · ') || '—'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Workstation</div>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {p.workstation || '—'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Reporting Manager</div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {p.reportingManager || '—'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Date of Joining</div>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {p.joiningDateLabel || '—'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Birth Date</div>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {p.birthDayLabel || '—'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Employee Type</div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {p.employeeType || '—'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>Experience</div>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {p.experience || '—'}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Team > Department Roster */}
      <section className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Users size={16} color="var(--primary)" />
              Team · {teamDepartment.departmentName || 'Department'}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              Members returned by Zoho People for your department
            </p>
          </div>
          <span className="status-pill neutral">
            {(teamDepartment.members || []).length} member{(teamDepartment.members || []).length === 1 ? '' : 's'}
          </span>
        </div>

        {(teamDepartment.members || []).length === 0 ? (
          <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            No department team members returned by Zoho People yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="grid-3" style={{ gap: 10 }}>
              {teamDepartment.members.map((m) => (
                <div
                  key={m.empId || m.email || m.name}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    minWidth: 0,
                  }}
                >
                  <UserAvatar name={m.name} avatarUrl={m.avatarUrl} size={38} radius={19} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {m.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {m.designation || m.department || m.empId}
                    </div>
                    {m.workstation && (
                      <div className="mono" style={{ fontSize: 11, color: 'var(--on-surface-variant)', marginTop: 2 }}>
                        {m.workstation}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {(teamDepartment.members || []).length <= 1 && (
              <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                Note: Zoho People currently limits your Employee API permission to self-only (View: 1), so colleagues in {teamDepartment.departmentName || 'your department'} are hidden by Zoho HR settings.
              </div>
            )}
          </div>
        )}
      </section>
        </>
      )}

      {showOrgSection && (
        <>
      {/* Organization Departments Directory */}
      <section className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Layers size={16} color="var(--primary)" />
              Departments ({departments.count || 0})
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              Organization departments synced from Zoho People
            </p>
          </div>
          {(departments.list || []).length > 3 && (
            <input
              type="search"
              className="input"
              style={{ maxWidth: 240 }}
              placeholder="Filter departments…"
              aria-label="Filter departments"
              value={deptSearch}
              onChange={(e) => setDeptSearch(e.target.value)}
            />
          )}
        </div>

        {(departments.list || []).length === 0 ? (
          <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            No organization departments returned by Zoho People yet.
          </div>
        ) : filteredDepartments.length === 0 ? (
          <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            No departments match &ldquo;{deptSearch}&rdquo;.
          </div>
        ) : (
          <div className="grid-3" style={{ gap: 10 }}>
            {filteredDepartments.map((dept) => (
              <div
                key={dept.id}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--surface-low)',
                  border: '1px solid var(--outline-variant)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>{dept.name}</strong>
                  {dept.code && <span className="status-pill neutral mono">{dept.code}</span>}
                </div>
                {(dept.head || dept.parentDepartment || dept.mailAlias) && (
                  <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 3, fontSize: 12, color: 'var(--on-surface-variant)' }}>
                    {dept.head && <div>Lead: <strong style={{ color: 'var(--on-surface)' }}>{dept.head}</strong></div>}
                    {dept.parentDepartment && <div>Parent: {dept.parentDepartment}</div>}
                    {dept.mailAlias && <div className="mono wrap-anywhere">{dept.mailAlias}</div>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Organization Holidays Card */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <CalendarDays size={16} color="var(--primary)" />
              Organization Holidays ({holidays.count || 0})
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              Annual holiday calendar returned by Zoho People
            </p>
          </div>
          <span className="status-pill holiday">{holidays.upcomingCount || 0} upcoming</span>
        </div>

        {(holidays.all || []).length === 0 ? (
          <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            No organization holidays returned by Zoho People yet.
          </div>
        ) : (
          <div className="grid-3" style={{ gap: 10 }}>
            {holidays.all.map((h) => (
              <div
                key={`${h.date}-${h.name}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--surface-low)',
                  border: '1px solid var(--outline-variant)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{h.name}</div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>
                    {h.dayName} · {h.shortDate} ({h.date})
                  </div>
                </div>
                <span className={`status-pill ${h.isToday ? 'present' : h.isUpcoming ? 'holiday' : 'neutral'}`} style={{ flexShrink: 0 }}>
                  {h.isToday ? 'Today' : h.daysUntil > 0 ? `In ${h.daysUntil}d` : `${Math.abs(h.daysUntil)}d ago`}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      )}

      {showTeamSection && (
        <>
      {/* Birthdays & New Hires 2-Column Row */}
      <div className="grid-2">
        {/* Birthdays Card */}
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
                <Cake size={16} color="var(--primary)" />
                Birthdays
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
                {nearbyBirthdays.length > 0
                  ? 'Today & upcoming 45 days across Zoho directory'
                  : 'Next scheduled birthdays from accessible Zoho records'}
              </p>
            </div>
            <span className="status-pill neutral">{shownBirthdays.length} listed</span>
          </div>

          {!birthdays.hasDobField ? (
            <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)', lineHeight: 1.55 }}>
              Date of Birth fields were not returned by Zoho People (P_EmployeeView). Your organization role may restrict directory birth-date visibility.
            </div>
          ) : shownBirthdays.length === 0 ? (
            <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)' }}>
              No team birthdays scheduled ({birthdays.allCount} profiles with DOB checked).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {shownBirthdays.map((b) => (
                <div
                  key={`${b.empId || b.email}-${b.nextOccurrenceIso}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: b.isToday ? 'var(--present-bg)' : 'var(--surface-low)',
                    border: `1px solid ${b.isToday ? 'var(--present-dot)' : 'var(--outline-variant)'}`,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <UserAvatar name={b.name} avatarUrl={b.avatarUrl} size={36} radius={18} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {b.name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {[b.designation, b.department].filter(Boolean).join(' · ') || b.empId}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="mono" style={{ fontSize: 12.5, fontWeight: 600 }}>{b.monthDayLabel}</div>
                    <span className={`status-pill ${b.isToday ? 'present' : 'holiday'}`} style={{ marginTop: 3 }}>
                      {b.isToday ? 'Today!' : `In ${b.daysUntil}d`}
                    </span>
                  </div>
                </div>
              ))}
              {isSelfOnlyDirectory && (
                <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', paddingTop: 2 }}>
                  Note: Your Zoho HR role grants self-only Employee form access, so only your own birthday is returned via the API.
                </div>
              )}
            </div>
          )}
        </section>

        {/* New Hires Card */}
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
                <UserPlus size={16} color="var(--primary)" />
                New Hires
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
                Team members who joined in the last {newHires.windowDays || 90} days
              </p>
            </div>
            <span className="status-pill neutral">{(newHires.recent || []).length} recent</span>
          </div>

          {!newHires.hasJoiningField ? (
            <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)', lineHeight: 1.55 }}>
              Date of Joining fields were not returned by Zoho People (P_EmployeeView). Your organization role may restrict full employee directory access.
            </div>
          ) : (newHires.recent || []).length === 0 ? (
            <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)', lineHeight: 1.55 }}>
              No new hires joined within the last {newHires.windowDays || 90} days across accessible Zoho profiles ({newHires.directoryCount} profile{newHires.directoryCount === 1 ? '' : 's'} returned by your Zoho HR role).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {newHires.recent.map((emp) => (
                <div
                  key={`${emp.empId || emp.email}-${emp.joiningDate}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: 'var(--surface-low)',
                    border: '1px solid var(--outline-variant)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <UserAvatar name={emp.name} avatarUrl={emp.avatarUrl} size={36} radius={18} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {emp.name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {[emp.designation, emp.department].filter(Boolean).join(' · ') || emp.empId}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="mono" style={{ fontSize: 12, fontWeight: 600 }}>{emp.shortJoiningDate}</div>
                    <span className="status-pill present" style={{ marginTop: 3 }}>
                      {emp.daysSinceJoin === 0 ? 'Joined today' : `${emp.daysSinceJoin}d ago`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Work Anniversaries Card */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Award size={16} color="var(--primary)" />
              Work Anniversaries
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              Service milestones derived from Zoho Date of Joining
            </p>
          </div>
          <span className="status-pill neutral">{shownAnniversaries.length} listed</span>
        </div>

        {shownAnniversaries.length === 0 ? (
          <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            No work anniversaries calculated across accessible profiles.
          </div>
        ) : (
          <div className="grid-3" style={{ gap: 10 }}>
            {shownAnniversaries.map((a) => (
              <div
                key={`${a.empId || a.email}-${a.nextOccurrenceIso}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: a.isToday ? 'var(--present-bg)' : 'var(--surface-low)',
                  border: `1px solid ${a.isToday ? 'var(--present-dot)' : 'var(--outline-variant)'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <UserAvatar name={a.name} avatarUrl={a.avatarUrl} size={34} radius={17} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.name}
                    </div>
                    <div className="mono" style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>
                      {a.yearsCompleting} yr{a.yearsCompleting === 1 ? '' : 's'} · {a.monthDayLabel}
                    </div>
                  </div>
                </div>
                <span className={`status-pill ${a.isToday ? 'present' : 'holiday'}`} style={{ flexShrink: 0 }}>
                  {a.isToday ? 'Today!' : `In ${a.daysUntil}d`}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      )}

      {showOrgSection && (
        <>
      {/* Zoho Home Dashboard Announcements */}
      <section className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Megaphone size={16} color="var(--primary)" />
              Zoho Dashboard Announcements
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              Company announcements &amp; home feed notices (<code className="mono">ZOHOPEOPLE.announcement.ALL</code>)
            </p>
          </div>
          {announcements.status === 'scope_required' && onOpenOAuthModal && (
            <button type="button" className="btn btn-secondary" onClick={onOpenOAuthModal}>
              <KeyRound size={14} />
              Update OAuth Scopes
            </button>
          )}
        </div>

        {announcements.status === 'scope_required' ? (
          <div className="alert-banner error" style={{ marginBottom: 0 }}>
            <span>
              <strong>Scope Needed:</strong> {announcements.errorMessage || 'Authorize ZOHOPEOPLE.announcement.ALL to sync Home Announcements.'}
            </span>
          </div>
        ) : (announcements.announcements || []).length === 0 ? (
          <div style={{ padding: 16, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            No active announcements returned from Zoho People Home Dashboard.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {announcements.announcements.map((a) => (
              <div
                key={a.id}
                style={{
                  padding: 12,
                  borderRadius: 10,
                  background: 'var(--surface-low)',
                  border: '1px solid var(--outline-variant)',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>{a.subject}</strong>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {a.isSticky && <span className="status-pill leave">Pinned</span>}
                    {a.postedDate && <span className="mono" style={{ fontSize: 11.5, color: 'var(--on-surface-variant)' }}>{a.postedDate}</span>}
                  </div>
                </div>
                {a.message && (
                  <div style={{ fontSize: 12.5, color: 'var(--on-surface-variant)', marginTop: 6, lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                    {a.message}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Performance: Goals & KRAs */}
      <section className="card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
              <Target size={16} color="var(--primary)" />
              Performance — Goals &amp; KRAs
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--on-surface-variant)' }}>
              Synced from Zoho People Performance v3 APIs (<code className="mono">ZOHOPEOPLE.performance.READ</code>)
            </p>
          </div>
          {performance.status === 'scope_required' && onOpenOAuthModal && (
            <button type="button" className="btn btn-secondary" onClick={onOpenOAuthModal}>
              <KeyRound size={14} />
              Update OAuth Scopes
            </button>
          )}
        </div>

        {performance.status === 'scope_required' ? (
          <div className="alert-banner error" style={{ marginBottom: 0 }}>
            <span>
              <strong>Scope Needed:</strong> {performance.errorMessage || 'Authorize ZOHOPEOPLE.performance.READ to sync Goals & KRAs.'}
            </span>
          </div>
        ) : performance.goals.length === 0 && performance.kras.length === 0 ? (
          <div style={{ padding: 18, borderRadius: 10, background: 'var(--surface-low)', border: '1px solid var(--outline-variant)', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            No Goals or KRAs returned for this Zoho account yet.
          </div>
        ) : (
          <div className="grid-2">
            {/* Goals */}
            <div>
              <h3 style={{ margin: '0 0 10px', fontSize: 13.5, fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                Goals ({performance.goals.length})
              </h3>
              {performance.goals.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--on-surface-variant)' }}>No goals assigned.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {performance.goals.map((g) => (
                    <div
                      key={g.id}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        background: 'var(--surface-low)',
                        border: '1px solid var(--outline-variant)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <strong style={{ fontSize: 13.5 }}>{g.title}</strong>
                        <span className="status-pill neutral">{g.status}</span>
                      </div>
                      {g.description && (
                        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginBottom: 8 }}>
                          {g.description}
                        </div>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--on-surface-variant)', marginBottom: 4 }}>
                        <span className="mono">{g.progress}% complete</span>
                        {g.dueDate && <span className="mono">Due {g.dueDate}</span>}
                      </div>
                      <div className="segmented-bar" style={{ height: 6 }}>
                        <div className="seg-morning" style={{ width: `${g.progress}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* KRAs */}
            <div>
              <h3 style={{ margin: '0 0 10px', fontSize: 13.5, fontWeight: 600, color: 'var(--on-surface-variant)' }}>
                Key Result Areas ({performance.kras.length})
              </h3>
              {performance.kras.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--on-surface-variant)' }}>No KRAs assigned.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {performance.kras.map((k) => (
                    <div
                      key={k.id}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        background: 'var(--surface-low)',
                        border: '1px solid var(--outline-variant)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: 13.5 }}>{k.title}</strong>
                        {k.weightage !== null && (
                          <span className="status-pill leave">Weight {k.weightage}%</span>
                        )}
                      </div>
                      {k.description && (
                        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 4 }}>
                          {k.description}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
        </>
      )}
    </div>
  );
}
