import {
  Activity,
  BarChart2,
  Building2,
  Calendar,
  CalendarCheck,
  Clock3,
  FileText,
  LayoutDashboard,
  LayoutGrid,
  Palmtree,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    title: 'My Space',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutGrid },
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'calendar', label: 'Calendar', icon: Calendar },
      { id: 'attendance', label: 'My Attendance', icon: CalendarCheck },
      { id: 'timeline', label: 'Timeline', icon: Activity },
      { id: 'weekly', label: 'Weekly Analytics', icon: BarChart2 },
      { id: 'leaves', label: 'Leave & Holidays', icon: Palmtree },
      { id: 'reports', label: 'Reports', icon: FileText },
    ],
  },
  {
    title: 'Team & Org',
    items: [
      { id: 'team', label: 'Team', icon: Users },
      { id: 'organization', label: 'Organization', icon: Building2 },
    ],
  },
  {
    title: 'System',
    items: [{ id: 'settings', label: 'Settings', icon: Settings }],
  },
];

export default function Sidebar({
  activeScreen,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  meta,
}) {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const statusText = meta?.source === 'live' ? 'Zoho People Live' : 'Zoho Not Connected';

  return (
    <>
      <div
        className={`drawer-backdrop ${mobileOpen ? 'open' : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div>
          <div className="sidebar-brand">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div className="brand-mark">
                <Clock3 size={18} />
              </div>
              {(!collapsed || mobileOpen) && (
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Smart Attendance
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--on-surface-variant)' }}>
                    Zoho People
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              className="stepper-btn"
              onClick={mobileOpen ? onCloseMobile : onToggleCollapse}
              aria-label={mobileOpen ? 'Close menu' : collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={mobileOpen ? 'Close menu' : collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed && !mobileOpen ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Main navigation">
            {NAV_GROUPS.map((group) => (
              <div key={group.title}>
                {(!collapsed || mobileOpen) && (
                  <div className="nav-section-label">{group.title}</div>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeScreen === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`nav-item ${active ? 'active' : ''}`}
                      onClick={() => {
                        onNavigate(item.id);
                        onCloseMobile?.();
                      }}
                      title={collapsed && !mobileOpen ? item.label : undefined}
                    >
                      <Icon size={17} style={{ flexShrink: 0 }} />
                      {(!collapsed || mobileOpen) && <span>{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {(!collapsed || mobileOpen) && (
          <div className="sidebar-footer">
            <div style={{ fontWeight: 600, color: meta?.source === 'live' ? 'var(--present-dot)' : 'var(--on-surface-variant)' }}>
              {statusText}
            </div>
            <div className="mono" style={{ fontSize: 11 }}>
              {timezone}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
