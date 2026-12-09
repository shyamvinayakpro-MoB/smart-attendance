# Smart Attendance – Zoho People Integrated Attendance App

Full-stack Attendance Management web application integrated with **Zoho People APIs** (`getUserReport`, `getAttendanceEntries`, Leave Tracker, Holidays, and Employee Directory).

## Features
- **Live Zoho People OAuth2 Integration**: Supports Server-based OAuth2 redirect login and Self-Client Grant Token exchange, with proactive pre-expiry access-token renewal.
- **Overview Dashboard**: Productive working hours ring, segmented session/break bar, expected checkout calculation (`8h` productive / `9h` office span), late arrival indicator, weekly `40h` Red/Green compliance tracker, and monthly summary.
- **Live Punch Timeline**: Chronological multi-session punch log (`Check-In`, `Break`, `Check-Out`, active sessions, and missing-punch review flags).
- **Attendance History & Reports**: Filterable daily list, weekly `40h` compliance view, monthly calendar, and CSV / PDF export.
- **Responsive Light & Dark UI**: Desktop sidebar, tablet slide-over drawer, and mobile bottom navigation.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` (or configure via **Settings → OAuth Connection Settings** in the UI):
   ```bash
   cp .env.example .env
   ```
3. Build and start:
   ```bash
   npm run build
   npm start
   ```
   The app runs on `http://localhost:3001`.

## Required Zoho Scopes
```text
ZOHOPEOPLE.attendance.READ,ZOHOPEOPLE.leave.READ,ZOHOPEOPLE.forms.READ,AaaServer.profile.READ
```

## Tests
```bash
npm test
```
