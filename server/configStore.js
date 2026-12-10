import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const CONFIG_FILE = path.resolve(process.cwd(), '.zoho-config.json');
const VALID_DCS = new Set(['com', 'in', 'eu', 'com.au', 'jp', 'ca', 'sa']);

export const DEFAULT_POLICY = {
  requiredDailyHours: 8,
  expectedOfficeHours: 9,
  weeklyTargetHours: 40,
  shiftStartTime: '09:00',
  lateGraceMinutes: 15,
  workingDays: [1, 2, 3, 4, 5], // Mon=1 .. Fri=5
};

function loadPersistedConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn('[configStore] Could not parse .zoho-config.json:', err.message);
  }
  return {};
}

let state = buildInitialConfig();

function sanitizePolicy(raw = {}) {
  const workingDays = Array.isArray(raw.workingDays)
    ? raw.workingDays.map(Number).filter((d) => d >= 0 && d <= 6)
    : DEFAULT_POLICY.workingDays;

  return {
    requiredDailyHours: clampNum(raw.requiredDailyHours, 1, 16, DEFAULT_POLICY.requiredDailyHours),
    expectedOfficeHours: clampNum(raw.expectedOfficeHours, 1, 18, DEFAULT_POLICY.expectedOfficeHours),
    weeklyTargetHours: clampNum(raw.weeklyTargetHours, 1, 80, DEFAULT_POLICY.weeklyTargetHours),
    shiftStartTime: /^\d{2}:\d{2}$/.test(String(raw.shiftStartTime || ''))
      ? String(raw.shiftStartTime)
      : DEFAULT_POLICY.shiftStartTime,
    lateGraceMinutes: clampNum(raw.lateGraceMinutes, 0, 180, DEFAULT_POLICY.lateGraceMinutes),
    workingDays: workingDays.length > 0 ? workingDays : DEFAULT_POLICY.workingDays,
  };
}

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n) || n < min || n > max) return fallback;
  return n;
}

function buildInitialConfig() {
  const persisted = loadPersistedConfig();
  const dc = persisted.dc || process.env.ZOHO_DC || 'com';
  const clientId = persisted.clientId ?? process.env.ZOHO_CLIENT_ID ?? '';
  const clientSecret = persisted.clientSecret ?? process.env.ZOHO_CLIENT_SECRET ?? '';
  const refreshToken = persisted.refreshToken ?? process.env.ZOHO_REFRESH_TOKEN ?? '';
  const redirectUri =
    persisted.redirectUri ??
    process.env.ZOHO_REDIRECT_URI ??
    `http://localhost:${process.env.PORT || 3001}/api/zoho/oauth/callback`;
  const employeeEmail = persisted.employeeEmail ?? process.env.ZOHO_EMPLOYEE_EMAIL ?? '';
  const intervalRaw =
    persisted.autoSyncIntervalMinutes ?? process.env.AUTO_SYNC_INTERVAL_MINUTES ?? 5;
  const autoSyncIntervalMinutes = Math.max(0, Number(intervalRaw) || 0);
  const signedInUser = persisted.signedInUser || null;
  const policy = sanitizePolicy(persisted.policy);

  const hasLiveCredentials = Boolean(clientId && clientSecret && refreshToken);
  const mode = hasLiveCredentials ? 'live' : 'unconfigured';

  return {
    dc: VALID_DCS.has(dc) ? dc : 'com',
    clientId: String(clientId).includes('@') ? '' : clientId,
    clientSecret,
    refreshToken,
    redirectUri,
    employeeEmail,
    autoSyncIntervalMinutes,
    mode,
    signedInUser,
    policy,
    accessToken: persisted.accessToken || '',
    accessTokenExpiresAt: Number(persisted.accessTokenExpiresAt || 0),
    accessTokenDc: persisted.accessTokenDc || '',
  };
}

export function getConfig() {
  return { ...state, policy: { ...state.policy } };
}

export function getPublicConfig() {
  const hasClientApp = Boolean(state.clientId && state.clientSecret);
  const hasCredentials = Boolean(hasClientApp && state.refreshToken);
  return {
    dc: state.dc,
    clientId: state.clientId,
    hasClientApp,
    hasClientSecret: Boolean(state.clientSecret),
    hasRefreshToken: Boolean(state.refreshToken),
    hasCredentials,
    redirectUri: state.redirectUri,
    employeeEmail: state.employeeEmail,
    autoSyncIntervalMinutes: state.autoSyncIntervalMinutes,
    mode: hasCredentials ? 'live' : 'unconfigured',
    signedInUser: state.signedInUser,
    policy: { ...state.policy },
  };
}

export function updateConfig(patch = {}) {
  const next = { ...state, policy: { ...state.policy } };

  if (patch.dc && VALID_DCS.has(patch.dc)) {
    next.dc = patch.dc;
  }
  if (typeof patch.clientId === 'string') {
    const trimmed = patch.clientId.trim();
    if (trimmed.includes('@')) {
      throw new Error('Client ID cannot be an email address. Enter your Zoho OAuth Client ID (starts with 1000.).');
    }
    next.clientId = trimmed;
  }
  if (typeof patch.clientSecret === 'string' && patch.clientSecret.trim() !== '') {
    next.clientSecret = patch.clientSecret.trim();
  }
  if (typeof patch.refreshToken === 'string' && patch.refreshToken.trim() !== '') {
    next.refreshToken = patch.refreshToken.trim();
  }
  if (typeof patch.redirectUri === 'string' && patch.redirectUri.trim() !== '') {
    next.redirectUri = patch.redirectUri.trim();
  }
  if (typeof patch.employeeEmail === 'string') {
    next.employeeEmail = patch.employeeEmail.trim();
  }
  if (patch.autoSyncIntervalMinutes !== undefined) {
    const num = Number(patch.autoSyncIntervalMinutes);
    if (!Number.isNaN(num) && num >= 0 && num <= 1440) {
      next.autoSyncIntervalMinutes = num;
    }
  }
  if (patch.signedInUser !== undefined) {
    next.signedInUser = patch.signedInUser;
  }
  if (patch.policy && typeof patch.policy === 'object') {
    next.policy = sanitizePolicy({ ...next.policy, ...patch.policy });
  }
  if (typeof patch.accessToken === 'string') {
    next.accessToken = patch.accessToken;
  }
  if (patch.accessTokenExpiresAt !== undefined) {
    next.accessTokenExpiresAt = Number(patch.accessTokenExpiresAt || 0);
  }
  if (typeof patch.accessTokenDc === 'string') {
    next.accessTokenDc = patch.accessTokenDc;
  }

  const hasCredentials = Boolean(next.clientId && next.clientSecret && next.refreshToken);
  next.mode = hasCredentials ? 'live' : 'unconfigured';

  state = next;
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(state, null, 2), 'utf8');
  return getPublicConfig();
}

export function clearCredentials() {
  state = {
    ...state,
    dc: 'com',
    clientId: '',
    clientSecret: '',
    refreshToken: '',
    employeeEmail: '',
    accessToken: '',
    accessTokenExpiresAt: 0,
    accessTokenDc: '',
    signedInUser: null,
    mode: 'unconfigured',
  };
  try {
    if (fs.existsSync(CONFIG_FILE)) fs.unlinkSync(CONFIG_FILE);
  } catch {
    // ignore
  }
  return getPublicConfig();
}
