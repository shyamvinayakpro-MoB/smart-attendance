import {
  Activity,
  BarChart2,
  Calendar,
  CalendarCheck,
  Clock3,
  FileText,
  LayoutGrid,
  Palmtree,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Users,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'attendance', label: 'My Attendance', icon: CalendarCheck },
  { id: 'timeline', label: 'Timeline', icon: Activity },
  { id: 'weekly', label: 'Weekly Analytics', icon: BarChart2 },
  { id: 'calendar', label: 'Monthly Calendar', icon: Calendar },
  { id: 'leaves', label: 'Leave & Holidays', icon: Palmtree },
  { id: 'people', label: 'People & Goals', icon: Users },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'settings', label: 'Settings', icon: Settings },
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
            {NAV_ITEMS.map((item) => {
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
