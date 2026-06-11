import { apiBaseUrl } from '../config';
import { clearToken, getToken, isPassthroughEnabled } from './token';
import axios from 'axios';

axios.defaults.baseURL = apiBaseUrl;

const api = axios.create({
  withCredentials: true,
});

/**
 * Builds an API URL from a relative path, ensuring no double-prefixing.
 * Throws in development if path includes /api or /api/v0 prefix.
 * @param {string} path - Relative path like "/profile/invite" or "profile/invite"
 * @returns {string} Full URL
 */
export function buildApiUrl(path) {
  // Guard against double-prefixing in development
  if (import.meta.env.DEV) {
    if (path.startsWith('/api/') || path.startsWith('api/')) {
      throw new Error(
        `[api.js] Do not include /api prefix in paths. Got: ${path}`,
      );
    }

    if (path.startsWith('/api/v0') || path.startsWith('api/v0')) {
      throw new Error(
        `[api.js] Do not include /api/v0 prefix in paths. Got: ${path}`,
      );
    }
  }

  const p = path.startsWith('/') ? path : `/${path}`;
  return `${apiBaseUrl}${p}`;
}

// Helper function to get CSRF token from cookie
export const getCsrfTokenFromCookieString = (
  cookieString = document.cookie,
  currentPort = String(window.port || window.location.port || ''),
) => {
  const cookies = cookieString.split(';');
  const parsedCookies = new Map();

  for (let cookie of cookies) {
    cookie = cookie.trim();
    const index = cookie.indexOf('=');
    if (index <= 0) continue;
    const k = cookie.slice(0, index);
    const v = cookie.slice(index + 1);
    parsedCookies.set(k, v);
  }

  if (currentPort) {
    const portScopedToken = parsedCookies.get(`XSRF-TOKEN-${currentPort}`);
    if (portScopedToken) {
      return portScopedToken;
    }
  }

  const legacyToken = parsedCookies.get('XSRF-TOKEN');
  if (legacyToken) {
    return legacyToken;
  }

  const portScopedTokens = [...parsedCookies.entries()].filter(([key]) =>
    key.startsWith('XSRF-TOKEN-'),
  );

  if (portScopedTokens.length === 1) {
    return portScopedTokens[0][1];
  }

  return null;
};

export const reloadAfterUnauthorized = (
  location = window.location,
  mode = import.meta.env.MODE,
) => {
  if (mode === 'test') {
    return false;
  }
  location.reload();
  return true;
};

// Routes whose 401 responses are handled by their callers (session checks,
// login attempts, server/application status probes used around the login
// flow). A 401 from these must never force a page reload.
const UNAUTHORIZED_RELOAD_EXEMPT_ROUTES = ['/application', '/server', '/session'];

export const isUnauthorizedReloadExemptUrl = (url) => {
  let path = String(url ?? '');

  for (const separator of ['?', '#']) {
    const index = path.indexOf(separator);
    if (index !== -1) {
      path = path.slice(0, index);
    }
  }

  if (apiBaseUrl && path.startsWith(apiBaseUrl)) {
    path = path.slice(apiBaseUrl.length) || '/';
  }

  return UNAUTHORIZED_RELOAD_EXEMPT_ROUTES.some(
    (route) => path === route || path.startsWith(`${route}/`),
  );
};

// A hard reload is only useful to kick an authenticated UI back to the login
// form once its session expires. Without a stored token the login form is
// already showing, and reloading would loop forever when any component on the
// login page receives a 401.
export const shouldReloadAfterUnauthorized = ({ hadToken, url }) =>
  Boolean(hadToken) && !isUnauthorizedReloadExemptUrl(url);

api.interceptors.request.use((config) => {
  const token = getToken();

  config.headers['Content-Type'] = 'application/json';

  if (!isPassthroughEnabled() && token) {
    config.headers.Authorization = 'Bearer ' + token;
  }

  // Add CSRF token for state-changing requests (POST/PUT/DELETE/PATCH)
  // Only needed if we're using cookie-based auth (no JWT token)
  const needsCsrf = ['post', 'put', 'delete', 'patch'].includes(
    (config.method || '').toLowerCase(),
  );

  if (needsCsrf) {
    const csrfToken = getCsrfTokenFromCookieString();
    if (csrfToken) {
      config.headers['X-CSRF-TOKEN'] = csrfToken;
    }
  }

  return config;
});

api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Enhance error with better diagnostics
    if (error.response) {
      const status = error.response.status;
      const url = error.response.config?.url || 'unknown';
      const contentLength = error.response.headers['content-length'];

      // Log empty body responses for debugging
      if (contentLength === '0' || contentLength === 0) {
        console.error(`[api.js] HTTP ${status} with empty body from ${url}`);
      }

      // Handle 401 (authentication)
      if (status === 401) {
        const hadToken = Boolean(getToken());

        if (!isUnauthorizedReloadExemptUrl(url)) {
          clearToken();
        }

        if (shouldReloadAfterUnauthorized({ hadToken, url })) {
          console.debug('received 401 from api route, logging out');
          reloadAfterUnauthorized();
        }
      }
    }

    return Promise.reject(error);
  },
);

export default api;
