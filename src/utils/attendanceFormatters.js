export function formatMins(totalMinutes) {
  const safe = Math.max(0, Math.round(totalMinutes || 0));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
}

export function formatSignedMins(deltaMinutes) {
  const sign = deltaMinutes >= 0 ? '+' : '-';
  return `${sign}${formatMins(Math.abs(deltaMinutes))}`;
}

export function formatLongDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatShortHumanDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatRelativeSync(isoString) {
  if (!isoString) return 'Not synced';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

export function getStatusVisual(day, policy) {
  const minThresholdMins = Math.round(((policy?.requiredDailyHours ?? 8) - 1.5) * 60);
  if (!day) return { pillClass: 'neutral', dotClass: 'muted', label: 'Not Logged' };
  if (day.category === 'incomplete') {
    return { pillClass: 'incomplete', dotClass: 'incomplete', label: 'Incomplete' };
  }
  if (day.category === 'leave') {
    return { pillClass: 'leave', dotClass: 'leave', label: day.leaveType || 'Leave' };
  }
  if (day.category === 'holiday') {
    return { pillClass: 'holiday', dotClass: 'violet', label: day.holidayName || 'Holiday' };
  }
  if (day.category === 'absent') {
    return { pillClass: 'error', dotClass: 'red', label: 'Absent' };
  }
  if (day.category === 'weekend') {
    return { pillClass: 'neutral', dotClass: 'muted', label: 'Weekend' };
  }
  if (day.category === 'present' || day.category === 'half_day') {
    if (day.isCurrentlyClockedIn) {
      return { pillClass: 'present', dotClass: 'green', label: 'Present · Checked In' };
    }
    if (day.effectiveWorkingMinutes > 0 && day.effectiveWorkingMinutes < minThresholdMins && !day.isToday) {
      return {
        pillClass: 'warning',
        dotClass: 'amber',
        label: `Below ${formatMins(minThresholdMins)}`,
      };
    }
    return { pillClass: 'present', dotClass: 'green', label: day.status || 'Present' };
  }
  return { pillClass: 'neutral', dotClass: 'muted', label: day.status || 'Not Logged' };
}

export function downloadCsv(filename, headers, rows) {
  const escape = (val) => {
    const s = String(val ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
