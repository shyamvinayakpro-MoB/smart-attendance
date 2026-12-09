import { ChevronLeft, ChevronRight, Menu, Moon, RefreshCw, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import UserAvatar from './UserAvatar.jsx';
import { formatRelativeSync } from '../utils/attendanceFormatters.js';

export default function TopBar({
  title,
  subtitle,
  stepperLabel,
  onPrevStep,
  onNextStep,
  onOpenMobileMenu,
  meta,
  connectedUser,
  theme,
  onToggleTheme,
  onSyncNow,
  onOpenProfile,
}) {
  const [relSync, setRelSync] = useState(() => formatRelativeSync(meta?.lastSyncedAt));

  useEffect(() => {
    setRelSync(formatRelativeSync(meta?.lastSyncedAt));
    const id = setInterval(() => {
      setRelSync(formatRelativeSync(meta?.lastSyncedAt));
    }, 15000);
    return () => clearInterval(id);
  }, [meta?.lastSyncedAt]);

  const isLive = meta?.source === 'live';
  const hasError = meta?.source === 'error' || Boolean(meta?.lastError);
  const displayName = connectedUser?.displayName || connectedUser?.email || 'Connect Zoho';

  return (
    <header className="top-header">
      <div className="header-title-group">
        <button
          type="button"
          className="icon-square-btn mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={17} />
        </button>
        <h1 className="header-h1">{title}</h1>
        {subtitle && (
          <>
            <span className="header-divider" />
            <span className="header-context">{subtitle}</span>
          </>
        )}
      </div>

      <div className="header-controls">
        {stepperLabel && (
          <div className="stepper-pill">
            <button type="button" className="stepper-btn" onClick={onPrevStep} aria-label="Previous">
              <ChevronLeft size={15} />
            </button>
            <span className="mono">{stepperLabel}</span>
            <button type="button" className="stepper-btn" onClick={onNextStep} aria-label="Next">
              <ChevronRight size={15} />
            </button>
          </div>
        )}

        <div className="sync-pill" title="Zoho People automatic synchronization status">
          <span className={`dot ${isLive ? 'green' : hasError ? 'red' : 'amber'}`} />
          <span>
            {isLive ? `Zoho Synced · ${relSync}` : hasError ? 'Sync Error' : 'Not Connected'}
          </span>
        </div>

        <button
          type="button"
          className="icon-square-btn"
          onClick={onSyncNow}
          disabled={meta?.isSyncing || meta?.requiresSetup}
          title="Sync Zoho attendance now"
          aria-label="Sync now"
        >
          <RefreshCw size={15} className={meta?.isSyncing ? 'spin' : ''} />
        </button>

        <button
          type="button"
          className="icon-square-btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        <button type="button" className="user-pill" onClick={onOpenProfile} title="Zoho Profile & Settings">
          <UserAvatar
            name={displayName}
            avatarUrl={connectedUser?.avatarUrl}
            size={24}
            radius={999}
          />
          <span className="user-pill-name">{displayName}</span>
        </button>
      </div>
    </header>
  );
}
