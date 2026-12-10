import fs from 'node:fs';
import path from 'node:path';
import { getConfig, updateConfig } from './configStore.js';
import {
  fetchAttendanceEntries,
  fetchDashboardHomeDetails,
  fetchDepartmentById,
  fetchDepartmentMembers,
  fetchDepartments,
  fetchEmployeesDirectory,
  fetchHolidays,
  fetchLeaveBalanceAndTypes,
  fetchLeaveEntries,
  fetchPerformanceInsights,
  fetchPermissionApprovals,
  fetchTeamAndWorkGroups,
  fetchUserAttendanceReport,
  getTokenHealth,
} from './zohoClient.js';
import {
  addDaysIso,
  analyzeDayPunches,
  getMonthBounds,
  listRecentWeeks,
  normalizeCustomRangeDays,
  normalizeZohoAttendance,
} from './attendanceService.js';
import { buildPeopleHub } from './peopleHubService.js';

const SNAPSHOT_FILE = path.resolve(process.cwd(), '.zoho-snapshot.json');
let timerHandle = null;
const dayPunchesCache = new Map();

function loadPersistedSnapshot() {
  try {
    if (fs.existsSync(SNAPSHOT_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf8'));
      if (parsed?.snapshot) return parsed;
    }
  } catch {
    // ignore corrupt snapshot
  }
  return null;
}

const persisted = loadPersistedSnapshot();
const hasCurrentHubShape = Boolean(persisted?.snapshot?.peopleHub?.departments);
const syncState = {
  isSyncing: false,
  lastSyncedAt: hasCurrentHubShape ? (persisted?.lastSyncedAt || null) : null,
  nextSyncAt: null,
  lastError: null,
  source: hasCurrentHubShape ? 'live' : 'unconfigured',
  syncCount: 0,
  syncHistory: [],
  snapshot: hasCurrentHubShape ? persisted.snapshot : null,
};

function getTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function runSyncNow(trigger = 'auto') {
  if (syncState.isSyncing) {
    return getDashboardPayload();
  }

  const cfg = getConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    syncState.isSyncing = false;
    syncState.source = 'unconfigured';
    syncState.lastError = null;
    syncState.lastSyncedAt = null;
    syncState.snapshot = null;
    syncState.nextSyncAt = null;
    syncState.syncCount = 0;
    syncState.syncHistory = [];
    dayPunchesCache.clear();
    try {
      if (fs.existsSync(SNAPSHOT_FILE)) fs.unlinkSync(SNAPSHOT_FILE);
    } catch {
      // ignore
    }
    return getDashboardPayload();
  }

  syncState.isSyncing = true;
  syncState.lastError = null;
  const startedAt = Date.now();
  const anchorDate = getTodayIso();
  const weeks = listRecentWeeks(anchorDate, 6);
  const monthBounds = getMonthBounds(anchorDate);
  const oldestStart =
    weeks[weeks.length - 1].weekStart < monthBounds.monthStart
      ? weeks[weeks.length - 1].weekStart
      : monthBounds.monthStart;
  const newestEnd = weeks[0].weekEnd > monthBounds.monthEnd ? weeks[0].weekEnd : monthBounds.monthEnd;

  const anchorYear = anchorDate.slice(0, 4);
  const yearStart = `${anchorYear}-01-01`;
  const yearEnd = `${anchorYear}-12-31`;

  try {
    const [
      reportResult,
      leaveEntries,
      holidayEntries,
      yearLeaveEntries,
      yearHolidayEntries,
      employeeDirectory,
      departmentRecords,
    ] = await Promise.all([
      fetchUserAttendanceReport({
        sdate: oldestStart,
        edate: newestEnd,
        emailId: cfg.employeeEmail || undefined,
      }),
      fetchLeaveEntries({
        sdate: oldestStart,
        edate: newestEnd,
      }),
      fetchHolidays({
        sdate: oldestStart,
        edate: newestEnd,
      }),
      fetchLeaveEntries({
        sdate: yearStart,
        edate: yearEnd,
      }).catch(() => []),
      fetchHolidays({
        sdate: yearStart,
        edate: yearEnd,
      }).catch(() => []),
      fetchEmployeesDirectory(),
      fetchDepartments().catch(() => []),
    ]);

    if (cfg.signedInUser?.email && !employeeDirectory.has(cfg.signedInUser.email)) {
      employeeDirectory.set(cfg.signedInUser.email, {
        empId: cfg.signedInUser.zuid ? String(cfg.signedInUser.zuid) : cfg.signedInUser.email,
        email: cfg.signedInUser.email,
        name: cfg.signedInUser.displayName || cfg.signedInUser.email,
        department: '',
        designation: '',
      });
    }

    // Fetch Today's detailed punch entries for immediate live timeline & active session tracking
    const detailedPunchesByEmpDate = new Map(dayPunchesCache);
    const targetEmail = (cfg.employeeEmail || cfg.signedInUser?.email || '').toLowerCase() || null;
    const singleEmpEntry = employeeDirectory.get('*') || (targetEmail ? employeeDirectory.get(targetEmail) : null);
    if (targetEmail || singleEmpEntry?.empId || reportResult.length === 1) {
      try {
        const todayEntries = await fetchAttendanceEntries({
          date: anchorDate,
          emailId: targetEmail || undefined,
          empId: singleEmpEntry?.empId || undefined,
        });
        if (todayEntries) {
          if (targetEmail) {
            detailedPunchesByEmpDate.set(`${targetEmail}|${anchorDate}`, todayEntries);
            dayPunchesCache.set(`${targetEmail}|${anchorDate}`, todayEntries);
          }
          if (singleEmpEntry?.empId) {
            detailedPunchesByEmpDate.set(`${singleEmpEntry.empId}|${anchorDate}`, todayEntries);
            dayPunchesCache.set(`${singleEmpEntry.empId}|${anchorDate}`, todayEntries);
          }
          detailedPunchesByEmpDate.set(`EMP-1|${anchorDate}`, todayEntries);
        }
      } catch (err) {
        console.warn('[autoSync] Today getAttendanceEntries skipped:', err.message);
      }
    } else if (reportResult.length > 0 && reportResult.length <= 5) {
      await Promise.all(
        reportResult.map(async (item) => {
          const email = String(item?.emailId || item?.EmailID || '').toLowerCase();
          const empId = String(item?.empId || item?.employeeId || '');
          if (!email && !empId) return;
          try {
            const todayEntries = await fetchAttendanceEntries({
              date: anchorDate,
              emailId: email || undefined,
              empId: empId || undefined,
            });
            if (todayEntries) {
              if (email) {
                detailedPunchesByEmpDate.set(`${email}|${anchorDate}`, todayEntries);
                dayPunchesCache.set(`${email}|${anchorDate}`, todayEntries);
              }
              if (empId) {
                detailedPunchesByEmpDate.set(`${empId}|${anchorDate}`, todayEntries);
                dayPunchesCache.set(`${empId}|${anchorDate}`, todayEntries);
              }
            }
          } catch {
            // non-fatal
          }
        })
      );
    }

    const normalized = normalizeZohoAttendance({
      reportResult,
      leaveEntries,
      holidayEntries,
      detailedPunchesByEmpDate,
      employeeDirectory,
      policy: cfg.policy,
      anchorDate,
    });

    const primaryEmp = normalized.employees[0];
    const primaryDirEntry =
      employeeDirectory.get('*') ||
      (primaryEmp?.email ? employeeDirectory.get(primaryEmp.email.toLowerCase()) : null) ||
      (primaryEmp?.empId ? employeeDirectory.get(primaryEmp.empId) : null) ||
      null;

    const [
      leaveBalances,
      performanceResult,
      fallbackUserHolidays,
      deptMembers,
      dashboardHome,
      permissionApprovals,
      teamWorkGroups,
    ] = await Promise.all([
      fetchLeaveBalanceAndTypes({
        erecno: primaryDirEntry?.erecno,
        userId: primaryEmp?.empId,
        emailId: primaryEmp?.email || cfg.employeeEmail || cfg.signedInUser?.email,
      }).catch(() => []),
      fetchPerformanceInsights({
        empId: primaryEmp?.empId,
        erecno: primaryDirEntry?.erecno,
        emailId: primaryEmp?.email || cfg.employeeEmail || cfg.signedInUser?.email,
      }).catch(() => null),
      yearHolidayEntries.length === 0 && (primaryDirEntry?.erecno || primaryEmp?.empId || cfg.employeeEmail)
        ? fetchHolidays({
            sdate: yearStart,
            edate: yearEnd,
            userId: primaryDirEntry?.erecno || primaryEmp?.empId || cfg.employeeEmail,
          }).catch(() => [])
        : Promise.resolve([]),
      fetchDepartmentMembers(primaryDirEntry?.department || primaryEmp?.department).catch(() => []),
      fetchDashboardHomeDetails().catch(() => null),
      fetchPermissionApprovals().catch(() => []),
      fetchTeamAndWorkGroups({
        empId: primaryEmp?.empId || primaryDirEntry?.empId || '',
        name: primaryDirEntry?.name || primaryEmp?.name || '',
        reportingManager: primaryDirEntry?.reportingManager || '',
        todayIso: anchorDate,
      }).catch(() => null),
    ]);

    const fallbackDeptId = deptMembers.find((m) => m.departmentId)?.departmentId || primaryDirEntry?.departmentId;
    const resolvedDepartmentRecords =
      departmentRecords.length > 0
        ? departmentRecords
        : fallbackDeptId
          ? await fetchDepartmentById(fallbackDeptId).catch(() => [])
          : [];

    const resolvedYearHolidays =
      yearHolidayEntries.length > 0
        ? yearHolidayEntries
        : fallbackUserHolidays.length > 0
          ? fallbackUserHolidays
          : holidayEntries;

    const mergedDirectoryRecords = [
      ...Array.from(employeeDirectory.values()),
      ...deptMembers,
      ...(teamWorkGroups?.teammates || []),
    ];

    normalized.peopleHub = buildPeopleHub({
      todayIso: anchorDate,
      holidays: resolvedYearHolidays,
      leaveEntries: yearLeaveEntries.length > 0 ? yearLeaveEntries : leaveEntries,
      leaveBalances,
      directoryRecords: mergedDirectoryRecords,
      departmentRecords: resolvedDepartmentRecords,
      performanceResult,
      dashboardHome,
      permissionApprovals,
      teamWorkGroups,
      currentUser: {
        empId: primaryEmp?.empId || primaryDirEntry?.empId || '',
        email: primaryEmp?.email || primaryDirEntry?.email || cfg.employeeEmail || cfg.signedInUser?.email || '',
        name: primaryDirEntry?.name || primaryEmp?.name || '',
      },
      primaryDepartment: primaryDirEntry?.department || primaryEmp?.department || '',
    });

    const finishedAt = new Date().toISOString();
    syncState.snapshot = normalized;
    syncState.source = 'live';
    syncState.lastSyncedAt = finishedAt;
    syncState.syncCount += 1;
    try {
      fs.writeFileSync(
        SNAPSHOT_FILE,
        JSON.stringify({ lastSyncedAt: finishedAt, snapshot: normalized }),
        'utf8'
      );
    } catch {
      // ignore disk write failure
    }

    // Populate connected user profile in config if /oauth/user/info wasn't granted
    if (
      primaryEmp &&
      (!cfg.signedInUser ||
        !cfg.signedInUser.displayName ||
        !cfg.signedInUser.avatarUrl ||
        (!cfg.signedInUser.department && primaryEmp.department))
    ) {
      updateConfig({
        signedInUser: {
          email: primaryEmp.email || cfg.employeeEmail || '',
          displayName: primaryEmp.name,
          empId: primaryEmp.empId,
          department: primaryEmp.department,
          designation: primaryEmp.designation,
          avatarUrl: primaryEmp.avatarUrl || null,
        },
      });
    }
    syncState.syncHistory = [
      {
        at: finishedAt,
        trigger,
        source: 'live',
        durationMs: Date.now() - startedAt,
        employeeCount: normalized.employees.length,
        status: 'success',
      },
      ...syncState.syncHistory.slice(0, 9),
    ];
  } catch (err) {
    const failedAt = new Date().toISOString();
    syncState.lastError = err.message;
    syncState.source = 'error';
    syncState.syncHistory = [
      {
        at: failedAt,
        trigger,
        source: 'live',
        durationMs: Date.now() - startedAt,
        status: 'error',
        error: err.message,
      },
      ...syncState.syncHistory.slice(0, 9),
    ];
  } finally {
    syncState.isSyncing = false;
    scheduleNextTimer();
  }

  return getDashboardPayload();
}

export async function fetchRangeAttendanceReport({ from, to, emailId, empId }) {
  const cfg = getConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    throw new Error('Zoho People is not connected.');
  }

  const todayIso = getTodayIso();
  const effectiveTo = to > todayIso ? todayIso : to;
  if (from > effectiveTo) {
    return { from, to: effectiveTo, days: [] };
  }

  // Split into <= 300-day chunks because Zoho getUserReport rejects > 1 year per request
  const chunks = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= effectiveTo && guard < 10) {
    const chunkEndCandidate = addDaysIso(cursor, 299);
    const chunkEnd = chunkEndCandidate < effectiveTo ? chunkEndCandidate : effectiveTo;
    chunks.push({ sdate: cursor, edate: chunkEnd });
    cursor = addDaysIso(chunkEnd, 1);
    guard++;
  }

  const resolvedEmail = (emailId || cfg.employeeEmail || cfg.signedInUser?.email || '').toLowerCase() || undefined;
  const employeeDirectory = await fetchEmployeesDirectory();

  const mergedByKey = new Map();
  const allLeaves = [];
  const allHolidays = [];

  for (const chunk of chunks) {
    const [repChunk, leaveChunk, holidayChunk] = await Promise.all([
      fetchUserAttendanceReport({
        sdate: chunk.sdate,
        edate: chunk.edate,
        emailId: resolvedEmail,
      }),
      fetchLeaveEntries({ sdate: chunk.sdate, edate: chunk.edate }),
      fetchHolidays({ sdate: chunk.sdate, edate: chunk.edate }),
    ]);

    allLeaves.push(...leaveChunk);
    allHolidays.push(...holidayChunk);

    for (let idx = 0; idx < repChunk.length; idx++) {
      const item = repChunk[idx] || {};
      const details = item.attendanceDetails || item;
      const key = String(item.empId || item.employeeId || item.emailId || `EMP-${idx + 1}`);
      if (!mergedByKey.has(key)) {
        mergedByKey.set(key, {
          ...item,
          attendanceDetails: { ...(details && typeof details === 'object' ? details : {}) },
        });
      } else {
        Object.assign(mergedByKey.get(key).attendanceDetails, details);
      }
    }
  }

  const days = normalizeCustomRangeDays({
    reportResult: Array.from(mergedByKey.values()),
    leaveEntries: allLeaves,
    holidayEntries: allHolidays,
    employeeDirectory,
    policy: cfg.policy,
    from,
    to: effectiveTo,
    todayIso,
    targetEmpId: empId,
  });

  return { from, to: effectiveTo, days };
}

export async function fetchDayPunchDetail({ date, emailId, empId }) {
  const cfg = getConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    throw new Error('Zoho People is not connected.');
  }

  const resolvedEmail = (emailId || cfg.employeeEmail || cfg.signedInUser?.email || '').toLowerCase();
  const raw = await fetchAttendanceEntries({
    date,
    emailId: resolvedEmail || undefined,
    empId: empId || undefined,
  });

  if (raw) {
    if (resolvedEmail) dayPunchesCache.set(`${resolvedEmail}|${date}`, raw);
    if (empId) dayPunchesCache.set(`${empId}|${date}`, raw);
  }

  const analysis = analyzeDayPunches(raw, date, {
    policy: cfg.policy,
    todayIso: getTodayIso(),
  });

  return {
    date,
    raw,
    analysis,
  };
}

export function scheduleNextTimer() {
  if (timerHandle) {
    clearTimeout(timerHandle);
    timerHandle = null;
  }

  const cfg = getConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    syncState.nextSyncAt = null;
    return;
  }

  const intervalMins = Number(cfg.autoSyncIntervalMinutes || 0);
  if (intervalMins <= 0) {
    syncState.nextSyncAt = null;
    return;
  }

  const delayMs = intervalMins * 60 * 1000;
  syncState.nextSyncAt = new Date(Date.now() + delayMs).toISOString();
  timerHandle = setTimeout(() => {
    runSyncNow('auto-interval').catch((err) => {
      console.error('[autoSync] Background sync failed:', err.message);
    });
  }, delayMs);

  if (typeof timerHandle.unref === 'function') {
    timerHandle.unref();
  }
}

export function getDashboardPayload() {
  const cfg = getConfig();
  const primaryEmp = syncState.snapshot?.employees?.[0] || null;
  const connectedUser =
    primaryEmp
      ? {
          email: primaryEmp.email || cfg.signedInUser?.email || cfg.employeeEmail || '',
          displayName: primaryEmp.name || cfg.signedInUser?.displayName,
          empId: primaryEmp.empId || cfg.signedInUser?.empId,
          department: primaryEmp.department || cfg.signedInUser?.department,
          designation: primaryEmp.designation || cfg.signedInUser?.designation,
          avatarUrl: primaryEmp.avatarUrl || cfg.signedInUser?.avatarUrl || null,
        }
      : cfg.signedInUser || null;

  return {
    meta: {
      source: syncState.source,
      requiresSetup: !cfg.clientId || !cfg.clientSecret || !cfg.refreshToken,
      isSyncing: syncState.isSyncing,
      lastSyncedAt: syncState.lastSyncedAt,
      nextSyncAt: syncState.nextSyncAt,
      autoSyncIntervalMinutes: cfg.autoSyncIntervalMinutes,
      lastError: syncState.lastError,
      syncCount: syncState.syncCount,
      syncHistory: syncState.syncHistory,
      connectedUser,
      tokenHealth: getTokenHealth(),
    },
    data: syncState.snapshot,
  };
}
