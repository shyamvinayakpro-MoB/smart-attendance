import { getConfig, updateConfig } from './configStore.js';

const ZOHO_SCOPES = [
  'ZOHOPEOPLE.attendance.READ',
  'ZOHOPEOPLE.leave.READ',
  'ZOHOPEOPLE.forms.READ',
  'ZOHOPEOPLE.performance.READ',
  'ZOHOPEOPLE.dashboard.ALL',
  'AaaServer.profile.READ',
].join(',');

let cachedToken = {
  accessToken: null,
  expiresAt: 0,
  dc: null,
  refreshedAt: 0,
};
let inFlightTokenPromise = null;
let refreshCooldownUntil = 0;
let tokenRenewTimer = null;
let lastTokenInvalidError = null;

export function scheduleProactiveTokenRefresh(expiresAtMs) {
  if (tokenRenewTimer) {
    clearTimeout(tokenRenewTimer);
    tokenRenewTimer = null;
  }
  const cfg = getConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken || !expiresAtMs) return;

  const delayMs = Math.max(30 * 1000, expiresAtMs - Date.now());
  tokenRenewTimer = setTimeout(() => {
    getAccessToken(true).catch((err) => {
      console.warn('[zohoClient] Proactive token renewal deferred:', err.message);
    });
  }, delayMs);
  if (typeof tokenRenewTimer.unref === 'function') {
    tokenRenewTimer.unref();
  }
}

export function getTokenHealth() {
  const cfg = getConfig();
  const expiresAt =
    cachedToken.dc === cfg.dc && cachedToken.expiresAt
      ? cachedToken.expiresAt
      : cfg.accessTokenDc === cfg.dc
        ? Number(cfg.accessTokenExpiresAt || 0)
        : 0;
  const msLeft = Math.max(0, expiresAt - Date.now());
  return {
    hasRefreshToken: Boolean(cfg.refreshToken),
    accessTokenExpiresAt: expiresAt || null,
    accessTokenMinutesLeft: expiresAt ? Math.ceil(msLeft / 60000) : 0,
    accessTokenValid: msLeft > 0,
    requiresReauth: Boolean(lastTokenInvalidError),
    tokenError: lastTokenInvalidError,
  };
}

function getHosts(dc = 'com') {
  return {
    accounts: `https://accounts.zoho.${dc}`,
    people: `https://people.zoho.${dc}`,
  };
}

export function buildOAuthAuthorizeUrl(overrideConfig = null) {
  const cfg = overrideConfig || getConfig();
  if (!cfg.clientId) {
    throw new Error('Zoho Client ID is required to start OAuth authorization.');
  }
  if (cfg.clientId.includes('@')) {
    throw new Error(
      'Client ID cannot be an email address. Enter the OAuth Client ID (starts with "1000.") from https://api-console.zoho.com/.'
    );
  }
  const { accounts } = getHosts(cfg.dc);
  const params = new URLSearchParams({
    scope: ZOHO_SCOPES,
    client_id: cfg.clientId,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    redirect_uri: cfg.redirectUri,
  });
  return `${accounts}/oauth/v2/auth?${params.toString()}`;
}

export async function exchangeAuthorizationCode(code, { includeRedirectUri = true } = {}) {
  const cfg = getConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    throw new Error('Zoho Client ID and Client Secret must be configured before exchanging code.');
  }

  const { accounts } = getHosts(cfg.dc);
  const params = {
    grant_type: 'authorization_code',
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    code: code.trim(),
  };
  if (includeRedirectUri && cfg.redirectUri) {
    params.redirect_uri = cfg.redirectUri;
  }
  const body = new URLSearchParams(params);

  const res = await fetch(`${accounts}/oauth/v2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const data = await res.json();
  if (!res.ok || data.error) {
    throw new Error(`Zoho OAuth token exchange failed: ${data.error || res.statusText}`);
  }

  if (data.refresh_token) {
    updateConfig({ refreshToken: data.refresh_token, mode: 'live' });
  } else if (data.access_token) {
    updateConfig({ mode: 'live' });
  }

  const expiresAt = Date.now() + Math.max(60, Number(data.expires_in || 3600) - 300) * 1000;
  refreshCooldownUntil = 0;
  lastTokenInvalidError = null;
  cachedToken = {
    accessToken: data.access_token,
    expiresAt,
    dc: cfg.dc,
  };
  updateConfig({
    accessToken: data.access_token,
    accessTokenExpiresAt: expiresAt,
    accessTokenDc: cfg.dc,
  });
  scheduleProactiveTokenRefresh(expiresAt);

  // Auto-detect signed-in Zoho user profile (Email, Display_Name, ZUID)
  try {
    const profile = await fetchSignedInUserProfile(data.access_token);
    if (profile?.Email) {
      updateConfig({
        signedInUser: {
          email: String(profile.Email).toLowerCase(),
          displayName: profile.Display_Name || `${profile.First_Name || ''} ${profile.Last_Name || ''}`.trim() || profile.Email,
          zuid: profile.ZUID || null,
        },
      });
    }
  } catch (err) {
    console.warn('[zohoClient] Could not fetch Zoho user profile:', err.message);
  }

  return data;
}

export async function fetchSignedInUserProfile(explicitToken = null) {
  const cfg = getConfig();
  const { accounts } = getHosts(cfg.dc);
  const token = explicitToken || (await getAccessToken(false));
  const res = await fetch(`${accounts}/oauth/user/info`, {
    headers: { Authorization: `Zoho-oauthtoken ${token}`, Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Zoho user info error (${res.status})`);
  }
  return res.json();
}

export async function getAccessToken(forceRefresh = false) {
  const cfg = getConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) {
    throw new Error('Zoho OAuth credentials (Client ID, Client Secret, Refresh Token) are incomplete.');
  }

  if (
    cachedToken.accessToken &&
    cachedToken.dc === cfg.dc &&
    Date.now() < cachedToken.expiresAt &&
    (!forceRefresh || Date.now() - (cachedToken.refreshedAt || 0) < 30 * 1000)
  ) {
    return cachedToken.accessToken;
  }

  // Reuse persisted valid access token across server restarts to avoid Zoho refresh throttling
  if (
    !forceRefresh &&
    cfg.accessToken &&
    cfg.accessTokenDc === cfg.dc &&
    Date.now() < Number(cfg.accessTokenExpiresAt || 0)
  ) {
    cachedToken = {
      accessToken: cfg.accessToken,
      expiresAt: Number(cfg.accessTokenExpiresAt),
      dc: cfg.dc,
    };
    scheduleProactiveTokenRefresh(cachedToken.expiresAt);
    return cachedToken.accessToken;
  }

  if (Date.now() < refreshCooldownUntil) {
    const secsLeft = Math.ceil((refreshCooldownUntil - Date.now()) / 1000);
    throw new Error(
      `Zoho token refresh is cooling down after rate-limiting (${secsLeft}s remaining).`
    );
  }

  if (inFlightTokenPromise) {
    return inFlightTokenPromise;
  }

  inFlightTokenPromise = (async () => {
    try {
      const { accounts } = getHosts(cfg.dc);
      const body = new URLSearchParams({
        refresh_token: cfg.refreshToken,
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        grant_type: 'refresh_token',
      });

      const res = await fetch(`${accounts}/oauth/v2/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });

      const data = await res.json();
      if (!res.ok || data.error || !data.access_token) {
        const msg = data.error_description
          ? `${data.error || res.statusText}: ${data.error_description}`
          : data.error || res.statusText;
        const lowerMsg = String(msg).toLowerCase();
        if (lowerMsg.includes('too many requests') || String(data.error) === 'Access Denied') {
          // Back off for 5 minutes so Zoho clears the throttle instead of extending it
          refreshCooldownUntil = Date.now() + 5 * 60 * 1000;
        }
        if (lowerMsg.includes('invalid_code') || lowerMsg.includes('invalid_token') || lowerMsg.includes('invalid_client')) {
          lastTokenInvalidError = msg;
        }
        throw new Error(`Failed to refresh Zoho access token: ${msg}`);
      }

      refreshCooldownUntil = 0;
      lastTokenInvalidError = null;

      const expiresAt = Date.now() + Math.max(60, Number(data.expires_in || 3600) - 300) * 1000;
      cachedToken = {
        accessToken: data.access_token,
        expiresAt,
        dc: cfg.dc,
        refreshedAt: Date.now(),
      };
      const patch = {
        accessToken: data.access_token,
        accessTokenExpiresAt: expiresAt,
        accessTokenDc: cfg.dc,
      };
      if (data.refresh_token) {
        patch.refreshToken = data.refresh_token;
      }
      updateConfig(patch);
      scheduleProactiveTokenRefresh(expiresAt);

      return cachedToken.accessToken;
    } finally {
      inFlightTokenPromise = null;
    }
  })();

  return inFlightTokenPromise;
}

async function zohoFetch(pathAndQuery, { method = 'GET', retryOnAuth = true } = {}) {
  const cfg = getConfig();
  const { people } = getHosts(cfg.dc);
  const token = await getAccessToken(false);

  const res = await fetch(`${people}${pathAndQuery}`, {
    method,
    headers: {
      Authorization: `Zoho-oauthtoken ${token}`,
      Accept: 'application/json',
    },
  });

  if (res.status === 401 && retryOnAuth) {
    const errTxt = await res.text();
    const isScopeMismatch =
      errTxt.includes('7218') ||
      errTxt.toLowerCase().includes('invalid oauth scope') ||
      errTxt.toLowerCase().includes('oauth_scope');
    if (isScopeMismatch) {
      throw new Error(`Zoho API error (401): ${errTxt}`);
    }
    const freshToken = await getAccessToken(true);
    const retryRes = await fetch(`${people}${pathAndQuery}`, {
      method,
      headers: {
        Authorization: `Zoho-oauthtoken ${freshToken}`,
        Accept: 'application/json',
      },
    });
    if (!retryRes.ok) {
      const txt = await retryRes.text();
      throw new Error(`Zoho API error (${retryRes.status}): ${txt}`);
    }
    return retryRes.json();
  }

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Zoho API error (${res.status}): ${txt}`);
  }

  return res.json();
}

function toDdMmmYyyy(isoDate) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, m, d] = isoDate.split('-');
  return `${d}-${months[Number(m) - 1]}-${y}`;
}

function toDdMmYyyy(isoDate) {
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

function looksLikeDateMap(obj) {
  return Boolean(
    obj &&
      typeof obj === 'object' &&
      !Array.isArray(obj) &&
      Object.keys(obj).some((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
  );
}

/**
 * Fetches attendance user report from Zoho People:
 * GET /people/api/attendance/getUserReport
 */
export async function fetchUserAttendanceReport({ sdate, edate, emailId }) {
  const cfg = getConfig();
  const effectiveEmail = emailId ? emailId.toLowerCase() : undefined;

  try {
    return await fetchUserAttendanceReportInternal({ sdate, edate, emailId: effectiveEmail });
  } catch (err) {
    // Retry without emailId (fetches authenticated user) or with signed-in user's email
    const fallbackEmail = cfg.signedInUser?.email?.toLowerCase();
    if (effectiveEmail) {
      console.warn('[zohoClient] getUserReport with emailId failed, retrying without emailId:', err.message);
      return await fetchUserAttendanceReportInternal({ sdate, edate, emailId: undefined });
    }
    if (!effectiveEmail && fallbackEmail) {
      console.warn('[zohoClient] Bulk getUserReport failed, retrying with signed-in user email:', err.message);
      return await fetchUserAttendanceReportInternal({ sdate, edate, emailId: fallbackEmail });
    }
    throw err;
  }
}

async function fetchUserAttendanceReportInternal({ sdate, edate, emailId }) {
  const results = [];
  let startIndex = 0;
  const pageSize = 100;

  while (true) {
    const params = new URLSearchParams({
      sdate,
      edate,
      dateFormat: 'yyyy-MM-dd',
      startIndex: String(startIndex),
    });
    if (emailId) {
      params.set('emailId', emailId);
    }

    const payload = await zohoFetch(`/people/api/attendance/getUserReport?${params.toString()}`);

    if (payload?.error) {
      throw new Error(`Zoho getUserReport error: ${payload.error}`);
    }
    if (payload?.response?.errors) {
      const msg = payload.response.errors?.message || JSON.stringify(payload.response.errors);
      throw new Error(`Zoho getUserReport error: ${msg}`);
    }

    // Zoho single-user getUserReport returns top-level { "YYYY-MM-DD": { ... }, ... } directly
    if (looksLikeDateMap(payload)) {
      results.push({ emailId: emailId || '', attendanceDetails: payload });
      break;
    }

    const rawResult = payload?.result ?? payload?.response?.result;
    const pageItems = Array.isArray(rawResult)
      ? rawResult
      : rawResult && typeof rawResult === 'object'
        ? [{ emailId: emailId || '', attendanceDetails: rawResult.attendanceDetails || rawResult }]
        : [];

    results.push(...pageItems);

    if (emailId || pageItems.length < pageSize) {
      break;
    }
    startIndex += pageSize;
  }

  return results;
}

/**
 * Fetches chronological check-in/check-out punch sessions for a specific date:
 * GET /people/api/attendance/getAttendanceEntries
 */
export async function fetchAttendanceEntries({ date, emailId, empId }) {
  const attempts = [
    { dateStr: toDdMmYyyy(date), dateFormat: 'dd/MM/yyyy hh:mm a', useEmail: false, useEmpId: Boolean(empId) },
    { dateStr: toDdMmYyyy(date), dateFormat: 'dd/MM/yyyy hh:mm a', useEmail: Boolean(emailId), useEmpId: false },
    { dateStr: date, dateFormat: 'yyyy-MM-dd hh:mm a', useEmail: Boolean(emailId), useEmpId: Boolean(empId) },
  ];

  let lastErr = null;
  for (const attempt of attempts) {
    const params = new URLSearchParams({
      date: attempt.dateStr,
      dateFormat: attempt.dateFormat,
    });
    if (attempt.useEmpId && empId) params.set('empId', empId);
    if (attempt.useEmail && emailId) params.set('emailId', emailId.toLowerCase());

    try {
      const payload = await zohoFetch(`/people/api/attendance/getAttendanceEntries?${params.toString()}`);
      if (payload?.error || payload?.response?.errors) {
        const msg = payload?.error || payload?.response?.errors?.message || 'Zoho error';
        lastErr = new Error(msg);
        continue;
      }
      return payload?.response?.result || payload?.result || payload || null;
    } catch (err) {
      lastErr = err;
    }
  }

  if (lastErr) throw lastErr;
  return null;
}

/**
 * Fetches holidays from Zoho People (v3 with legacy getHolidays fallback).
 */
export async function fetchHolidays({ sdate, edate, userId } = {}) {
  for (const fmt of [toDdMmYyyy, toDdMmmYyyy]) {
    try {
      const params = new URLSearchParams();
      if (sdate) params.set('from_date', fmt(sdate));
      if (edate) params.set('to_date', fmt(edate));
      const q = params.toString() ? `?${params.toString()}` : '';
      const v3 = await zohoFetch(`/api/v3/leave-tracker/holidays${q}`);
      if (Array.isArray(v3?.data)) return v3.data;
    } catch {
      // try next format or legacy
    }
  }

  try {
    const q = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    const legacy = await zohoFetch(`/people/api/leave/getHolidays${q}`);
    const rawRes = legacy?.response?.result ?? legacy?.result;
    const list = Array.isArray(rawRes) ? rawRes : rawRes?.Holiday;
    if (Array.isArray(list)) return list;
  } catch (err) {
    console.warn('[zohoClient] Holidays unavailable (scope or permission):', err.message);
  }

  return [];
}

/**
 * Fetches leave entries from Zoho People Leave Tracker v3 (with v2 fallback).
 */
export async function fetchLeaveEntries({ sdate, edate }) {
  for (const fmt of [toDdMmYyyy, toDdMmmYyyy]) {
    try {
      const params = new URLSearchParams({
        from_date: fmt(sdate),
        to_date: fmt(edate),
        approval_status: 'ALL',
        data_select: 'ALL',
      });
      const v3 = await zohoFetch(`/api/v3/leave-tracker/leaves?${params.toString()}`);
      if (Array.isArray(v3?.data)) return v3.data;
      if (Array.isArray(v3?.result)) return v3.result;
    } catch {
      // try next format
    }
  }

  for (const fmt of [toDdMmYyyy, (d) => d]) {
    try {
      const params = new URLSearchParams({
        from: fmt(sdate),
        to: fmt(edate),
      });
      const v2 = await zohoFetch(`/people/api/v2/leavetracker/leaves/records?${params.toString()}`);
      if (Array.isArray(v2?.result)) return v2.result;
      if (v2?.records && typeof v2.records === 'object') return Object.values(v2.records);
      if (v2?.response?.result) return v2.response.result;
    } catch {
      // try next format
    }
  }

  return [];
}

/**
 * Fetches employee directory metadata (name, department, role, email) if ZOHOPEOPLE.forms.READ is granted.
 */
function isZohoErrorPayload(rec) {
  if (!rec || typeof rec !== 'object') return false;
  return Boolean(rec.errorcode !== undefined || rec['Response status'] !== undefined);
}

function unwrapEmployeeItem(item) {
  if (!item || typeof item !== 'object') return null;
  if (
    item?.EmployeeID ||
    item?.['Employee ID'] ||
    item?.['First Name'] ||
    item?.FirstName ||
    item?.EmailID ||
    item?.['Email ID']
  ) {
    return item;
  }
  const firstVal = Object.values(item)[0];
  if (Array.isArray(firstVal) && firstVal[0] && typeof firstVal[0] === 'object') {
    return firstVal[0];
  }
  return item;
}

function mapZohoEmployeeRecord(item, dc, singleFallbackEmail = '') {
  const rec = unwrapEmployeeItem(item);
  if (!rec || isZohoErrorPayload(rec)) return null;
  const erecno = String(rec?.Zoho_ID || rec?.recordId || rec?.erecno || '').trim();
  const empId = String(rec?.EmployeeID || rec?.['Employee ID'] || erecno || '').trim();
  const email = String(
    rec?.EmailID || rec?.['Email ID'] || rec?.TeamEmailID || singleFallbackEmail || ''
  ).toLowerCase();
  const firstName = rec?.FirstName || rec?.['First Name'] || '';
  const lastName = rec?.LastName || rec?.['Last Name'] || '';
  const fullName = `${firstName} ${lastName}`.trim() || rec?.FullName || email || empId;
  const department = rec?.Department || '';
  const departmentId = String(rec?.['Department.ID'] || '').trim();
  const subDepartment = rec?.['Sub-department'] || rec?.Sub_department || '';
  const designation = rec?.Designation || '';
  const location = rec?.Location || rec?.LocationName || '';
  const floor = rec?.Floor || '';
  const reportingManager = rec?.['Reporting Manager'] || rec?.Reporting_To || '';
  const workstation = rec?.['Seating Location (Workstation)'] || rec?.Workstation_Number || '';
  const employeeType = rec?.['Employee type'] || rec?.Employee_type || '';
  const workPhone = rec?.['Work phone'] || rec?.Work_phone || '';
  const experience = rec?.['MariApps Experience'] || rec?.['Experience.displayValue'] || '';
  const dateOfBirth = String(
    rec?.['Birth Date'] ||
      rec?.Date_of_birth ||
      rec?.DateofBirth ||
      rec?.['Date of Birth'] ||
      rec?.['Date of birth'] ||
      rec?.DOB ||
      ''
  ).trim();
  const dateOfJoining = String(
    rec?.Dateofjoining ||
      rec?.Date_of_joining ||
      rec?.['Date of Joining'] ||
      rec?.['Date of joining'] ||
      rec?.['Joining Date'] ||
      ''
  ).trim();
  const employeeStatus = String(
    rec?.Employeestatus ||
      rec?.EmployeeStatus ||
      rec?.['Employee Status'] ||
      rec?.['Employee status'] ||
      'Active'
  ).trim();
  const rawPhoto = String(rec?.Photo_downloadUrl || rec?.Photo || '').trim();
  const photoUrl = rawPhoto
    ? rawPhoto.startsWith('http')
      ? rawPhoto
      : `https://people.zoho.${dc}/api/${rawPhoto.replace(/^\/+/, '')}`
    : '';
  return {
    erecno,
    empId,
    email,
    name: fullName,
    department,
    departmentId,
    subDepartment,
    designation,
    location,
    floor,
    reportingManager,
    workstation,
    employeeType,
    workPhone,
    experience,
    dateOfBirth,
    dateOfJoining,
    employeeStatus,
    photoUrl,
  };
}

export async function fetchEmployeesDirectory() {
  try {
    const allRecords = [];
    for (let sIndex = 0; sIndex < 400; sIndex += 200) {
      const payload = await zohoFetch(
        `/people/api/forms/P_EmployeeView/records?sIndex=${sIndex}&limit=200`
      );
      const batch = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.response?.result)
          ? payload.response.result
          : [];
      allRecords.push(...batch);
      if (batch.length < 200) break;
    }

    const cfg = getConfig();
    const map = new Map();
    for (const item of allRecords) {
      const entry = mapZohoEmployeeRecord(
        item,
        cfg.dc,
        allRecords.length === 1 ? cfg.employeeEmail || '' : ''
      );
      if (!entry) continue;
      if (entry.empId) map.set(entry.empId, entry);
      if (entry.email) map.set(entry.email, entry);
      if (allRecords.length === 1) map.set('*', entry);
    }
    return map;
  } catch (err) {
    console.warn('[zohoClient] Employee directory lookup skipped:', err.message);
    return new Map();
  }
}

/**
 * Fetches teammates belonging to a given department using Zoho People searchParams API.
 */
export async function fetchDepartmentMembers(departmentName) {
  const dept = String(departmentName || '').trim();
  if (!dept) return [];
  const cfg = getConfig();
  const searchParams = JSON.stringify({
    searchField: 'Department',
    searchOperator: 'Is',
    searchText: dept,
  });
  for (const endpoint of [
    `/people/api/forms/employee/getRecords?sIndex=1&limit=200&searchParams=${encodeURIComponent(searchParams)}`,
    `/people/api/forms/P_Employee/getRecords?sIndex=1&limit=200&searchParams=${encodeURIComponent(searchParams)}`,
  ]) {
    try {
      const payload = await zohoFetch(endpoint);
      if (payload?.response?.status === 1) {
        throw new Error(payload?.response?.errors?.message || 'Zoho department team query rejected');
      }
      const rawRes = payload?.response?.result ?? payload?.data;
      const batch = Array.isArray(payload)
        ? payload
        : Array.isArray(rawRes)
          ? rawRes
          : [];
      if (batch.length === 1 && isZohoErrorPayload(batch[0])) {
        throw new Error(`${batch[0].message || 'Error'} (code ${batch[0].errorcode})`);
      }
      const members = batch
        .map((item) => mapZohoEmployeeRecord(item, cfg.dc, ''))
        .filter(Boolean);
      if (members.length > 0) {
        console.log(`[zohoClient] fetchDepartmentMembers (${dept}) count=${members.length}`);
        return members;
      }
    } catch (err) {
      console.warn(`[zohoClient] fetchDepartmentMembers (${dept}) skipped:`, err.message);
    }
  }
  return [];
}

/**
 * Fetches organization departments from Zoho People using dynamic view discovery,
 * bulk getRecords fallbacks, and optional Department ID detail lookup.
 */
export async function fetchDepartments() {
  const discoveredViews = new Set(['P_DepartmentView']);
  try {
    const viewsPayload = await zohoFetch('/people/api/forms/department/views');
    const viewList = Array.isArray(viewsPayload?.response?.result)
      ? viewsPayload.response.result
      : [];
    for (const v of viewList) {
      if (v?.viewName) discoveredViews.add(v.viewName);
    }
    console.log('[zohoClient] department/views:', Array.from(discoveredViews).join(','));
  } catch (err) {
    console.warn('[zohoClient] department/views skipped:', err.message);
  }

  const candidateSpecs = [];
  for (const viewName of discoveredViews) {
    candidateSpecs.push({ endpoint: `/people/api/forms/${viewName}/records`, startIndex: 1, limitParam: 'limit' });
    candidateSpecs.push({ endpoint: `/people/api/forms/${viewName}/records`, startIndex: 0, limitParam: 'limit' });
    candidateSpecs.push({ endpoint: `/people/api/forms/${viewName}/records`, startIndex: null, limitParam: null });
  }
  candidateSpecs.push(
    { endpoint: '/people/api/forms/department/getRecords', startIndex: 1, limitParam: null },
    { endpoint: '/api/forms/department/getRecords', startIndex: 1, limitParam: 'limit' },
    { endpoint: '/people/api/forms/department/getRecords', startIndex: 1, limitParam: 'rec_limit' }
  );

  for (const spec of candidateSpecs) {
    try {
      const allRecords = [];
      const pages = spec.startIndex === null ? [null] : [0, 200];
      for (const offset of pages) {
        let url = spec.endpoint;
        if (offset !== null) {
          const sIndex = spec.startIndex + offset;
          const sep = url.includes('?') ? '&' : '?';
          url = spec.limitParam
            ? `${url}${sep}sIndex=${sIndex}&${spec.limitParam}=200`
            : `${url}${sep}sIndex=${sIndex}`;
        }
        const payload = await zohoFetch(url);
        if (payload?.response?.status === 1) {
          throw new Error(payload?.response?.errors?.message || 'Zoho department query rejected');
        }
        const rawRes = payload?.response?.result ?? payload?.data;
        const batch = Array.isArray(payload)
          ? payload
          : Array.isArray(rawRes)
            ? rawRes
            : rawRes && typeof rawRes === 'object'
              ? Object.values(rawRes)
              : [];
        if (batch.length === 1 && isZohoErrorPayload(batch[0])) {
          throw new Error(`${batch[0].message || 'Zoho view error'} (code ${batch[0].errorcode})`);
        }
        allRecords.push(...batch);
        if (offset === null || batch.length < 200) break;
      }
      if (allRecords.length > 0) {
        const firstRec = Array.isArray(Object.values(allRecords[0] || {})[0])
          ? Object.values(allRecords[0])[0][0]
          : allRecords[0];
        console.log(
          `[zohoClient] fetchDepartments (${spec.endpoint} sIndex=${spec.startIndex}) count=${allRecords.length} keys=${Object.keys(firstRec || {}).join(',')}`
        );
        return allRecords;
      }
    } catch (err) {
      console.warn(`[zohoClient] fetchDepartments (${spec.endpoint} sIndex=${spec.startIndex}) skipped:`, err.message);
      if (
        err.message.includes('7218') ||
        err.message.toLowerCase().includes('invalid oauth scope') ||
        err.message.toLowerCase().includes('cooling down') ||
        err.message.toLowerCase().includes('access denied')
      ) {
        break;
      }
    }
  }

  return [];
}

/**
 * Fetches full details for a single Zoho Department record ID.
 */
export async function fetchDepartmentById(recordId) {
  if (!recordId) return [];
  try {
    const byId = await zohoFetch(
      `/people/api/forms/department/getRecordByID?recordId=${encodeURIComponent(recordId)}`
    );
    const res = byId?.response?.result;
    if (Array.isArray(res) && res.length > 0) {
      console.log('[zohoClient] department/getRecordByID count=', res.length);
      return res;
    }
    if (res && typeof res === 'object') {
      return [res];
    }
  } catch (err) {
    console.warn('[zohoClient] department/getRecordByID skipped:', err.message);
  }
  return [];
}

/**
 * Fetches leave balances & leave type details for an employee (non-fatal if restricted).
 */
export async function fetchLeaveBalanceAndTypes({ userId, erecno, emailId } = {}) {
  const candidates = [erecno, userId, emailId].filter(Boolean);
  for (const id of candidates) {
    try {
      const res = await zohoFetch(
        `/people/api/leave/getLeaveTypeDetails?userId=${encodeURIComponent(id)}`
      );
      const result = res?.response?.result || res?.result;
      if (Array.isArray(result)) return result;
      if (result && typeof result === 'object') {
        const values = Object.values(result);
        if (values.length > 0 && typeof values[0] === 'object') {
          return values;
        }
      }
    } catch {
      // try next identifier
    }
  }

  try {
    const cfg = getConfig();
    const fallbackId = erecno || userId || emailId || cfg.employeeEmail;
    if (fallbackId) {
      const today = new Date().toISOString().slice(0, 10);
      const yearStart = `${today.slice(0, 4)}-01-01`;
      const yearEnd = `${today.slice(0, 4)}-12-31`;
      const params = new URLSearchParams({
        from: toDdMmYyyy(yearStart),
        to: toDdMmYyyy(yearEnd),
        unit: 'Day',
      });
      if (erecno) params.set('employee', JSON.stringify([erecno]));
      const v2 = await zohoFetch(`/people/api/v2/leavetracker/reports/bookedAndBalance?${params.toString()}`);
      if (Array.isArray(v2?.result)) return v2.result;
      if (Array.isArray(v2?.data)) return v2.data;
    }
  } catch {
    // non-fatal
  }

  return [];
}

/**
 * Fetches Performance Goals and KRAs via Zoho People v3 Performance APIs (non-fatal if scope not granted).
 */
export async function fetchPerformanceInsights({ empId, erecno, emailId } = {}) {
  const result = {
    permissionDenied: false,
    errorMessage: null,
    goals: [],
    kras: [],
  };
  const candidates = [empId, erecno, emailId].filter(Boolean);

  function isScopeOrPermError(msg = '') {
    const low = String(msg).toLowerCase();
    return (
      low.includes('401') ||
      low.includes('403') ||
      low.includes('scope') ||
      low.includes('oauth') ||
      low.includes('unauthorized') ||
      low.includes('access denied') ||
      low.includes('permission')
    );
  }

  // 1. Employee Goals
  for (const id of candidates) {
    try {
      const payload = await zohoFetch(`/api/v3/performance/goal/${encodeURIComponent(id)}`);
      const list = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.result)
          ? payload.result
          : [];
      if (list.length > 0) {
        result.goals = list;
      }
      break;
    } catch (err) {
      if (isScopeOrPermError(err.message)) {
        result.permissionDenied = true;
        result.errorMessage =
          'Performance data requires the ZOHOPEOPLE.performance.READ scope. Re-authorize Zoho in Settings to view Goals & KRAs.';
        return result;
      }
    }
  }

  // 2. Employee KRAs -> fallback to KRA library
  let fetchedKra = false;
  for (const id of candidates) {
    try {
      const payload = await zohoFetch(`/api/v3/performance/kra/${encodeURIComponent(id)}`);
      const list = Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.result)
          ? payload.result
          : [];
      result.kras = list;
      fetchedKra = true;
      break;
    } catch (err) {
      if (isScopeOrPermError(err.message)) {
        result.permissionDenied = true;
        result.errorMessage =
          'Performance data requires the ZOHOPEOPLE.performance.READ scope. Re-authorize Zoho in Settings to view Goals & KRAs.';
        return result;
      }
    }
  }

  if (!fetchedKra || result.kras.length === 0) {
    try {
      const lib = await zohoFetch('/api/v3/performance/kra?offset=1&limit=50');
      const list = Array.isArray(lib?.data)
        ? lib.data
        : Array.isArray(lib?.result)
          ? lib.result
          : [];
      if (list.length > 0) result.kras = list;
    } catch (err) {
      if (isScopeOrPermError(err.message) && result.goals.length === 0) {
        result.permissionDenied = true;
        result.errorMessage =
          'Performance data requires the ZOHOPEOPLE.performance.READ scope. Re-authorize Zoho in Settings to view Goals & KRAs.';
      }
    }
  }

  return result;
}

/**
 * Fetches Zoho Home Dashboard announcements and dashboard widget birthdays
 * (requires ZOHOPEOPLE.dashboard.ALL or forms/announcement access; non-fatal if not authorized).
 */
export async function fetchDashboardHomeDetails() {
  const output = {
    permissionDenied: false,
    errorMessage: null,
    announcements: [],
    widgetBirthdays: [],
  };

  function isScopeOrPerm(msg = '') {
    const low = String(msg).toLowerCase();
    return (
      low.includes('401') ||
      low.includes('403') ||
      low.includes('scope') ||
      low.includes('oauth') ||
      low.includes('unauthorized') ||
      low.includes('access denied') ||
      low.includes('permission') ||
      low.includes('7218')
    );
  }

  for (const endpoint of [
    '/people/api/dashboard/getAnnouncements',
    '/people/api/announcement/getAllAnnouncement?startIdx=1',
  ]) {
    try {
      const payload = await zohoFetch(endpoint);
      if (payload?.response?.status === 1) {
        const msg = payload?.response?.errors?.message || '';
        if (isScopeOrPerm(msg)) {
          output.permissionDenied = true;
          output.errorMessage =
            'Authorize ZOHOPEOPLE.dashboard.ALL in Zoho OAuth Settings to sync Home Dashboard Announcements & Birthday widgets.';
        }
        continue;
      }
      const rawRes = payload?.response?.result ?? payload?.data ?? payload?.result;
      const list = Array.isArray(rawRes)
        ? rawRes
        : Array.isArray(rawRes?.Announcements)
          ? rawRes.Announcements
          : Array.isArray(rawRes?.announcements)
            ? rawRes.announcements
            : [];
      if (list.length > 0) {
        output.announcements = list;
        break;
      }
    } catch (err) {
      if (isScopeOrPerm(err.message)) {
        output.permissionDenied = true;
        output.errorMessage =
          'Authorize ZOHOPEOPLE.dashboard.ALL in Zoho OAuth Settings to sync Home Dashboard Announcements & Birthday widgets.';
      }
    }
  }

  try {
    const payload = await zohoFetch('/people/api/dashboard/getBirthdays');
    if (payload?.response?.status === 1) {
      const msg = payload?.response?.errors?.message || '';
      if (isScopeOrPerm(msg)) {
        output.permissionDenied = true;
        output.errorMessage =
          output.errorMessage ||
          'Authorize ZOHOPEOPLE.dashboard.ALL in Zoho OAuth Settings to sync Home Dashboard Announcements & Birthday widgets.';
      }
    } else {
      const rawRes = payload?.response?.result ?? payload?.data ?? payload?.result;
      const list = Array.isArray(rawRes)
        ? rawRes
        : Array.isArray(rawRes?.Birthdays)
          ? rawRes.Birthdays
          : Array.isArray(rawRes?.birthdays)
            ? rawRes.birthdays
            : [];
      if (list.length > 0) {
        output.widgetBirthdays = list;
      }
    }
  } catch (err) {
    if (isScopeOrPerm(err.message)) {
      output.permissionDenied = true;
      output.errorMessage =
        output.errorMessage ||
        'Authorize ZOHOPEOPLE.dashboard.ALL in Zoho OAuth Settings to sync Home Dashboard Announcements & Birthday widgets.';
    }
  }

  return output;
}

const avatarCache = new Map();

export async function fetchEmployeeAvatar(photoUrl) {
  if (!photoUrl) {
    throw new Error('No Zoho photo URL available for this employee.');
  }
  const cfg = getConfig();
  const parsed = new URL(photoUrl);
  const expectedHost = `people.zoho.${cfg.dc}`;
  if (parsed.hostname !== expectedHost) {
    throw new Error(`Unexpected avatar host: ${parsed.hostname}`);
  }

  const cached = avatarCache.get(photoUrl);
  if (cached && Date.now() < cached.expiresAt) {
    return cached;
  }

  const token = await getAccessToken(false);
  const res = await fetch(photoUrl, {
    headers: { Authorization: `Zoho-oauthtoken ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Zoho avatar fetch failed (${res.status})`);
  }
  const contentType = res.headers.get('content-type') || 'image/jpeg';
  const buffer = Buffer.from(await res.arrayBuffer());
  const item = { contentType, buffer, expiresAt: Date.now() + 30 * 60 * 1000 };
  avatarCache.set(photoUrl, item);
  return item;
}

export async function testZohoConnection() {
  const today = new Date().toISOString().slice(0, 10);
  const cfg = getConfig();
  await getAccessToken(true);
  const report = await fetchUserAttendanceReport({
    sdate: today,
    edate: today,
    emailId: cfg.employeeEmail || undefined,
  });
  return {
    ok: true,
    dc: cfg.dc,
    recordsReturned: report.length,
  };
}
