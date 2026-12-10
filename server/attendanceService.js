import { DEFAULT_POLICY } from './configStore.js';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Parses a Zoho duration string ("08:30", "08:15:30", "8.5", "-") into total minutes.
 */
export function parseDurationToMinutes(value) {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value * 60));
  }
  const str = String(value).trim();
  if (!str || str === '-' || str === '--' || str === 'N/A') return 0;

  const colonMatch = str.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (colonMatch) {
    const hrs = Number(colonMatch[1]);
    const mins = Number(colonMatch[2]);
    const secs = Number(colonMatch[3] || 0);
    return hrs * 60 + mins + Math.round(secs / 60);
  }

  const dec = Number(str);
  if (Number.isFinite(dec) && dec >= 0) {
    return Math.round(dec * 60);
  }

  return 0;
}

/**
 * Parses a Zoho timestamp string like:
 * - "03-Mar-2023 - 09:00 AM"
 * - "09-Dec-2026 09:05 AM"
 * - "2026-12-09 09:05:00"
 * - "09:05 AM"
 * Returns minutes from midnight (0..1439) and formatted 12h time, or null if placeholder.
 */
export function parseZohoTime(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s || s === '-' || s === '--' || s === 'N/A') return null;

  // 12-hour format anywhere in string: "09:05 AM" or "09:05:30 PM"
  const ampm = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)/i);
  if (ampm) {
    let hour = Number(ampm[1]);
    const min = Number(ampm[2]);
    const period = ampm[3].toUpperCase();
    if (period === 'PM' && hour < 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    const minutesOfDay = hour * 60 + min;
    return {
      minutesOfDay,
      displayTime: formatMinutesOfDay(minutesOfDay),
      raw: s,
    };
  }

  // 24-hour format: "2026-12-09 18:30:00" or "18:30"
  const h24 = s.match(/(?:^|\s)(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (h24) {
    const hour = Number(h24[1]);
    const min = Number(h24[2]);
    if (hour >= 0 && hour <= 23 && min >= 0 && min <= 59) {
      const minutesOfDay = hour * 60 + min;
      return {
        minutesOfDay,
        displayTime: formatMinutesOfDay(minutesOfDay),
        raw: s,
      };
    }
  }

  return null;
}

export function formatMinutesOfDay(minutesOfDay) {
  if (minutesOfDay === null || minutesOfDay === undefined || Number.isNaN(minutesOfDay)) return '-';
  const wrapped = ((Math.round(minutesOfDay) % 1440) + 1440) % 1440;
  const h24 = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

export function formatMinutes(totalMinutes) {
  const safe = Math.max(0, Math.round(totalMinutes || 0));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

export function formatSignedMinutes(deltaMinutes) {
  const sign = deltaMinutes >= 0 ? '+' : '-';
  return `${sign}${formatMinutes(Math.abs(deltaMinutes))}`;
}

export function toHoursDecimal(totalMinutes) {
  return Math.round(((totalMinutes || 0) / 60) * 100) / 100;
}

export function parseIsoDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatIsoDate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(iso, deltaDays) {
  const d = parseIsoDate(iso);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return formatIsoDate(d);
}

export function formatShortDate(iso) {
  const d = parseIsoDate(iso);
  return `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function getWeekBounds(isoDate) {
  const d = parseIsoDate(isoDate);
  const utcDay = d.getUTCDay();
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);

  const weekStart = formatIsoDate(monday);
  const weekEnd = formatIsoDate(sunday);

  const tmp = new Date(Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate()));
  tmp.setUTCDate(tmp.getUTCDate() + 4 - (tmp.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const isoWeek = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);

  return {
    weekStart,
    weekEnd,
    isoWeek,
    label: `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`,
  };
}

export function listRecentWeeks(anchorIsoDate, count = 6) {
  const current = getWeekBounds(anchorIsoDate);
  const weeks = [];
  for (let i = 0; i < count; i++) {
    const start = addDaysIso(current.weekStart, -7 * i);
    weeks.push(getWeekBounds(start));
  }
  return weeks;
}

export function getMonthBounds(isoDate) {
  const d = parseIsoDate(isoDate);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const first = new Date(Date.UTC(y, m, 1));
  const last = new Date(Date.UTC(y, m + 1, 0));
  return {
    monthKey: `${y}-${String(m + 1).padStart(2, '0')}`,
    monthLabel: `${MONTH_NAMES[m]} ${y}`,
    monthStart: formatIsoDate(first),
    monthEnd: formatIsoDate(last),
  };
}

export function classifyDayStatus(rawStatus) {
  const s = String(rawStatus || '').trim();
  const lower = s.toLowerCase();

  if (!s || lower === '-') {
    return { category: 'unlogged', label: 'Not Logged' };
  }
  if (lower.includes('incomplete') || lower.includes('missed') || lower.includes('missing')) {
    return { category: 'incomplete', label: s };
  }
  if (lower.includes('half')) {
    return { category: 'half_day', label: s };
  }
  if (
    lower === 'present' ||
    lower.includes('work from home') ||
    lower === 'wfh' ||
    lower.includes('on duty')
  ) {
    return { category: 'present', label: s };
  }
  if (
    lower.includes('leave') ||
    lower.includes('sick') ||
    lower.includes('casual') ||
    lower.includes('earned') ||
    lower.includes('pto') ||
    lower.includes('vacation')
  ) {
    return { category: 'leave', label: s };
  }
  if (lower.includes('holiday')) {
    return { category: 'holiday', label: s };
  }
  if (lower.includes('weekend') || lower.includes('rest')) {
    return { category: 'weekend', label: s };
  }
  if (lower.includes('absent')) {
    return { category: 'absent', label: s };
  }

  return { category: 'other', label: s };
}

function normalizeAnyDateToIso(val) {
  if (!val) return null;
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // Explicit DD/MM/YYYY or DD-MM-YYYY (used by Zoho People India/Asia orgs)
  const dmy = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return formatIsoDate(parsed);
  }
  return null;
}

function extractLeaveTypeName(rec) {
  if (rec?.leave_type && typeof rec.leave_type === 'object') {
    return rec.leave_type.name || rec.leave_type.type || 'Leave';
  }
  return String(rec.leaveType || rec.Leavetype || rec.LeaveType || rec.leave_type || 'Leave');
}

function buildLeaveLookup(leaveRecords = []) {
  const lookup = new Map();
  for (const rec of leaveRecords) {
    if (!rec || typeof rec !== 'object') continue;
    const empIdKey = String(
      rec.employee?.id || rec.employeeId || rec.EmployeeId || rec.empId || ''
    ).toLowerCase();
    const emailKey = String(
      rec.TeamEmailID || rec.emailId || rec.EmployeeEmail || ''
    ).toLowerCase();
    const leaveType = extractLeaveTypeName(rec);
    const approvalStatus = String(
      rec.approval_status || rec.approvalStatus || rec.ApprovalStatus || 'Approved'
    );

    if (rec.days && typeof rec.days === 'object') {
      for (const [rawDay, dayInfo] of Object.entries(rec.days)) {
        const dayIso = normalizeAnyDateToIso(rawDay);
        if (!dayIso) continue;
        const leaveCount = Number(dayInfo?.leave_count ?? dayInfo?.LeaveCount ?? 1) || 1;
        const payload = { leaveType, approvalStatus, leaveCount };
        if (empIdKey) lookup.set(`${empIdKey}|${dayIso}`, payload);
        if (emailKey) lookup.set(`${emailKey}|${dayIso}`, payload);
        lookup.set(`*|${dayIso}`, payload);
      }
      continue;
    }

    const fromIso = normalizeAnyDateToIso(rec.fromDate || rec.From || rec.from || rec.from_date);
    const toIso = normalizeAnyDateToIso(rec.toDate || rec.To || rec.to || rec.to_date || fromIso);
    if (!fromIso) continue;

    let cursor = fromIso;
    const end = toIso || fromIso;
    let guard = 0;
    while (cursor <= end && guard < 90) {
      const payload = { leaveType, approvalStatus, leaveCount: 1 };
      if (empIdKey) lookup.set(`${empIdKey}|${cursor}`, payload);
      if (emailKey) lookup.set(`${emailKey}|${cursor}`, payload);
      lookup.set(`*|${cursor}`, payload);
      cursor = addDaysIso(cursor, 1);
      guard++;
    }
  }
  return lookup;
}

function buildHolidayLookup(holidayRecords = []) {
  const lookup = new Map();
  for (const h of holidayRecords) {
    const name = h.Name || h.Remarks || h.description || 'Company Holiday';
    if (h.days && typeof h.days === 'object') {
      for (const dateStr of Object.keys(h.days)) {
        const iso = normalizeAnyDateToIso(dateStr);
        if (iso) lookup.set(iso, name);
      }
      continue;
    }
    const fromIso = normalizeAnyDateToIso(h.Date || h.from_date);
    const toIso = normalizeAnyDateToIso(h.to_date || fromIso);
    if (!fromIso) continue;
    let cursor = fromIso;
    let guard = 0;
    while (cursor <= (toIso || fromIso) && guard < 31) {
      lookup.set(cursor, name);
      cursor = addDaysIso(cursor, 1);
      guard++;
    }
  }
  return lookup;
}

/**
 * Analyzes Zoho `getAttendanceEntries` payload into chronological events,
 * multi-session working hours, break durations, expected checkout, and incomplete flags.
 */
export function analyzeDayPunches(rawPayload, dateIso, options = {}) {
  const policy = { ...DEFAULT_POLICY, ...(options.policy || {}) };
  const todayIso = options.todayIso || new Date().toISOString().slice(0, 10);
  const nowMinutesOfDay =
    options.nowMinutesOfDay !== undefined
      ? options.nowMinutesOfDay
      : getLocalMinutesOfDay();
  const isToday = dateIso === todayIso;
  const isPastDay = dateIso < todayIso;

  const requiredDailyMinutes = Math.round(policy.requiredDailyHours * 60);
  const expectedOfficeMinutes = Math.round(policy.expectedOfficeHours * 60);

  if (!rawPayload || typeof rawPayload !== 'object') {
    return {
      hasRawPunches: false,
      sessions: [],
      timelineEvents: [],
      firstEntry: null,
      lastExit: null,
      officeDurationMinutes: 0,
      effectiveWorkingMinutes: 0,
      breakMinutes: 0,
      isIncomplete: false,
      incompleteReason: null,
      isCurrentlyClockedIn: false,
      remainingDailyMinutes: requiredDailyMinutes,
      extraDailyMinutes: 0,
      expectedCheckout8h: null,
      expectedCheckout9h: null,
      isLateArrival: false,
      lateByMinutes: 0,
    };
  }

  const rawEntries = Array.isArray(rawPayload.entries)
    ? rawPayload.entries
    : Array.isArray(rawPayload.Entries)
      ? rawPayload.Entries
      : [];

  const sessions = [];
  const timelineEvents = [];
  let effectiveWorkingMinutes = 0;
  let gapBreakMinutes = 0;
  let isIncomplete = false;
  let incompleteReason = null;
  let isCurrentlyClockedIn = false;
  let firstEntryMinutes = null;
  let lastExitMinutes = null;

  for (let idx = 0; idx < rawEntries.length; idx++) {
    const item = rawEntries[idx] || {};
    const rawIn = item.checkIn || item.checkInTime || item.punch_in?.punch || null;
    const rawOut = item.checkOut || item.checkOutTime || item.punch_out?.punch || null;
    const inParsed = parseZohoTime(rawIn);
    const outParsed = parseZohoTime(rawOut);

    const inLocation = item.checkIn_Location || item.punch_in?.location || '-';
    const inBuilding = item.checkIn_Building && item.checkIn_Building !== '-' ? item.checkIn_Building : null;
    const inSource = item.sourceOfPunchIn || item.punch_in?.source || 'Zoho People';
    const outLocation = item.checkOut_Location || item.punch_out?.location || '-';
    const outBuilding = item.checkOut_Building && item.checkOut_Building !== '-' ? item.checkOut_Building : null;
    const outSource = item.sourceOfPunchOut || item.punch_out?.source || 'Zoho People';

    // If there was a prior completed session, compute the break gap before this Check-In
    if (idx > 0 && inParsed && sessions[sessions.length - 1]?.outMinutes !== null) {
      const prevOut = sessions[sessions.length - 1].outMinutes;
      if (inParsed.minutesOfDay >= prevOut) {
        const breakMins = inParsed.minutesOfDay - prevOut;
        gapBreakMinutes += breakMins;
        if (breakMins > 0) {
          timelineEvents.push({
            id: `break-${idx}`,
            type: 'break',
            label: 'Break',
            time: `${formatMinutesOfDay(prevOut)} – ${inParsed.displayTime}`,
            durationMinutes: breakMins,
            durationFormatted: formatMinutes(breakMins),
            location: '-',
            source: 'Derived from punch gap',
          });
        }
      }
    }

    if (inParsed) {
      if (firstEntryMinutes === null || inParsed.minutesOfDay < firstEntryMinutes) {
        firstEntryMinutes = inParsed.minutesOfDay;
      }
      timelineEvents.push({
        id: `in-${idx}`,
        type: 'check_in',
        label: idx === 0 ? 'First Check-In' : 'Check-In (Resume)',
        time: inParsed.displayTime,
        minutesOfDay: inParsed.minutesOfDay,
        location: inBuilding ? `${inLocation} (${inBuilding})` : inLocation,
        source: inSource,
      });
    }

    if (inParsed && outParsed) {
      let dur = outParsed.minutesOfDay - inParsed.minutesOfDay;
      if (dur < 0) dur += 1440; // overnight shift guard
      effectiveWorkingMinutes += dur;
      if (lastExitMinutes === null || outParsed.minutesOfDay > lastExitMinutes) {
        lastExitMinutes = outParsed.minutesOfDay;
      }

      sessions.push({
        index: idx + 1,
        inTime: inParsed.displayTime,
        outTime: outParsed.displayTime,
        inMinutes: inParsed.minutesOfDay,
        outMinutes: outParsed.minutesOfDay,
        durationMinutes: dur,
        durationFormatted: formatMinutes(dur),
        status: 'completed',
      });

      timelineEvents.push({
        id: `out-${idx}`,
        type: 'check_out',
        label: idx === rawEntries.length - 1 ? 'Check-Out' : 'Check-Out (Break)',
        time: outParsed.displayTime,
        minutesOfDay: outParsed.minutesOfDay,
        durationMinutes: dur,
        durationFormatted: formatMinutes(dur),
        location: outBuilding ? `${outLocation} (${outBuilding})` : outLocation,
        source: outSource,
      });
    } else if (inParsed && !outParsed) {
      if (isToday && nowMinutesOfDay >= inParsed.minutesOfDay) {
        const liveElapsed = nowMinutesOfDay - inParsed.minutesOfDay;
        effectiveWorkingMinutes += liveElapsed;
        isCurrentlyClockedIn = true;

        sessions.push({
          index: idx + 1,
          inTime: inParsed.displayTime,
          outTime: 'Active now',
          inMinutes: inParsed.minutesOfDay,
          outMinutes: null,
          durationMinutes: liveElapsed,
          durationFormatted: formatMinutes(liveElapsed),
          status: 'active',
        });

        timelineEvents.push({
          id: `active-${idx}`,
          type: 'active_session',
          label: 'Currently Clocked In',
          time: `Since ${inParsed.displayTime}`,
          durationMinutes: liveElapsed,
          durationFormatted: `${formatMinutes(liveElapsed)} elapsed`,
          location: inLocation,
          source: inSource,
        });
      } else if (isPastDay) {
        // NEVER invent a checkout time for past incomplete days
        isIncomplete = true;
        incompleteReason = `Missing check-out punch for session #${idx + 1} (checked in at ${inParsed.displayTime})`;

        sessions.push({
          index: idx + 1,
          inTime: inParsed.displayTime,
          outTime: 'Missing',
          inMinutes: inParsed.minutesOfDay,
          outMinutes: null,
          durationMinutes: 0,
          durationFormatted: 'Incomplete',
          status: 'incomplete',
        });

        timelineEvents.push({
          id: `incomplete-${idx}`,
          type: 'incomplete',
          label: 'Missing Check-Out Punch',
          time: 'Not recorded',
          location: '-',
          source: 'Flagged for review',
        });
      }
    } else if (!inParsed && outParsed) {
      isIncomplete = true;
      incompleteReason = `Missing check-in punch for session #${idx + 1} (checked out at ${outParsed.displayTime})`;
      if (lastExitMinutes === null || outParsed.minutesOfDay > lastExitMinutes) {
        lastExitMinutes = outParsed.minutesOfDay;
      }
      timelineEvents.push({
        id: `incomplete-in-${idx}`,
        type: 'incomplete',
        label: 'Missing Check-In Punch',
        time: 'Not recorded',
        location: '-',
        source: 'Flagged for review',
      });
      timelineEvents.push({
        id: `out-${idx}`,
        type: 'check_out',
        label: 'Check-Out',
        time: outParsed.displayTime,
        minutesOfDay: outParsed.minutesOfDay,
        location: outLocation,
        source: outSource,
      });
    }
  }

  // Fallback to Zoho top-level firstIn / lastOut if entries array was empty
  const topFirst = parseZohoTime(rawPayload.firstIn);
  const topLast = parseZohoTime(rawPayload.lastOut);
  if (firstEntryMinutes === null && topFirst) firstEntryMinutes = topFirst.minutesOfDay;
  if (lastExitMinutes === null && topLast) lastExitMinutes = topLast.minutesOfDay;

  if (rawEntries.length === 0 && topFirst && !topLast && isPastDay) {
    isIncomplete = true;
    incompleteReason = `Missing check-out punch (first check-in at ${topFirst.displayTime})`;
  }

  const zohoUnpaidBreak = parseDurationToMinutes(rawPayload.unPaidBreak);
  const zohoPaidBreak = parseDurationToMinutes(rawPayload.paidBreak);
  const breakMinutes = Math.max(gapBreakMinutes, zohoUnpaidBreak + zohoPaidBreak);

  let officeDurationMinutes = 0;
  if (firstEntryMinutes !== null) {
    if (isCurrentlyClockedIn) {
      officeDurationMinutes = Math.max(0, nowMinutesOfDay - firstEntryMinutes);
    } else if (lastExitMinutes !== null) {
      officeDurationMinutes =
        lastExitMinutes >= firstEntryMinutes
          ? lastExitMinutes - firstEntryMinutes
          : lastExitMinutes + 1440 - firstEntryMinutes;
    }
  }

  // If Zoho reports totalHrs when entries didn't capture full spans, ensure we respect non-break working mins
  const zohoTotalMins = parseDurationToMinutes(rawPayload.totalHrs);
  if (rawEntries.length === 0 && zohoTotalMins > 0 && !isIncomplete) {
    effectiveWorkingMinutes = Math.max(0, zohoTotalMins - zohoUnpaidBreak);
  }

  const remainingDailyMinutes = Math.max(0, requiredDailyMinutes - effectiveWorkingMinutes);
  const extraDailyMinutes = Math.max(0, effectiveWorkingMinutes - requiredDailyMinutes);

  let expectedCheckout8h = null;
  let expectedCheckout9h = null;
  if (firstEntryMinutes !== null) {
    expectedCheckout9h = formatMinutesOfDay(firstEntryMinutes + expectedOfficeMinutes);
    if (isCurrentlyClockedIn) {
      expectedCheckout8h = formatMinutesOfDay(nowMinutesOfDay + remainingDailyMinutes);
    } else if (effectiveWorkingMinutes >= requiredDailyMinutes && lastExitMinutes !== null) {
      expectedCheckout8h = formatMinutesOfDay(lastExitMinutes);
    } else {
      expectedCheckout8h = formatMinutesOfDay(firstEntryMinutes + requiredDailyMinutes + breakMinutes);
    }
  }

  // Late arrival detection against shiftStartTime + lateGraceMinutes
  const [shiftH, shiftM] = policy.shiftStartTime.split(':').map(Number);
  const shiftDeadline = shiftH * 60 + shiftM + Number(policy.lateGraceMinutes || 0);
  const isLateArrival = firstEntryMinutes !== null && firstEntryMinutes > shiftDeadline;
  const lateByMinutes = isLateArrival ? firstEntryMinutes - (shiftH * 60 + shiftM) : 0;

  return {
    hasRawPunches: rawEntries.length > 0 || Boolean(topFirst),
    sessions,
    timelineEvents,
    firstEntry: firstEntryMinutes !== null ? formatMinutesOfDay(firstEntryMinutes) : null,
    firstEntryMinutes,
    lastExit: lastExitMinutes !== null ? formatMinutesOfDay(lastExitMinutes) : null,
    lastExitMinutes,
    officeDurationMinutes,
    officeDurationFormatted: formatMinutes(officeDurationMinutes),
    effectiveWorkingMinutes,
    effectiveWorkingFormatted: formatMinutes(effectiveWorkingMinutes),
    breakMinutes,
    breakFormatted: formatMinutes(breakMinutes),
    isIncomplete,
    incompleteReason,
    isCurrentlyClockedIn,
    remainingDailyMinutes,
    remainingDailyFormatted: formatMinutes(remainingDailyMinutes),
    extraDailyMinutes,
    extraDailyFormatted: formatMinutes(extraDailyMinutes),
    expectedCheckout8h,
    expectedCheckout9h,
    isLateArrival,
    lateByMinutes,
  };
}

function getLocalMinutesOfDay() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function resolveRawEmployees(reportResult, employeeDirectory) {
  const rawEmployees = [];
  for (let idx = 0; idx < reportResult.length; idx++) {
    const item = reportResult[idx] || {};
    const details = item.attendanceDetails || (looksLikeDateMap(item) ? item : null);
    if (!details || typeof details !== 'object') continue;

    const rawEmpId = String(item.empId || item.employeeId || item.EmployeeId || item.erecno || `EMP-${idx + 1}`);
    const rawEmail = String(item.emailId || item.EmailID || item.employeeMail || '').toLowerCase();
    const dirMatch =
      employeeDirectory.get(rawEmpId) ||
      employeeDirectory.get(rawEmail) ||
      (reportResult.length === 1 ? employeeDirectory.get('*') : null);

    rawEmployees.push({
      empId: dirMatch?.empId || rawEmpId,
      email: dirMatch?.email || rawEmail || '',
      name:
        dirMatch?.name ||
        item.employeeName ||
        item.EmployeeName ||
        item.name ||
        rawEmail ||
        `Employee ${rawEmpId}`,
      department: dirMatch?.department || item.department || '',
      designation: dirMatch?.designation || item.designation || '',
      location: dirMatch?.location || '',
      reportingManager: dirMatch?.reportingManager || '',
      workstation: dirMatch?.workstation || '',
      photoUrl: dirMatch?.photoUrl || '',
      details,
    });
  }
  return rawEmployees;
}

/**
 * Normalizes a custom [from, to] date range (up to 1850 days) for Reports.
 */
export function normalizeCustomRangeDays({
  reportResult = [],
  leaveEntries = [],
  holidayEntries = [],
  employeeDirectory = new Map(),
  policy = DEFAULT_POLICY,
  from,
  to,
  todayIso,
  targetEmpId,
}) {
  const effectivePolicy = { ...DEFAULT_POLICY, ...policy };
  const workingDaysSet = new Set(effectivePolicy.workingDays || [1, 2, 3, 4, 5]);
  const requiredDailyMinutes = Math.round(effectivePolicy.requiredDailyHours * 60);
  const leaveLookup = buildLeaveLookup(leaveEntries);
  const holidayLookup = buildHolidayLookup(holidayEntries);
  const rawEmployees = resolveRawEmployees(reportResult, employeeDirectory);

  const emp =
    (targetEmpId && rawEmployees.find((e) => e.empId === targetEmpId)) ||
    rawEmployees[0] ||
    null;

  if (!emp) return [];

  const cappedEnd = to > todayIso ? todayIso : to;
  const days = [];
  let cursor = from;
  let guard = 0;

  while (cursor <= cappedEnd && guard < 1850) {
    days.push(
      buildNormalizedDay({
        emp,
        dateIso: cursor,
        todayIso,
        workingDaysSet,
        leaveLookup,
        holidayLookup,
        detailedPunchPayload: null,
        policy: effectivePolicy,
        requiredDailyMinutes,
      })
    );
    cursor = addDaysIso(cursor, 1);
    guard++;
  }

  return days.sort((a, b) => (a.date < b.date ? 1 : -1));
}

/**
 * Normalizes Zoho People Attendance (`getUserReport`), Today/Detail Punches (`getAttendanceEntries`),
 * Leaves, and Holidays into complete Dashboard, Timeline, Weekly, Monthly, and History models.
 */
export function normalizeZohoAttendance({
  reportResult = [],
  leaveEntries = [],
  holidayEntries = [],
  detailedPunchesByEmpDate = new Map(),
  employeeDirectory = new Map(),
  policy = DEFAULT_POLICY,
  anchorDate,
}) {
  const effectivePolicy = { ...DEFAULT_POLICY, ...policy };
  const workingDaysSet = new Set(effectivePolicy.workingDays || [1, 2, 3, 4, 5]);
  const requiredDailyMinutes = Math.round(effectivePolicy.requiredDailyHours * 60);
  const weeklyTargetMinutes = Math.round(effectivePolicy.weeklyTargetHours * 60);

  const weeks = listRecentWeeks(anchorDate, 6);
  const monthBounds = getMonthBounds(anchorDate);
  const leaveLookup = buildLeaveLookup(leaveEntries);
  const holidayLookup = buildHolidayLookup(holidayEntries);
  const rawEmployees = resolveRawEmployees(reportResult, employeeDirectory);

  // Collect full date range needed (from oldest week start to max(newest week end, monthEnd))
  const rangeStart = weeks[weeks.length - 1].weekStart < monthBounds.monthStart
    ? weeks[weeks.length - 1].weekStart
    : monthBounds.monthStart;
  const rangeEnd = weeks[0].weekEnd > monthBounds.monthEnd ? weeks[0].weekEnd : monthBounds.monthEnd;

  const employeeRecords = rawEmployees.map((emp) => {
    const dayMap = new Map();
    let cursor = rangeStart;
    let guard = 0;

    while (cursor <= rangeEnd && guard < 120) {
      const dayRec = buildNormalizedDay({
        emp,
        dateIso: cursor,
        todayIso: anchorDate,
        workingDaysSet,
        leaveLookup,
        holidayLookup,
        detailedPunchPayload:
          detailedPunchesByEmpDate.get(`${emp.empId}|${cursor}`) ||
          detailedPunchesByEmpDate.get(`${emp.email}|${cursor}`) ||
          null,
        policy: effectivePolicy,
        requiredDailyMinutes,
      });
      dayMap.set(cursor, dayRec);
      cursor = addDaysIso(cursor, 1);
      guard++;
    }

    // Monthly statistics (from monthStart to min(anchorDate, monthEnd) for elapsed, plus full month calendar)
    const monthDays = [];
    let mCursor = monthBounds.monthStart;
    let mGuard = 0;
    while (mCursor <= monthBounds.monthEnd && mGuard < 35) {
      const rec = dayMap.get(mCursor);
      if (rec) monthDays.push(rec);
      mCursor = addDaysIso(mCursor, 1);
      mGuard++;
    }

    const monthlyStats = computeRangeStats(
      monthDays.filter((d) => d.date <= anchorDate),
      effectivePolicy
    );

    const todaySummary = dayMap.get(anchorDate) || null;

    // History list (all days up to anchorDate, newest first)
    const historyDays = Array.from(dayMap.values())
      .filter((d) => d.date <= anchorDate)
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    return {
      empId: emp.empId,
      email: emp.email,
      name: emp.name,
      department: emp.department,
      designation: emp.designation,
      location: emp.location,
      reportingManager: emp.reportingManager,
      workstation: emp.workstation,
      photoUrl: emp.photoUrl,
      avatarUrl: emp.photoUrl ? `/api/zoho/avatar?empId=${encodeURIComponent(emp.empId)}` : null,
      todaySummary,
      monthlyStats: {
        ...monthlyStats,
        monthLabel: monthBounds.monthLabel,
        monthStart: monthBounds.monthStart,
        monthEnd: monthBounds.monthEnd,
      },
      monthCalendarDays: monthDays,
      historyDays,
      dayMap,
    };
  });

  // Build week-by-week summaries
  const weeklySummaries = weeks.map((week) => {
    const employeeWeeks = employeeRecords.map((emp) => {
      const dailyLogs = [];
      for (let i = 0; i < 7; i++) {
        const dIso = addDaysIso(week.weekStart, i);
        dailyLogs.push(emp.dayMap.get(dIso));
      }

      const stats = computeRangeStats(dailyLogs, effectivePolicy);
      const completed40h = stats.effectiveWorkingMinutes >= weeklyTargetMinutes;
      const deltaMinutes = stats.effectiveWorkingMinutes - weeklyTargetMinutes;
      const progressPct = Math.min(
        100,
        Math.round((stats.effectiveWorkingMinutes / weeklyTargetMinutes) * 1000) / 10
      );

      return {
        empId: emp.empId,
        email: emp.email,
        name: emp.name,
        department: emp.department,
        designation: emp.designation,
        weekStart: week.weekStart,
        weekEnd: week.weekEnd,
        isoWeek: week.isoWeek,
        ...stats,
        totalWorkingMinutes: stats.effectiveWorkingMinutes,
        totalWorkingFormatted: formatMinutes(stats.effectiveWorkingMinutes),
        totalWorkingDecimal: toHoursDecimal(stats.effectiveWorkingMinutes),
        totalSpanMinutes: stats.officeDurationMinutes,
        totalSpanFormatted: formatMinutes(stats.officeDurationMinutes),
        targetHours: effectivePolicy.weeklyTargetHours,
        targetMinutes: weeklyTargetMinutes,
        completed40h,
        statusColor: completed40h ? 'green' : 'red',
        statusLabel: completed40h
          ? `${effectivePolicy.weeklyTargetHours}h Completed`
          : `Under ${effectivePolicy.weeklyTargetHours}h`,
        deltaMinutes,
        deltaFormatted: formatSignedMinutes(deltaMinutes),
        progressPct,
        dailyLogs,
      };
    });

    const totalWorkingMinutes = employeeWeeks.reduce((s, e) => s + e.effectiveWorkingMinutes, 0);
    const compliantCount = employeeWeeks.filter((e) => e.completed40h).length;

    return {
      ...week,
      employeeCount: employeeWeeks.length,
      compliantCount,
      nonCompliantCount: employeeWeeks.length - compliantCount,
      totalWorkingMinutes,
      totalWorkingFormatted: formatMinutes(totalWorkingMinutes),
      employees: employeeWeeks,
    };
  });

  return {
    policy: effectivePolicy,
    anchorDate,
    employees: employeeRecords.map((e) => ({
      empId: e.empId,
      email: e.email,
      name: e.name,
      department: e.department,
      designation: e.designation,
      location: e.location,
      reportingManager: e.reportingManager,
      workstation: e.workstation,
      photoUrl: e.photoUrl,
      avatarUrl: e.avatarUrl,
      todaySummary: e.todaySummary,
      monthlyStats: e.monthlyStats,
      monthCalendarDays: e.monthCalendarDays,
      historyDays: e.historyDays,
    })),
    weeks: weeklySummaries,
  };
}

function buildNormalizedDay({
  emp,
  dateIso,
  todayIso,
  workingDaysSet,
  leaveLookup,
  holidayLookup,
  detailedPunchPayload,
  policy,
  requiredDailyMinutes,
}) {
  const utcDay = parseIsoDate(dateIso).getUTCDay();
  const dayName = DAY_NAMES[utcDay];
  const isWorkingDay = workingDaysSet.has(utcDay);
  const isWeekend = !isWorkingDay;
  const isToday = dateIso === todayIso;
  const isPastDay = dateIso < todayIso;

  const dayEntry = emp.details?.[dateIso] || null;
  const holidayName = holidayLookup.get(dateIso) || null;
  const leaveMeta =
    leaveLookup.get(`${emp.empId.toLowerCase()}|${dateIso}`) ||
    leaveLookup.get(`${emp.email.toLowerCase()}|${dateIso}`) ||
    leaveLookup.get(`*|${dateIso}`) ||
    null;

  const rawStatus =
    dayEntry?.Status ||
    (holidayName ? 'Holiday' : leaveMeta ? 'Leave' : isWeekend ? 'Weekend' : '-');

  let classified = classifyDayStatus(rawStatus);
  if (holidayName && classified.category === 'unlogged') {
    classified = { category: 'holiday', label: holidayName };
  }

  // Analyze detailed punches if present, or synthesize entry from getUserReport FirstIn/LastOut
  const punchAnalysis = detailedPunchPayload
    ? analyzeDayPunches(detailedPunchPayload, dateIso, { policy, todayIso })
    : analyzeDayPunches(
        dayEntry && (dayEntry.FirstIn !== '-' || dayEntry.LastOut !== '-')
          ? {
              firstIn: dayEntry.FirstIn,
              lastOut: dayEntry.LastOut,
              paidBreak: dayEntry.paidBreak,
              unPaidBreak: dayEntry.unPaidBreak,
              entries:
                dayEntry.FirstIn && dayEntry.FirstIn !== '-'
                  ? [
                      {
                        checkIn: dayEntry.FirstIn,
                        checkOut: dayEntry.LastOut && dayEntry.LastOut !== '-' ? dayEntry.LastOut : null,
                        checkIn_Location: dayEntry.FirstIn_Location || '-',
                        checkOut_Location: dayEntry.LastOut_Location || '-',
                        sourceOfPunchIn: 'Zoho Report',
                        sourceOfPunchOut: 'Zoho Report',
                      },
                    ]
                  : [],
            }
          : null,
        dateIso,
        { policy, todayIso }
      );

  // Determine effective working minutes & break minutes from punches or report
  const reportWorkingMins = parseDurationToMinutes(dayEntry?.WorkingHours);
  const reportTotalMins = parseDurationToMinutes(dayEntry?.TotalHours);
  const reportUnpaidBreak = parseDurationToMinutes(dayEntry?.unPaidBreak);
  const reportPaidBreak = parseDurationToMinutes(dayEntry?.paidBreak);

  let effectiveWorkingMinutes = punchAnalysis.hasRawPunches
    ? punchAnalysis.effectiveWorkingMinutes
    : reportWorkingMins > 0
      ? reportWorkingMins
      : Math.max(0, reportTotalMins - reportUnpaidBreak);

  // If Zoho's getUserReport explicitly gave WorkingHours and no detailed sessions override it
  if (!detailedPunchPayload && reportWorkingMins > 0 && !punchAnalysis.isIncomplete) {
    effectiveWorkingMinutes = reportWorkingMins;
  }

  let breakMinutes = punchAnalysis.breakMinutes;
  if (breakMinutes === 0 && (reportUnpaidBreak > 0 || reportPaidBreak > 0)) {
    breakMinutes = reportUnpaidBreak + reportPaidBreak;
  }
  if (breakMinutes === 0 && punchAnalysis.officeDurationMinutes > effectiveWorkingMinutes) {
    breakMinutes = punchAnalysis.officeDurationMinutes - effectiveWorkingMinutes;
  }

  // Missing checkout check for past days where status looked Present
  let isIncomplete = punchAnalysis.isIncomplete;
  let incompleteReason = punchAnalysis.incompleteReason;
  if (
    isPastDay &&
    !isIncomplete &&
    (classified.category === 'present' || classified.category === 'half_day') &&
    dayEntry?.FirstIn &&
    dayEntry.FirstIn !== '-' &&
    (!dayEntry.LastOut || dayEntry.LastOut === '-')
  ) {
    isIncomplete = true;
    incompleteReason = `Missing check-out punch (checked in at ${dayEntry.FirstIn})`;
    effectiveWorkingMinutes = 0; // Do not invent checkout time
  }

  if (isIncomplete) {
    classified = { category: 'incomplete', label: 'Incomplete' };
  }

  // If today is still in progress and clocked in, override category display cleanly
  let currentStatusLabel = classified.label;
  if (isToday && punchAnalysis.isCurrentlyClockedIn) {
    classified = { category: 'present', label: 'Clocked In' };
    currentStatusLabel = 'Clocked In';
  }

  const officeDurationMinutes =
    punchAnalysis.officeDurationMinutes > 0
      ? punchAnalysis.officeDurationMinutes
      : reportTotalMins;

  const remainingDailyMinutes = Math.max(0, requiredDailyMinutes - effectiveWorkingMinutes);
  const extraDailyMinutes = Math.max(0, effectiveWorkingMinutes - requiredDailyMinutes);

  return {
    date: dateIso,
    shortDate: formatShortDate(dateIso),
    dayName,
    isWeekend,
    isWorkingDay,
    isToday,
    isFuture: dateIso > todayIso,
    status: currentStatusLabel,
    category: classified.category,
    firstIn: punchAnalysis.firstEntry || dayEntry?.FirstIn || '-',
    lastOut: punchAnalysis.isCurrentlyClockedIn
      ? 'Active now'
      : punchAnalysis.lastExit || dayEntry?.LastOut || '-',
    shiftName: dayEntry?.ShiftName || '',
    location: dayEntry?.FirstIn_Location || '-',
    effectiveWorkingMinutes,
    workingMinutes: effectiveWorkingMinutes,
    workingFormatted: formatMinutes(effectiveWorkingMinutes),
    workingHoursDecimal: toHoursDecimal(effectiveWorkingMinutes),
    officeDurationMinutes,
    officeDurationFormatted: formatMinutes(officeDurationMinutes),
    spanMinutes: officeDurationMinutes,
    spanFormatted: formatMinutes(officeDurationMinutes),
    breakMinutes,
    breakFormatted: formatMinutes(breakMinutes),
    remainingDailyMinutes,
    remainingDailyFormatted: formatMinutes(remainingDailyMinutes),
    extraDailyMinutes,
    extraDailyFormatted: formatMinutes(extraDailyMinutes),
    expectedCheckout8h: punchAnalysis.expectedCheckout8h,
    expectedCheckout9h: punchAnalysis.expectedCheckout9h,
    isCurrentlyClockedIn: punchAnalysis.isCurrentlyClockedIn,
    isIncomplete,
    incompleteReason,
    isLateArrival: punchAnalysis.isLateArrival,
    lateByMinutes: punchAnalysis.lateByMinutes,
    sessions: punchAnalysis.sessions,
    timelineEvents: punchAnalysis.timelineEvents,
    leaveCount: leaveMeta ? Number(leaveMeta.leaveCount ?? 1) : classified.category === 'leave' ? 1 : 0,
    leaveType:
      leaveMeta?.leaveType || (classified.category === 'leave' ? classified.label : null),
    leaveApprovalStatus:
      leaveMeta?.approvalStatus || (classified.category === 'leave' ? 'Approved' : null),
    holidayName,
  };
}

function computeRangeStats(days, policy) {
  const requiredDailyMinutes = Math.round(policy.requiredDailyHours * 60);
  let totalWorkingDays = 0;
  let presentDays = 0;
  let halfDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  let holidayDays = 0;
  let incompleteDays = 0;
  let lateArrivals = 0;
  let effectiveWorkingMinutes = 0;
  let officeDurationMinutes = 0;
  let breakMinutes = 0;
  const leaveBreakdown = {};

  for (const d of days) {
    if (!d) continue;
    if (d.isWorkingDay && d.category !== 'holiday' && !d.isFuture) {
      totalWorkingDays += 1;
    }

    if (d.category === 'present') {
      presentDays += 1;
      if (d.leaveCount > 0 && d.leaveCount < 1) {
        leaveDays += d.leaveCount;
        const t = d.leaveType || 'Leave';
        leaveBreakdown[t] = (leaveBreakdown[t] || 0) + d.leaveCount;
      }
    } else if (d.category === 'half_day') {
      presentDays += 0.5;
      halfDays += 1;
      if (d.leaveCount > 0) {
        leaveDays += d.leaveCount;
        const t = d.leaveType || 'Leave';
        leaveBreakdown[t] = (leaveBreakdown[t] || 0) + d.leaveCount;
      }
    } else if (d.category === 'leave') {
      const credit = d.leaveCount > 0 ? d.leaveCount : 1;
      leaveDays += credit;
      const t = d.leaveType || 'Leave';
      leaveBreakdown[t] = (leaveBreakdown[t] || 0) + credit;
    } else if (d.category === 'holiday') {
      holidayDays += 1;
    } else if (d.category === 'absent') {
      absentDays += 1;
    } else if (d.category === 'incomplete') {
      incompleteDays += 1;
    }

    if (d.isLateArrival) lateArrivals += 1;
    effectiveWorkingMinutes += d.effectiveWorkingMinutes || 0;
    officeDurationMinutes += d.officeDurationMinutes || 0;
    breakMinutes += d.breakMinutes || 0;
  }

  const countedAttendanceDays = presentDays + incompleteDays;
  const avgDailyWorkingMinutes =
    presentDays > 0 ? Math.round(effectiveWorkingMinutes / presentDays) : 0;
  const expectedMinutesForRange = totalWorkingDays * requiredDailyMinutes;
  const deficitMinutes = Math.max(0, expectedMinutesForRange - effectiveWorkingMinutes);
  const extraMinutes = Math.max(0, effectiveWorkingMinutes - expectedMinutesForRange);

  return {
    totalWorkingDays,
    presentDays,
    halfDays,
    absentDays,
    leaveDays,
    holidayDays,
    incompleteDays,
    countedAttendanceDays,
    lateArrivals,
    leaveBreakdown,
    effectiveWorkingMinutes,
    effectiveWorkingFormatted: formatMinutes(effectiveWorkingMinutes),
    officeDurationMinutes,
    officeDurationFormatted: formatMinutes(officeDurationMinutes),
    breakMinutes,
    breakFormatted: formatMinutes(breakMinutes),
    avgDailyWorkingMinutes,
    avgDailyWorkingFormatted: formatMinutes(avgDailyWorkingMinutes),
    expectedMinutesForRange,
    expectedFormattedForRange: formatMinutes(expectedMinutesForRange),
    deficitMinutes,
    deficitFormatted: formatMinutes(deficitMinutes),
    extraMinutes,
    extraFormatted: formatMinutes(extraMinutes),
  };
}

function looksLikeDateMap(obj) {
  return Object.keys(obj).some((k) => /^\d{4}-\d{2}-\d{2}$/.test(k));
}
