const STORAGE_KEY = 'sa-server-url';

export function isNativeCapacitor() {
  if (typeof window === 'undefined') return false;
  const proto = window.location?.protocol || '';
  return proto === 'capacitor:' || Boolean(window.Capacitor?.isNativePlatform?.());
}

export function getServerBaseUrl() {
  if (typeof window === 'undefined') return '';
  const stored = localStorage.getItem(STORAGE_KEY) || '';
  if (stored) return stored.replace(/\/+$/, '');
  if (isNativeCapacitor()) {
    const mobileDefault = import.meta.env.VITE_MOBILE_API_URL || '';
    if (mobileDefault) return mobileDefault.replace(/\/+$/, '');
  }
  return '';
}

export function setServerBaseUrl(url) {
  if (typeof window === 'undefined') return;
  const clean = String(url || '').trim().replace(/\/+$/, '');
  if (clean) {
    localStorage.setItem(STORAGE_KEY, clean);
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function apiUrl(path) {
  if (!path) return path;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const base = getServerBaseUrl();
  return base ? `${base}${path}` : path;
}

export function apiFetch(path, options = {}) {
  return fetch(apiUrl(path), {
    credentials: 'include',
    ...options,
  });
}
