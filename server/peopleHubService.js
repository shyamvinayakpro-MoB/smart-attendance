const MONTH_MAP = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function parseFlexibleDateIso(raw) {
  if (!raw) return null;
  const text = String(raw).trim();
  if (!text) return null;

  // YYYY-MM-DD or ISO datetime
  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // dd-MMM-yyyy or dd MMM yyyy
  const monText = text.match(/^(\d{1,2})[\s/-]([A-Za-z]{3,9})[\s/-](\d{2,4})/);
  if (monText) {
    const d = Number(monText[1]);
    const m = MONTH_MAP[monText[2].slice(0, 3).toLowerCase()];
    let y = Number(monText[3]);
    if (y < 100) y += y >= 50 ? 1900 : 2000;
    if (m && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // dd/MM/yyyy or dd-MM-yyyy (Zoho People default format)
  const slashMatch = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    let y = Number(slashMatch[3]);
    if (y < 100) y += y >= 50 ? 1900 : 2000;
    // Prefer dd/MM/yyyy unless second token > 12 (MM/dd/yyyy)
    const day = b > 12 ? b : a;
    const month = b > 12 ? a : b;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${String(y).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  return null;
}

export function diffDaysIso(fromIso, toIso) {
  if (!fromIso || !toIso) return null;
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const start = Date.UTC(fy, fm - 1, fd);
  const end = Date.UTC(ty, tm - 1, td);
  return Math.round((end - start) / 86400000);
}

function formatMonthDay(month, day) {
  return `${SHORT_MONTHS[month - 1] || ''} ${day}`;
}

export function normalizeHolidaysList(holidays = [], todayIso) {
  const seen = new Set();
  const normalized = [];

  for (const h of holidays) {
    const date = parseFlexibleDateIso(h?.FromDate || h?.fromDate || h?.from_date || h?.Date || h?.date);
    const name = String(h?.Name || h?.name || h?.HolidayName || h?.holiday_name || 'Holiday').trim();
    if (!date) continue;
    const key = `${date}|${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const daysUntil = diffDaysIso(todayIso, date);
    const [y, m, d] = date.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayName = dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });

    normalized.push({
      date,
      dayName,
      shortDate: formatMonthDay(m, d),
      name,
      remarks: String(h?.Remarks || h?.remarks || h?.Description || '').trim(),
      daysUntil,
      isToday: daysUntil === 0,
      isUpcoming: daysUntil !== null && daysUntil >= 0,
    });
  }

  normalized.sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = normalized.filter((h) => h.isUpcoming);

  return {
    upcoming,
    all: normalized,
    count: normalized.length,
    upcomingCount: upcoming.length,
  };
}

export function normalizeLeaveTracker({ leaveEntries = [], leaveBalances = [], todayIso }) {
  const balances = [];
  const rawBalanceList = Array.isArray(leaveBalances) ? leaveBalances : [];

  for (const item of rawBalanceList) {
    const leaveType = String(
      item?.Name ||
        item?.name ||
        item?.Leavetype ||
        item?.leaveType ||
        item?.LeaveType ||
        item?.['Leave Type'] ||
        ''
    ).trim();
    if (!leaveType) continue;

    const availableRaw =
      item?.BalanceCount ??
      item?.balanceCount ??
      item?.Available ??
      item?.available ??
      item?.Balance ??
      item?.balance ??
      item?.PermittedCount;
    const bookedRaw =
      item?.AvailedCount ??
      item?.availedCount ??
      item?.Booked ??
      item?.booked ??
      item?.Taken ??
      0;
    const totalRaw =
      item?.TotalCount ??
      item?.totalCount ??
      item?.PermittedCount ??
      item?.permittedCount ??
      item?.Allocated;

    const available = Number(availableRaw);
    const booked = Number(bookedRaw);
    const computedTotal =
      totalRaw !== undefined && totalRaw !== null && totalRaw !== ''
        ? Number(totalRaw)
        : (Number.isFinite(available) ? available : 0) + (Number.isFinite(booked) ? booked : 0);

    balances.push({
      id: String(item?.Id || item?.id || item?.LeavetypeId || leaveType),
      leaveType,
      available: Number.isFinite(available) ? Math.round(available * 100) / 100 : 0,
      booked: Number.isFinite(booked) ? Math.round(booked * 100) / 100 : 0,
      total: Number.isFinite(computedTotal) ? Math.round(computedTotal * 100) / 100 : 0,
      unit: String(item?.Unit || item?.unit || 'Days'),
    });
  }

  const entries = [];
  const byTypeMap = new Map();
  let approvedDays = 0;
  let pendingDays = 0;
  let rejectedDays = 0;

  for (let i = 0; i < (leaveEntries || []).length; i += 1) {
    const raw = leaveEntries[i];
    const fromDate = parseFlexibleDateIso(
      raw?.from_date || raw?.From || raw?.fromDate || raw?.StartDate || raw?.Date
    );
    const toDate =
      parseFlexibleDateIso(raw?.to_date || raw?.To || raw?.toDate || raw?.EndDate) || fromDate;
    if (!fromDate) continue;

    const leaveTypeObj = raw?.leave_type && typeof raw.leave_type === 'object' ? raw.leave_type : null;
    const leaveType = String(
      leaveTypeObj?.name || raw?.Leavetype || raw?.leaveType || raw?.['Leave Type'] || 'Leave'
    ).trim();
    const days = Number(raw?.leave_count ?? raw?.DaysTaken ?? raw?.days ?? raw?.DayCount ?? 1);
    const safeDays = Number.isFinite(days) && days > 0 ? Math.round(days * 100) / 100 : 1;

    const status = String(
      raw?.approval_status || raw?.ApprovalStatus || raw?.Status || 'Approved'
    ).trim();
    const lowerStatus = status.toLowerCase();

    if (lowerStatus.includes('reject') || lowerStatus.includes('cancel')) {
      rejectedDays += safeDays;
    } else if (lowerStatus.includes('pend') || lowerStatus.includes('await')) {
      pendingDays += safeDays;
    } else {
      approvedDays += safeDays;
      const cur = byTypeMap.get(leaveType) || { leaveType, days: 0, requests: 0 };
      cur.days = Math.round((cur.days + safeDays) * 100) / 100;
      cur.requests += 1;
      byTypeMap.set(leaveType, cur);
    }

    const empObj = raw?.employee && typeof raw.employee === 'object' ? raw.employee : null;
    const employeeName = String(
      empObj?.name || raw?.Employee || raw?.EmployeeName || ''
    ).trim();

    entries.push({
      id: String(raw?.id || raw?.Zoho_ID || raw?.recordId || `${fromDate}-${leaveType}-${i}`),
      leaveType,
      fromDate,
      toDate,
      days: safeDays,
      approvalStatus: status,
      reason: String(raw?.reason || raw?.Reason || raw?.Remarks || '').trim(),
      employeeName,
      isUpcoming: Boolean(todayIso && toDate >= todayIso),
    });
  }

  entries.sort((a, b) => b.fromDate.localeCompare(a.fromDate));

  return {
    balances,
    entries,
    summary: {
      totalRequests: entries.length,
      approvedDays: Math.round(approvedDays * 100) / 100,
      pendingDays: Math.round(pendingDays * 100) / 100,
      rejectedDays: Math.round(rejectedDays * 100) / 100,
      byType: Array.from(byTypeMap.values()).sort((a, b) => b.days - a.days),
    },
  };
}

function computeNextAnnualDate(todayIso, month, day) {
  const [ty, tm, td] = todayIso.split('-').map(Number);
  let nextYear = ty;
  const thisYearIso = `${String(ty).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (thisYearIso < todayIso) {
    nextYear = ty + 1;
  }
  const nextIso = `${String(nextYear).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return {
    nextYear,
    nextIso,
    daysUntil: diffDaysIso(todayIso, nextIso),
    isToday: month === tm && day === td,
  };
}

function areSamePerson(a, b) {
  if (!a || !b) return false;
  const aErec = String(a.erecno || '').trim().toLowerCase();
  const bErec = String(b.erecno || '').trim().toLowerCase();
  const aId = String(a.empId || '').trim().toLowerCase();
  const bId = String(b.empId || '').trim().toLowerCase();
  const aEmail = String(a.email || '').trim().toLowerCase();
  const bEmail = String(b.email || '').trim().toLowerCase();
  const aName = String(a.name || '').trim().toLowerCase();
  const bName = String(b.name || '').trim().toLowerCase();

  if (aErec && bErec && aErec === bErec) return true;
  if (aId && bId && aId === bId) return true;
  if ((aErec && bId && aErec === bId) || (bErec && aId && bErec === aId)) return true;
  if (aEmail && bEmail) return aEmail === bEmail;
  if (aId && bId && aId !== bId) {
    const isCrossFormatId =
      /^\d{10,}$/.test(aId) || /^\d{10,}$/.test(bId) || aId.includes(' ') || bId.includes(' ');
    if (!isCrossFormatId) return false;
  }
  if (aName && bName) {
    if (aName === bName) return true;
    if (bId && aName === `${bName} ${bId}`) return true;
    if (aId && bName === `${aName} ${aId}`) return true;
  }
  return false;
}

export function normalizeDirectoryPeople({ directoryRecords = [], todayIso, newHireWindowDays = 90 }) {
  const employees = [];
  for (const emp of directoryRecords) {
    if (!emp) continue;
    const key = emp.empId || emp.email || emp.name;
    if (!key) continue;
    const status = String(emp.employeeStatus || '').toLowerCase();
    if (status.includes('terminat') || status.includes('exit') || status.includes('inactive')) {
      continue;
    }
    const existingIdx = employees.findIndex((existing) => areSamePerson(emp, existing));
    if (existingIdx !== -1) {
      // Backfill missing metadata onto the primary rich record if newly discovered
      const cur = employees[existingIdx];
      if (!cur.email && emp.email) cur.email = emp.email;
      if (!cur.workGroup && emp.workGroup) cur.workGroup = emp.workGroup;
      if (!cur.erecno && emp.erecno) cur.erecno = emp.erecno;
      continue;
    }
    employees.push({ ...emp });
  }
  const birthdays = [];
  let hasDobField = false;
  const newHires = [];
  const anniversaries = [];
  let hasJoiningField = false;

  for (const emp of employees) {
    const dobIso = parseFlexibleDateIso(emp.dateOfBirth);
    if (dobIso) {
      hasDobField = true;
      const [, bm, bd] = dobIso.split('-').map(Number);
      const { nextIso, daysUntil, isToday } = computeNextAnnualDate(todayIso, bm, bd);

      birthdays.push({
        empId: emp.empId,
        name: emp.name,
        email: emp.email,
        department: emp.department || '',
        designation: emp.designation || '',
        avatarUrl: emp.empId
          ? `/api/zoho/avatar?empId=${encodeURIComponent(emp.empId)}`
          : null,
        monthDayLabel: formatMonthDay(bm, bd),
        nextOccurrenceIso: nextIso,
        daysUntil,
        isToday,
      });
    }

    const joinIso = parseFlexibleDateIso(emp.dateOfJoining);
    if (joinIso) {
      hasJoiningField = true;
      const daysSinceJoin = diffDaysIso(joinIso, todayIso);
      const [jy, jm, jd] = joinIso.split('-').map(Number);
      if (daysSinceJoin !== null && daysSinceJoin >= 0 && daysSinceJoin <= newHireWindowDays) {
        newHires.push({
          empId: emp.empId,
          name: emp.name,
          email: emp.email,
          department: emp.department || '',
          designation: emp.designation || '',
          location: emp.location || '',
          avatarUrl: emp.empId
            ? `/api/zoho/avatar?empId=${encodeURIComponent(emp.empId)}`
            : null,
          joiningDate: joinIso,
          shortJoiningDate: `${formatMonthDay(jm, jd)}, ${joinIso.slice(0, 4)}`,
          daysSinceJoin,
        });
      }

      if (daysSinceJoin !== null && daysSinceJoin >= 1) {
        const { nextYear, nextIso, daysUntil, isToday } = computeNextAnnualDate(todayIso, jm, jd);
        const yearsCompleting = Math.max(1, nextYear - jy);
        anniversaries.push({
          empId: emp.empId,
          name: emp.name,
          email: emp.email,
          department: emp.department || '',
          designation: emp.designation || '',
          avatarUrl: emp.empId
            ? `/api/zoho/avatar?empId=${encodeURIComponent(emp.empId)}`
            : null,
          joiningDate: joinIso,
          monthDayLabel: formatMonthDay(jm, jd),
          nextOccurrenceIso: nextIso,
          daysUntil,
          isToday,
          yearsCompleting,
        });
      }
    }
  }

  birthdays.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name));
  newHires.sort((a, b) => a.daysSinceJoin - b.daysSinceJoin || a.name.localeCompare(b.name));
  anniversaries.sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name));

  const todayBirthdays = birthdays.filter((b) => b.isToday);
  const upcomingBirthdays = birthdays.filter((b) => !b.isToday && b.daysUntil <= 45);
  const todayAnniversaries = anniversaries.filter((a) => a.isToday);
  const upcomingAnniversaries = anniversaries.filter((a) => !a.isToday && a.daysUntil <= 45);
  const profiles = employees.map((emp) => {
    const dobIso = parseFlexibleDateIso(emp.dateOfBirth);
    const joinIso = parseFlexibleDateIso(emp.dateOfJoining);
    let dobMonthDay = '';
    if (dobIso) {
      const [, bm, bd] = dobIso.split('-').map(Number);
      dobMonthDay = formatMonthDay(bm, bd);
    }
    let joinLabel = '';
    if (joinIso) {
      const [, jm, jd] = joinIso.split('-').map(Number);
      joinLabel = `${formatMonthDay(jm, jd)}, ${joinIso.slice(0, 4)}`;
    }
    return {
      empId: emp.empId || '',
      email: emp.email || '',
      name: emp.name || '',
      department: emp.department || '',
      subDepartment: emp.subDepartment || '',
      designation: emp.designation || '',
      location: emp.location || '',
      floor: emp.floor || '',
      workstation: emp.workstation || '',
      reportingManager: emp.reportingManager || '',
      employeeType: emp.employeeType || '',
      workPhone: emp.workPhone || '',
      experience: emp.experience || '',
      workGroup: emp.workGroup || '',
      employeeStatus: emp.employeeStatus || 'Active',
      birthDayLabel: dobMonthDay,
      joiningDateLabel: joinLabel,
      avatarUrl: emp.empId
        ? `/api/zoho/avatar?empId=${encodeURIComponent(emp.empId)}`
        : null,
    };
  });

  return {
    profiles,
    birthdays: {
      today: todayBirthdays,
      upcoming: upcomingBirthdays,
      nextYearRound: birthdays.filter((b) => !b.isToday).slice(0, 12),
      allCount: birthdays.length,
      hasDobField,
      directoryCount: employees.length,
    },
    anniversaries: {
      today: todayAnniversaries,
      upcoming: upcomingAnniversaries,
      nextYearRound: anniversaries.filter((a) => !a.isToday).slice(0, 12),
      allCount: anniversaries.length,
      hasJoiningField,
      directoryCount: employees.length,
    },
    newHires: {
      recent: newHires,
      hasJoiningField,
      directoryCount: employees.length,
      windowDays: newHireWindowDays,
    },
  };
}

export function normalizePerformance(performanceResult = null) {
  if (!performanceResult) {
    return {
      status: 'empty',
      errorMessage: null,
      goals: [],
      kras: [],
    };
  }

  const rawGoals = Array.isArray(performanceResult.goals) ? performanceResult.goals : [];
  const rawKras = Array.isArray(performanceResult.kras) ? performanceResult.kras : [];

  const goals = rawGoals.map((g, idx) => ({
    id: String(g?.id || g?.goal_id || g?.Goal_Id || idx),
    title: String(g?.name || g?.goal_name || g?.title || g?.GoalName || 'Goal').trim(),
    description: String(g?.description || g?.Description || '').trim(),
    progress: Math.max(0, Math.min(100, Number(g?.progress ?? g?.completion ?? g?.Progress ?? 0) || 0)),
    status: String(g?.status || g?.Status || 'Active').trim(),
    dueDate: parseFlexibleDateIso(g?.due_date || g?.dueDate || g?.end_date || g?.EndDate) || '',
    weightage: g?.weightage !== undefined && g?.weightage !== null ? Number(g.weightage) : null,
  }));

  const kras = rawKras.map((k, idx) => ({
    id: String(k?.id || k?.kra_id || k?.Kra_Id || idx),
    title: String(k?.name || k?.kra_name || k?.title || k?.KraName || 'KRA').trim(),
    description: String(k?.description || k?.Description || '').trim(),
    weightage: k?.weightage !== undefined && k?.weightage !== null ? Number(k.weightage) : null,
    rating: k?.rating !== undefined && k?.rating !== null ? String(k.rating) : null,
  }));

  const permissionDenied = Boolean(performanceResult.permissionDenied);
  const status = permissionDenied
    ? 'scope_required'
    : goals.length > 0 || kras.length > 0
      ? 'connected'
      : 'empty';

  return {
    status,
    errorMessage: performanceResult.errorMessage || null,
    goals,
    kras,
  };
}

function unwrapZohoRecord(item) {
  if (!item || typeof item !== 'object') return item;
  const vals = Object.values(item);
  if (vals.length === 1 && Array.isArray(vals[0]) && vals[0][0] && typeof vals[0][0] === 'object') {
    return vals[0][0];
  }
  return item;
}

function pickField(rec, exactKeys = [], regexes = []) {
  for (const k of exactKeys) {
    if (rec?.[k] !== undefined && rec?.[k] !== null && String(rec[k]).trim() !== '') {
      return String(rec[k]).trim();
    }
  }
  for (const re of regexes) {
    for (const [k, v] of Object.entries(rec || {})) {
      if (re.test(k) && v !== undefined && v !== null && typeof v !== 'object' && String(v).trim() !== '') {
        return String(v).trim();
      }
    }
  }
  return '';
}

export function normalizeDepartments(departmentRecords = [], fallbackProfiles = []) {
  const seen = new Set();
  const list = [];

  for (let i = 0; i < (departmentRecords || []).length; i += 1) {
    const item = departmentRecords[i];
    if (!item || typeof item !== 'object') continue;
    const rec = unwrapZohoRecord(item);
    if (!rec || typeof rec !== 'object') continue;
    if (rec.errorcode !== undefined || rec['Response status'] !== undefined) continue;

    let name = pickField(
      rec,
      ['Department', 'Department Name', 'Department name', 'DepartmentName', 'Department_Name', 'Dept Name', 'Name'],
      [/^depart?ment(\s*_?name)?$/i, /^dept(\s*_?name)?$/i, /^name$/i]
    );
    if (!name) {
      // Fallback: pick first non-system string field in case org renamed Department display column
      for (const [k, v] of Object.entries(rec)) {
        if (
          v &&
          typeof v !== 'object' &&
          !/(id|time|modified|created|owner|added|status|head|lead|parent|code|mail|alias|email)/i.test(k)
        ) {
          const candidate = String(v).trim();
          if (candidate) {
            name = candidate;
            break;
          }
        }
      }
    }
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const head = pickField(
      rec,
      ['Department Lead', 'Department Head', 'Department_Lead', 'Department_Head', 'DepartmentLead', 'Head'],
      [/department.*(lead|head)/i, /^(lead|head)$/i]
    );
    const parentDepartment = pickField(
      rec,
      ['Parent Department', 'Parent_Department', 'ParentDepartment'],
      [/parent.*depart/i]
    );
    const code = pickField(
      rec,
      ['Department Code', 'Department_Code', 'DepartmentCode', 'Code'],
      [/depart.*code/i, /^code$/i]
    );
    const mailAlias = pickField(
      rec,
      ['Mail Alias', 'Mail_Alias', 'MailAlias', 'Department_Lead.MailID'],
      [/mail.*alias/i]
    );

    list.push({
      id: String(rec?.recordId || rec?.Zoho_ID || rec?.DepartmentId || `${name}-${i}`),
      name,
      head,
      parentDepartment,
      code,
      mailAlias,
    });
  }

  // Fallback from authenticated employee directory records if bulk department view returned nothing
  if (list.length === 0 && Array.isArray(fallbackProfiles)) {
    for (let i = 0; i < fallbackProfiles.length; i += 1) {
      const dept = String(fallbackProfiles[i]?.department || '').trim();
      if (!dept || seen.has(dept.toLowerCase())) continue;
      seen.add(dept.toLowerCase());
      list.push({
        id: `emp-dept-${i}`,
        name: dept,
        head: '',
        parentDepartment: '',
        code: '',
        mailAlias: '',
      });
    }
  }

  list.sort((a, b) => a.name.localeCompare(b.name));
  return {
    count: list.length,
    list,
  };
}

function stripHtmlTags(raw = '') {
  return String(raw || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n/g, '\n')
    .trim();
}

export function normalizeDashboardHome(dashboardHome = null) {
  if (!dashboardHome) {
    return {
      status: 'empty',
      errorMessage: null,
      announcements: [],
    };
  }
  const rawList = Array.isArray(dashboardHome.announcements) ? dashboardHome.announcements : [];
  const announcements = rawList
    .map((item, i) => {
      const rec = unwrapZohoRecord(item);
      if (!rec || rec.errorcode !== undefined || rec['Response status'] !== undefined) return null;
      const subject = String(
        rec?.subject || rec?.Subject || rec?.Title || rec?.title || 'Announcement'
      ).trim();
      const message = stripHtmlTags(
        rec?.message || rec?.Message || rec?.description || rec?.Description || ''
      );
      return {
        id: String(rec?.id || rec?.Id || rec?.announcementId || rec?.Zoho_ID || `ann-${i}`),
        subject,
        message,
        postedBy: String(
          rec?.postedBy || rec?.['Posted By'] || rec?.ModifiedBy || rec?.OwnerName || ''
        ).trim(),
        postedDate:
          parseFlexibleDateIso(
            rec?.postedDate || rec?.AddedTime || rec?.createdDate || rec?.Date
          ) || '',
        isSticky: Boolean(rec?.isSticky === true || String(rec?.isSticky).toLowerCase() === 'true'),
      };
    })
    .filter(Boolean);

  const status = dashboardHome.permissionDenied
    ? 'scope_required'
    : announcements.length > 0
      ? 'connected'
      : 'empty';

  return {
    status,
    errorMessage: dashboardHome.errorMessage || null,
    announcements,
  };
}

export function normalizeApprovals(permissionApprovals = []) {
  const list = [];
  for (let i = 0; i < (permissionApprovals || []).length; i += 1) {
    const rec = unwrapZohoRecord(permissionApprovals[i]);
    if (!rec || typeof rec !== 'object') continue;
    const statusRaw = String(
      rec?.approvalStatus ?? rec?.ApprovalStatus ?? rec?.status ?? 'Pending'
    ).trim();
    const statusLabel =
      statusRaw === '-1'
        ? 'Pending'
        : statusRaw === '1'
          ? 'Approved'
          : statusRaw === '0'
            ? 'Rejected'
            : statusRaw;
    list.push({
      id: String(rec?.id || rec?.reqId || rec?.recordId || `perm-${i}`),
      title: String(rec?.reqType || rec?.type || rec?.reason || 'Attendance / Permission Request').trim(),
      date: parseFlexibleDateIso(rec?.reqDate || rec?.date || rec?.fromDate || '') || '',
      status: statusLabel,
      isPending: statusLabel.toLowerCase().includes('pend') || statusRaw === '-1',
      reason: String(rec?.reason || rec?.remarks || '').trim(),
    });
  }
  return {
    count: list.length,
    pendingCount: list.filter((x) => x.isPending).length,
    list,
  };
}

function isSameEmployee(candidate, currentUser) {
  return areSamePerson(candidate, currentUser);
}

export function normalizeWorkGroups(teamWorkGroups = null, currentUser = null) {
  if (!teamWorkGroups) {
    return {
      status: 'empty',
      errorMessage: null,
      teams: [],
      sourceCounts: {},
    };
  }
  const rawProjects = Array.isArray(teamWorkGroups.projects) ? teamWorkGroups.projects : [];
  const teams = rawProjects.map((proj, idx) => {
    const members = (proj.members || []).map((m) => ({
      empId: String(m.empId || ''),
      email: String(m.email || '').toLowerCase(),
      name: String(m.name || m.email || m.empId || 'Team Member'),
      role: String(m.role || m.designation || 'Member'),
      department: String(m.department || ''),
      isSelf: isSameEmployee(m, currentUser),
      avatarUrl: m.empId ? `/api/zoho/avatar?empId=${encodeURIComponent(m.empId)}` : null,
    }));
    const colleaguesOnly = members.filter((m) => !m.isSelf);
    return {
      id: String(proj.id || proj.name || `group-${idx}`),
      name: String(proj.name || 'Work Group').trim(),
      clientName: String(proj.clientName || '').trim(),
      head: String(proj.head || '').trim(),
      status: String(proj.status || 'Active').trim(),
      memberCount: Number(proj.memberCount || members.length || 0),
      colleagueCount: colleaguesOnly.length,
      members,
    };
  });

  const status =
    teams.length > 0
      ? 'connected'
      : teamWorkGroups.workGroupsPermissionDenied
        ? 'scope_required'
        : 'empty';

  return {
    status,
    errorMessage: teamWorkGroups.workGroupsErrorMessage || null,
    teams,
    sourceCounts: teamWorkGroups.sourceCounts || {},
  };
}

export function buildPeopleHub({
  todayIso,
  holidays = [],
  leaveEntries = [],
  leaveBalances = [],
  directoryRecords = [],
  departmentRecords = [],
  performanceResult = null,
  dashboardHome = null,
  permissionApprovals = [],
  teamWorkGroups = null,
  currentUser = null,
  primaryDepartment = '',
}) {
  const widgetDirRecords = Array.isArray(dashboardHome?.widgetBirthdays)
    ? dashboardHome.widgetBirthdays.map((b, idx) => ({
        empId: String(b?.empId || b?.EmployeeID || b?.Zoho_ID || `bday-${idx}`),
        email: String(b?.email || b?.EmailID || '').toLowerCase(),
        name: String(
          b?.name ||
            b?.Name ||
            b?.EmployeeName ||
            `${b?.FirstName || ''} ${b?.LastName || ''}`.trim()
        ).trim(),
        department: String(b?.department || b?.Department || ''),
        designation: String(b?.designation || b?.Designation || ''),
        dateOfBirth: String(
          b?.dob || b?.DOB || b?.DateOfBirth || b?.['Birth Date'] || b?.Date_of_birth || ''
        ),
        employeeStatus: 'Active',
      }))
    : [];

  // Extract any non-self colleagues exposed via Zoho v3/v2 leave entries (e.g., team leave calendar)
  const leaveColleagueRecords = [];
  for (const raw of leaveEntries || []) {
    const empObj = raw?.employee && typeof raw.employee === 'object' ? raw.employee : null;
    if (!empObj) continue;
    const empId = String(empObj?.empId || empObj?.employee_id || empObj?.id || '').trim();
    const email = String(empObj?.email || empObj?.emailId || '').trim().toLowerCase();
    const name = String(empObj?.name || empObj?.full_name || '').trim();
    if (!name && !email && !empId) continue;
    leaveColleagueRecords.push({
      empId: empId || email || name,
      email,
      name: name || email || empId,
      department: String(empObj?.department || '').trim(),
      designation: String(empObj?.designation || '').trim(),
      employeeStatus: 'Active',
    });
  }

  const mergedDir = [
    ...(directoryRecords || []),
    ...widgetDirRecords.filter((w) => w.name),
    ...leaveColleagueRecords,
  ];
  const dirNormalized = normalizeDirectoryPeople({ directoryRecords: mergedDir, todayIso });
  const deptName = primaryDepartment || dirNormalized.profiles?.[0]?.department || '';
  const colleagues = dirNormalized.profiles.filter((p) => !isSameEmployee(p, currentUser));
  const teamMembers = deptName
    ? dirNormalized.profiles.filter(
        (p) => String(p.department || '').toLowerCase() === deptName.toLowerCase()
      )
    : dirNormalized.profiles;
  const teamColleagues = teamMembers.filter((p) => !isSameEmployee(p, currentUser));
  const workGroups = normalizeWorkGroups(teamWorkGroups, currentUser);

  return {
    todayIso,
    profiles: dirNormalized.profiles,
    colleagues,
    workGroups,
    teamOverview: {
      colleaguesCount: colleagues.length,
      workGroupsCount: workGroups.teams.length,
      accessMode:
        colleagues.length > 0 || workGroups.teams.length > 0
          ? 'team'
          : workGroups.status === 'scope_required'
            ? 'scope_required'
            : 'self_only',
      sourceCounts: workGroups.sourceCounts,
    },
    teamDepartment: {
      departmentName: deptName,
      members: teamMembers,
      colleagues: teamColleagues,
    },
    departments: normalizeDepartments(departmentRecords, dirNormalized.profiles),
    holidays: normalizeHolidaysList(holidays, todayIso),
    leaveTracker: normalizeLeaveTracker({ leaveEntries, leaveBalances, todayIso }),
    birthdays: dirNormalized.birthdays,
    anniversaries: dirNormalized.anniversaries,
    newHires: dirNormalized.newHires,
    approvals: normalizeApprovals(permissionApprovals),
    performance: normalizePerformance(performanceResult),
    announcements: normalizeDashboardHome(dashboardHome),
  };
}
