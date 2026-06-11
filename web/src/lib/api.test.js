// <copyright file="api.test.js" company="slskr Team">
// Copyright (c) slskr Team. All rights reserved.
// </copyright>

import {
  getCsrfTokenFromCookieString,
  isUnauthorizedReloadExemptUrl,
  reloadAfterUnauthorized,
  shouldReloadAfterUnauthorized,
} from './api';

describe('api csrf token selection', () => {
  afterEach(() => {
    delete window.port;
  });

  it('prefers the current port scoped csrf token', () => {
    const token = getCsrfTokenFromCookieString(
      'XSRF-TOKEN-5031=https-token; XSRF-TOKEN-5030=http-token',
      '5030',
    );

    expect(token).toBe('http-token');
  });

  it('falls back to the legacy csrf token name', () => {
    const token = getCsrfTokenFromCookieString('XSRF-TOKEN=legacy-token', '');

    expect(token).toBe('legacy-token');
  });

  it('ignores the antiforgery cookie token name', () => {
    const token = getCsrfTokenFromCookieString(
      'XSRF-COOKIE-5030=cookie-token; XSRF-TOKEN-5030=request-token',
      '5030',
    );

    expect(token).toBe('request-token');
  });

  it('falls back to the only port scoped token when the browser url has no port', () => {
    const token = getCsrfTokenFromCookieString(
      'XSRF-TOKEN-5030=request-token',
      '',
    );

    expect(token).toBe('request-token');
  });

  it('uses the injected backend port by default before the browser url port', () => {
    window.port = '5030';

    const token = getCsrfTokenFromCookieString(
      'XSRF-TOKEN-5030=request-token; XSRF-TOKEN-443=proxy-token',
    );

    expect(token).toBe('request-token');
  });

  it('skips browser navigation reload in tests', () => {
    const location = {
      reload: vi.fn(),
    };

    expect(reloadAfterUnauthorized(location, 'test')).toBe(false);
    expect(location.reload).not.toHaveBeenCalled();
  });

  it('reloads the page outside the test environment', () => {
    const location = {
      reload: vi.fn(),
    };

    expect(reloadAfterUnauthorized(location, 'production')).toBe(true);
    expect(location.reload).toHaveBeenCalledWith();
  });
});

describe('unauthorized response handling', () => {
  it('exempts session, server, and application routes from reloads', () => {
    expect(isUnauthorizedReloadExemptUrl('/session')).toBe(true);
    expect(isUnauthorizedReloadExemptUrl('/server')).toBe(true);
    expect(isUnauthorizedReloadExemptUrl('/application')).toBe(true);
  });

  it('exempts subpaths and query strings of exempt routes', () => {
    expect(isUnauthorizedReloadExemptUrl('/session/enabled')).toBe(true);
    expect(
      isUnauthorizedReloadExemptUrl('/application/build?checkForUpdates=true'),
    ).toBe(true);
    expect(
      isUnauthorizedReloadExemptUrl(
        '/application/version/latest?forceCheck=false',
      ),
    ).toBe(true);
  });

  it('exempts absolute api urls built from the api base url', () => {
    expect(isUnauthorizedReloadExemptUrl('/api/v0/session/enabled')).toBe(
      true,
    );
  });

  it('does not exempt other routes or lookalike prefixes', () => {
    expect(isUnauthorizedReloadExemptUrl('/conversations')).toBe(false);
    expect(isUnauthorizedReloadExemptUrl('/rooms/joined')).toBe(false);
    expect(isUnauthorizedReloadExemptUrl('/sessions')).toBe(false);
    expect(isUnauthorizedReloadExemptUrl('/serverstats')).toBe(false);
    expect(isUnauthorizedReloadExemptUrl(undefined)).toBe(false);
  });

  it('reloads only when an authenticated session was active', () => {
    expect(
      shouldReloadAfterUnauthorized({ hadToken: true, url: '/conversations' }),
    ).toBe(true);
    expect(
      shouldReloadAfterUnauthorized({ hadToken: false, url: '/conversations' }),
    ).toBe(false);
  });

  it('never reloads for exempt routes even with an active session', () => {
    expect(
      shouldReloadAfterUnauthorized({
        hadToken: true,
        url: '/application/build?checkForUpdates=true',
      }),
    ).toBe(false);
    expect(
      shouldReloadAfterUnauthorized({ hadToken: true, url: '/session' }),
    ).toBe(false);
  });
});
