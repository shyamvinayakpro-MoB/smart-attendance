import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeDayPunches,
  formatMinutes,
  getWeekBounds,
  normalizeCustomRangeDays,
  normalizeZohoAttendance,
  parseDurationToMinutes,
  parseZohoTime,
} from './attendanceService.js';

test('parseDurationToMinutes and parseZohoTime handle Zoho formats accurately', () => {
  assert.equal(parseDurationToMinutes('08:30'), 510);
  assert.equal(parseDurationToMinutes('8:05'), 485);
  assert.equal(parseDurationToMinutes('-'), 0);

  const t1 = parseZohoTime('03-Mar-2023 - 09:05 AM');
  assert.equal(t1.minutesOfDay, 9 * 60 + 5);
  assert.equal(t1.displayTime, '09:05 AM');

  const t2 = parseZohoTime('2026-12-09 18:30:00');
  assert.equal(t2.minutesOfDay, 18 * 60 + 30);
  assert.equal(t2.displayTime, '06:30 PM');

  assert.equal(parseZohoTime('-'), null);
});

test('analyzeDayPunches separates multiple sessions and excludes breaks from working hours', () => {
  const result = analyzeDayPunches(
    {
      entries: [
        {
          checkIn: '09-Dec-2026 - 09:00 AM',
          checkOut: '09-Dec-2026 - 01:00 PM',
          checkIn_Location: 'HQ',
          sourceOfPunchIn: 'Web',
        },
        {
          checkIn: '09-Dec-2026 - 02:00 PM',
          checkOut: '09-Dec-2026 - 06:30 PM',
          checkIn_Location: 'HQ',
          sourceOfPunchIn: 'Mobile',
        },
      ],
    },
    '2026-12-08',
    { todayIso: '2026-12-09' }
  );

  assert.equal(result.firstEntry, '09:00 AM');
  assert.equal(result.lastExit, '06:30 PM');
  assert.equal(result.effectiveWorkingMinutes, 8 * 60 + 30); // 4h + 4.5h = 8.5h
  assert.equal(result.breakMinutes, 60); // 1h lunch break
  assert.equal(result.officeDurationMinutes, 9 * 60 + 30); // 9.5h total span
  assert.equal(result.extraDailyMinutes, 30);
  assert.equal(result.remainingDailyMinutes, 0);
  assert.equal(result.isIncomplete, false);
  assert.equal(result.isLateArrival, false);
  assert.equal(result.sessions.length, 2);
});

test('analyzeDayPunches flags missing checkout on past days as incomplete without inventing exit', () => {
  const result = analyzeDayPunches(
    {
      entries: [
        {
          checkIn: '08-Dec-2026 - 09:10 AM',
          checkOut: '-',
        },
      ],
    },
    '2026-12-08',
    { todayIso: '2026-12-09' }
  );

  assert.equal(result.isIncomplete, true);
  assert.equal(result.lastExit, null);
  assert.equal(result.effectiveWorkingMinutes, 0);
  assert.match(result.incompleteReason, /Missing check-out punch/i);
});

test('analyzeDayPunches tracks live active session, late arrival, and expected checkout today', () => {
  const result = analyzeDayPunches(
    {
      entries: [
        {
          checkIn: '09-Dec-2026 - 09:20 AM',
          checkOut: null,
        },
      ],
    },
    '2026-12-09',
    {
      todayIso: '2026-12-09',
      nowMinutesOfDay: 14 * 60 + 20, // 2:20 PM -> 5h elapsed
    }
  );

  assert.equal(result.isCurrentlyClockedIn, true);
  assert.equal(result.isIncomplete, false);
  assert.equal(result.isLateArrival, true);
  assert.equal(result.lateByMinutes, 20);
  assert.equal(result.effectiveWorkingMinutes, 300); // 5h
  assert.equal(result.remainingDailyMinutes, 180); // 3h left for 8h
  assert.equal(result.expectedCheckout8h, '05:20 PM');
  assert.equal(result.expectedCheckout9h, '06:20 PM');
});

test('normalizeZohoAttendance computes 40h weekly Green/Red status, leaves, holidays, and monthly totals', () => {
  const week = getWeekBounds('2026-12-09');
  assert.equal(week.weekStart, '2026-12-07');

  const normalized = normalizeZohoAttendance({
    anchorDate: '2026-12-11',
    reportResult: [
      {
        empId: 'E-1',
        emailId: 'alex@company.com',
        employeeName: 'Alex Rivera',
        attendanceDetails: {
          '2026-12-07': { Status: 'Present', FirstIn: '09:00 AM', LastOut: '06:00 PM', WorkingHours: '08:15', TotalHours: '09:00' },
          '2026-12-08': { Status: 'Present', FirstIn: '09:00 AM', LastOut: '06:00 PM', WorkingHours: '08:15', TotalHours: '09:00' },
          '2026-12-09': { Status: 'Present', FirstIn: '09:00 AM', LastOut: '06:00 PM', WorkingHours: '08:00', TotalHours: '09:00' },
          '2026-12-10': { Status: 'Present', FirstIn: '09:00 AM', LastOut: '06:00 PM', WorkingHours: '08:00', TotalHours: '09:00' },
          '2026-12-11': { Status: 'Present', FirstIn: '09:00 AM', LastOut: '06:00 PM', WorkingHours: '08:00', TotalHours: '09:00' },
        },
      },
      {
        empId: 'E-2',
        emailId: 'sam@company.com',
        employeeName: 'Sam Patel',
        attendanceDetails: {
          '2026-12-07': { Status: 'Present', FirstIn: '09:30 AM', LastOut: '06:00 PM', WorkingHours: '07:45', TotalHours: '08:30' },
          '2026-12-08': { Status: 'Leave', FirstIn: '-', LastOut: '-', WorkingHours: '00:00', TotalHours: '00:00' },
          '2026-12-09': { Status: 'Present', FirstIn: '09:00 AM', LastOut: '06:00 PM', WorkingHours: '08:00', TotalHours: '09:00' },
          '2026-12-10': { Status: 'Holiday', FirstIn: '-', LastOut: '-', WorkingHours: '00:00', TotalHours: '00:00' },
          '2026-12-11': { Status: 'Absent', FirstIn: '-', LastOut: '-', WorkingHours: '00:00', TotalHours: '00:00' },
        },
      },
    ],
    leaveEntries: [
      {
        empId: 'E-2',
        emailId: 'sam@company.com',
        fromDate: '2026-12-08',
        toDate: '2026-12-08',
        leaveType: 'Sick Leave',
        approvalStatus: 'Approved',
      },
    ],
    holidayEntries: [{ Date: '2026-12-10', Name: 'Founder Day' }],
  });

  const currentWeek = normalized.weeks[0];
  const alex = currentWeek.employees.find((e) => e.empId === 'E-1');
  const sam = currentWeek.employees.find((e) => e.empId === 'E-2');

  assert.equal(alex.completed40h, true);
  assert.equal(alex.statusColor, 'green');
  assert.equal(formatMinutes(alex.effectiveWorkingMinutes), '40h 30m');

  assert.equal(sam.completed40h, false);
  assert.equal(sam.statusColor, 'red');
  assert.equal(sam.leaveDays, 1);
  assert.equal(sam.holidayDays, 1);
  assert.equal(sam.absentDays, 1);
  assert.equal(sam.lateArrivals, 1); // 09:30 AM > 09:15 AM
});

test('normalizeZohoAttendance handles Zoho v3 dd/MM/yyyy leaves with leave_type object and 0.5 leave_count', () => {
  const normalized = normalizeZohoAttendance({
    anchorDate: '2026-11-20',
    reportResult: [
      {
        empId: 'EMP-100',
        emailId: 'employee@example.com',
        employeeName: 'Sample Employee',
        attendanceDetails: {
          '2026-11-16': {
            Status: 'Present',
            FirstIn: '16/11/2026 01:30 PM',
            LastOut: '16/11/2026 06:00 PM',
            WorkingHours: '04:15',
            TotalHours: '04:30',
          },
        },
      },
    ],
    leaveEntries: [
      {
        TeamEmailID: 'employee@example.com',
        from_date: '16/11/2026',
        to_date: '16/11/2026',
        leave_type: { name: 'Annual Leave', type: 'PAID' },
        approval_status: 'APPROVED',
        days: { '16/11/2026': { leave_count: '0.5' } },
        employee: { id: 'EMP-100', name: 'Sample Employee' },
      },
    ],
  });

  const week = normalized.weeks[0].employees[0];
  assert.equal(week.leaveDays, 0.5);
  assert.equal(week.leaveBreakdown['Annual Leave'], 0.5);
  const nov16 = week.dailyLogs.find((d) => d.date === '2026-11-16');
  assert.equal(nov16.leaveType, 'Annual Leave');
});

test('normalizeCustomRangeDays supports multi-year custom ranges beyond 120 days', () => {
  const days = normalizeCustomRangeDays({
    from: '2025-01-10',
    to: '2026-12-10',
    todayIso: '2026-12-10',
    reportResult: [
      {
        empId: 'EMP-100',
        emailId: 'employee@example.com',
        attendanceDetails: {
          '2025-01-10': { Status: 'Present', FirstIn: '09:00 AM', LastOut: '06:00 PM', WorkingHours: '08:00', TotalHours: '09:00' },
          '2026-12-10': { Status: 'Present', FirstIn: '09:30 AM', LastOut: '06:30 PM', WorkingHours: '08:00', TotalHours: '09:00' },
        },
      },
    ],
  });

  assert.equal(days.length, 700);
  assert.equal(days[0].date, '2026-12-10');
  assert.equal(days[days.length - 1].date, '2025-01-10');
  assert.equal(days[days.length - 1].effectiveWorkingMinutes, 480);
});
