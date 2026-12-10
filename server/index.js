import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { fileURLToPath } from 'node:url';
import {
  clearCredentials,
  getConfig,
  getPublicConfig,
  updateConfig,
} from './configStore.js';
import {
  buildOAuthAuthorizeUrl,
  exchangeAuthorizationCode,
  fetchEmployeeAvatar,
  getTokenHealth,
  testZohoConnection,
} from './zohoClient.js';
import {
  clearSessionCookie,
  isAuthEnabled,
  isRequestAuthenticated,
  requireAuthApi,
  setSessionCookie,
  verifyAppPassword,
} from './authGuard.js';
import {
  fetchDayPunchDetail,
  fetchRangeAttendanceReport,
  getDashboardPayload,
  runSyncNow,
  scheduleNextTimer,
} from './autoSync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 3001);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    (origin === 'capacitor://localhost' ||
      origin === 'http://localhost' ||
      origin === 'https://localhost' ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:'))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json());
app.use(requireAuthApi);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get('/api/auth/status', (req, res) => {
  res.json({
    authEnabled: isAuthEnabled(),
    authenticated: isRequestAuthenticated(req),
  });
});

app.post('/api/auth/login', (req, res) => {
  if (!verifyAppPassword(req.body?.password)) {
    return res.status(401).json({ error: 'Incorrect access password.' });
  }
  setSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/attendance', async (_req, res) => {
  try {
    let payload = getDashboardPayload();
    if (!payload.data) {
      payload = await runSyncNow('initial');
    }
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/people-hub', async (_req, res) => {
  try {
    let payload = getDashboardPayload();
    if (!payload.data) {
      payload = await runSyncNow('initial');
    }
    res.json({
      meta: payload.meta,
      peopleHub: payload.data?.peopleHub || null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/attendance/sync', async (_req, res) => {
  try {
    const payload = await runSyncNow('manual');
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/attendance/report', async (req, res) => {
  try {
    const from = typeof req.query.from === 'string' ? req.query.from : '';
    const to = typeof req.query.to === 'string' ? req.query.to : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      return res.status(400).json({ error: 'Both "from" and "to" must be YYYY-MM-DD dates.' });
    }
    if (from > to) {
      return res.status(400).json({ error: 'Start date must be on or before end date.' });
    }
    const result = await fetchRangeAttendanceReport({
      from,
      to,
      emailId: typeof req.query.emailId === 'string' ? req.query.emailId : undefined,
      empId: typeof req.query.empId === 'string' ? req.query.empId : undefined,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/attendance/day/:date', async (req, res) => {
  try {
    const { date } = req.params;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Date must be formatted as YYYY-MM-DD.' });
    }
    const detail = await fetchDayPunchDetail({
      date,
      emailId: typeof req.query.emailId === 'string' ? req.query.emailId : undefined,
      empId: typeof req.query.empId === 'string' ? req.query.empId : undefined,
    });
    res.json(detail);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/config', (_req, res) => {
  res.json({ ...getPublicConfig(), tokenHealth: getTokenHealth() });
});

app.post('/api/config', async (req, res) => {
  try {
    const updated = updateConfig(req.body || {});
    scheduleNextTimer();
    const dashboard = await runSyncNow('config-update');
    res.json({ config: updated, dashboard });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/config/clear', async (_req, res) => {
  const updated = clearCredentials();
  scheduleNextTimer();
  const dashboard = await runSyncNow('credentials-cleared');
  res.json({ config: updated, dashboard });
});

app.post('/api/zoho/test', async (req, res) => {
  try {
    if (req.body && Object.keys(req.body).length > 0) {
      updateConfig(req.body);
    }
    const result = await testZohoConnection();
    res.json(result);
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.post('/api/zoho/exchange-grant', async (req, res) => {
  try {
    const { grantToken, dc, clientId, clientSecret, employeeEmail } = req.body || {};
    if (!grantToken || typeof grantToken !== 'string') {
      return res.status(400).json({ error: 'Zoho Self-Client Grant Token is required.' });
    }
    updateConfig({ dc, clientId, clientSecret, employeeEmail });
    await exchangeAuthorizationCode(grantToken, { includeRedirectUri: false });
    const dashboard = await runSyncNow('grant-exchanged');
    res.json({ config: getPublicConfig(), dashboard });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/zoho/avatar', async (req, res) => {
  try {
    const empId = typeof req.query.empId === 'string' ? req.query.empId : '';
    const payload = getDashboardPayload();
    const employees = payload?.data?.employees || [];
    const match = employees.find((e) => e.empId === empId) || employees[0];
    if (!match?.photoUrl) {
      return res.status(404).end();
    }
    const { contentType, buffer } = await fetchEmployeeAvatar(match.photoUrl);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, max-age=1800');
    res.send(buffer);
  } catch {
    res.status(404).end();
  }
});

app.get('/api/zoho/oauth/start', (req, res) => {
  try {
    const cfg = getConfig();
    const requestOrigin = `${req.protocol}://${req.get('host')}`;
    const dynamicRedirectUri = process.env.ZOHO_REDIRECT_URI || `${requestOrigin}/api/zoho/oauth/callback`;
    updateConfig({
      dc: typeof req.query.dc === 'string' ? req.query.dc : cfg.dc,
      clientId: typeof req.query.clientId === 'string' ? req.query.clientId : cfg.clientId,
      redirectUri: dynamicRedirectUri,
    });
    const url = buildOAuthAuthorizeUrl();
    res.json({ authorizeUrl: url });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/zoho/oauth/callback', async (req, res) => {
  const { code, error } = req.query;
  if (error) {
    return res.status(400).send(`Zoho OAuth error: ${String(error)}`);
  }
  if (!code || typeof code !== 'string') {
    return res.status(400).send('Missing OAuth authorization code.');
  }

  try {
    await exchangeAuthorizationCode(code);
    await runSyncNow('oauth-connected');
    res.redirect('/?zoho=connected');
  } catch (err) {
    res.status(500).send(`Failed to complete Zoho OAuth: ${err.message}`);
  }
});

// Serve built Vite frontend if present
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res) => {
    if (req.path.startsWith('/.')) {
      return res.status(404).end();
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, async () => {
  console.log(`[Zoho Attendance] Server listening on http://localhost:${PORT}`);
  await runSyncNow('startup');
});
