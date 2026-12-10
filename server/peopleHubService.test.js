import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPeopleHub, parseFlexibleDateIso } from './peopleHubService.js';

test('parseFlexibleDateIso parses Zoho dd/MM/yyyy, dd-MMM-yyyy, and YYYY-MM-DD dates', () => {
  assert.equal(parseFlexibleDateIso('2026-12-10'), '2026-12-10');
  assert.equal(parseFlexibleDateIso('18/12/2026'), '2026-12-18');
  assert.equal(parseFlexibleDateIso('25-Dec-2026'), '2026-12-25');
  assert.equal(parseFlexibleDateIso(''), null);
});

test('buildPeopleHub normalizes upcoming holidays, leave balances, birthdays, new hires, and performance', () => {
  const hub = buildPeopleHub({
    todayIso: '2026-12-10',
    holidays: [
      { Name: 'Christmas Day', FromDate: '25/12/2026', Remarks: 'Public Holiday' },
      { Name: 'Republic Day', FromDate: '26/01/2026', Remarks: 'National Holiday' },
    ],
    leaveBalances: [
      { Name: 'Casual Leave', BalanceCount: 4.5, AvailedCount: 3.5, PermittedCount: 8 },
      { Name: 'Sick Leave', BalanceCount: 6, AvailedCount: 1, PermittedCount: 7 },
    ],
    leaveEntries: [
      {
        id: 'L1',
        leave_type: { name: 'Casual Leave' },
        from_date: '15/12/2026',
        to_date: '16/12/2026',
        leave_count: 2,
        approval_status: 'Pending',
        reason: 'Personal travel',
      },
      {
        id: 'L2',
        leave_type: { name: 'Sick Leave' },
        from_date: '10/11/2026',
        to_date: '10/11/2026',
        leave_count: 1,
        approval_status: 'Approved',
      },
    ],
    directoryRecords: [
      {
        empId: 'EMP001',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        department: 'Engineering',
        designation: 'Developer',
        dateOfBirth: '10/12/1995',
        dateOfJoining: '01/11/2026',
      },
      {
        empId: 'EMP002',
        email: 'sam@example.com',
        name: 'Sam Patel',
        department: 'Design',
        designation: 'Designer',
        dateOfBirth: '22-Dec-1994',
        dateOfJoining: '15/01/2022',
      },
    ],
    departmentRecords: [
      { errorcode: '7012', message: 'Invalid View', 'Response status': 1 },
      { recordId: 'D1', Department: 'Engineering', 'Department Lead': 'Taylor Kim' },
      { recordId: 'D2', 'Department Name': 'Design', 'Department Code': 'DES' },
      { '40336300001': [{ Department: 'Mobile Apps', Department_Lead: 'Jordan Lee', Department_Code: 'MOB' }] },
      { recordId: 'D4', Name: 'QA' },
    ],
    performanceResult: {
      goals: [{ id: 'G1', name: 'Ship Zoho Sync v2', progress: 80, status: 'In Progress', due_date: '31/12/2026' }],
      kras: [{ id: 'K1', name: 'Platform Reliability', weightage: 40 }],
    },
  });

  assert.equal(hub.holidays.count, 2);
  assert.equal(hub.holidays.upcomingCount, 1);
  assert.equal(hub.holidays.upcoming[0].name, 'Christmas Day');
  assert.equal(hub.holidays.upcoming[0].daysUntil, 15);

  assert.equal(hub.leaveTracker.balances.length, 2);
  assert.equal(hub.leaveTracker.summary.pendingDays, 2);
  assert.equal(hub.leaveTracker.summary.approvedDays, 1);

  assert.equal(hub.birthdays.today.length, 1);
  assert.equal(hub.birthdays.today[0].name, 'Alex Rivera');
  assert.equal(hub.birthdays.upcoming.length, 1);
  assert.equal(hub.birthdays.upcoming[0].daysUntil, 12);
  assert.equal(hub.profiles.length, 2);
  assert.equal(hub.profiles[0].birthDayLabel, 'Dec 10');
  assert.equal(hub.departments.count, 4);
  assert.equal(hub.departments.list[0].name, 'Design');
  assert.equal(hub.departments.list[1].head, 'Taylor Kim');
  assert.equal(hub.departments.list[2].name, 'Mobile Apps');
  assert.equal(hub.departments.list[3].name, 'QA');
  assert.equal(hub.teamDepartment.departmentName, 'Engineering');
  assert.equal(hub.teamDepartment.members.length, 1);

  assert.equal(hub.newHires.recent.length, 1);
  assert.equal(hub.newHires.recent[0].name, 'Alex Rivera');
  assert.equal(hub.newHires.recent[0].daysSinceJoin, 39);
  assert.equal(hub.anniversaries.allCount, 2);
  assert.equal(hub.anniversaries.upcoming[0].name, 'Sam Patel');
  assert.equal(hub.anniversaries.upcoming[0].yearsCompleting, 5);

  assert.equal(hub.performance.status, 'connected');
  assert.equal(hub.performance.goals.length, 1);
  assert.equal(hub.performance.kras.length, 1);
});

test('buildPeopleHub flags scope_required cleanly when Zoho performance scope is denied', () => {
  const hub = buildPeopleHub({
    todayIso: '2026-12-10',
    performanceResult: {
      permissionDenied: true,
      errorMessage: 'Authorize ZOHOPEOPLE.performance.READ to view goals and KRAs.',
      goals: [],
      kras: [],
    },
  });

  assert.equal(hub.performance.status, 'scope_required');
  assert.equal(hub.performance.goals.length, 0);
});

test('buildPeopleHub normalizes Zoho Home Dashboard announcements and widget birthdays', () => {
  const hub = buildPeopleHub({
    todayIso: '2026-12-10',
    dashboardHome: {
      announcements: [
        {
          id: 'A1',
          subject: 'Year-End Shutdown',
          message: '<p>Office closed <b>Dec 25</b>.<br/>Happy Holidays!</p>',
          postedDate: '09/12/2026',
          isSticky: true,
        },
      ],
      widgetBirthdays: [
        {
          EmployeeID: 'EMP999',
          Name: 'Jamie Cruz',
          Department: 'Mobile Apps',
          DOB: '12/12/1996',
        },
      ],
    },
    permissionApprovals: [
      { id: 'P1', reqType: 'Regularization', reqDate: '09/12/2026', approvalStatus: '-1', reason: 'Biometric miss' },
    ],
  });

  assert.equal(hub.announcements.status, 'connected');
  assert.equal(hub.announcements.announcements.length, 1);
  assert.equal(hub.announcements.announcements[0].subject, 'Year-End Shutdown');
  assert.equal(hub.announcements.announcements[0].isSticky, true);
  assert.ok(!hub.announcements.announcements[0].message.includes('<p>'));
  assert.equal(hub.birthdays.upcoming.length, 1);
  assert.equal(hub.birthdays.upcoming[0].name, 'Jamie Cruz');
  assert.equal(hub.birthdays.upcoming[0].daysUntil, 2);
  assert.equal(hub.approvals.count, 1);
  assert.equal(hub.approvals.pendingCount, 1);
});
