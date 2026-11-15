import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient, ApiError, getCsrfToken, setCsrfToken, setUnauthorizedHandler } from './apiClient';
import { jsonResponse, errorResponse } from '../test/mockFetch';

describe('apiClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setCsrfToken(null);
    setUnauthorizedHandler(null);
  });

  it('uses relative /api routes and sends credentials: include', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ ok: true })));
    vi.stubGlobal('fetch', fetchSpy);

    await apiClient.get('/patients');

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/patients',
      expect.objectContaining({ credentials: 'include', method: 'GET' }),
    );
  });

  it('parses a JSON body on success', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({ id: 1, first_name: 'Ana' }))));
    const result = await apiClient.get('/patients/1');
    expect(result).toEqual({ id: 1, first_name: 'Ana' });
  });

  it('returns null for a 204 No Content response without trying to parse a body', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))));
    const result = await apiClient.delete('/patients/1');
    expect(result).toBeNull();
  });

  it.each([400, 401, 403, 404, 409, 422, 500])('normalizes a %i response into an ApiError with that status', async (status) => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({ status: 'error', message: `boom ${status}` }, status))));

    await expect(apiClient.get('/patients')).rejects.toMatchObject({
      name: 'ApiError',
      status,
      message: `boom ${status}`,
    });
  });

  it('carries validation details (422/400) through to the ApiError', async () => {
    const details = [{ path: 'email', message: 'Invalid email' }];
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({ status: 'error', message: 'Request validation failed', details }, 400))));

    try {
      await apiClient.post('/patients', { email: 'not-an-email' });
      throw new Error('expected apiClient.post to reject');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect(err.details).toEqual(details);
    }
  });

  it('wraps a network failure (fetch rejects) in a generic ApiError without a status', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))));

    await expect(apiClient.get('/patients')).rejects.toMatchObject({
      name: 'ApiError',
      status: undefined,
    });
  });

  it('re-throws AbortError as-is instead of wrapping it', async () => {
    const abortError = new DOMException('Aborted', 'AbortError');
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(abortError)));

    await expect(apiClient.get('/patients')).rejects.toBe(abortError);
  });

  it('attaches X-CSRF-Token on write methods when a token is set, and never on GET', async () => {
    setCsrfToken('secret-token');
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ ok: true })));
    vi.stubGlobal('fetch', fetchSpy);

    await apiClient.get('/patients');
    await apiClient.post('/patients', { first_name: 'Ana', last_name: 'Torres' });
    await apiClient.patch('/patients/1', { phone: '123' });
    await apiClient.delete('/patients/1');

    const [getCall, postCall, patchCall, deleteCall] = fetchSpy.mock.calls;
    expect(getCall[1].headers['X-CSRF-Token']).toBeUndefined();
    expect(postCall[1].headers['X-CSRF-Token']).toBe('secret-token');
    expect(patchCall[1].headers['X-CSRF-Token']).toBe('secret-token');
    expect(deleteCall[1].headers['X-CSRF-Token']).toBe('secret-token');
  });

  it('never sends a CSRF header when no token has been set (e.g. before login)', async () => {
    expect(getCsrfToken()).toBeNull();
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ ok: true })));
    vi.stubGlobal('fetch', fetchSpy);

    await apiClient.post('/auth/login', { email: 'a@b.com', password: 'x' });

    expect(fetchSpy.mock.calls[0][1].headers['X-CSRF-Token']).toBeUndefined();
  });

  it('calls the unauthorized handler on a 401 from a regular endpoint (session expired mid-use)', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(errorResponse('Authentication required', 401))));
    const handler = vi.fn();
    setUnauthorizedHandler(handler);

    await expect(apiClient.get('/patients')).rejects.toThrow();

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it.each(['/auth/login', '/auth/me'])('does NOT call the unauthorized handler on a 401 from %s', async (path) => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(errorResponse('Invalid email or password', 401))));
    const handler = vi.fn();
    setUnauthorizedHandler(handler);

    await expect(apiClient.get(path)).rejects.toThrow();

    expect(handler).not.toHaveBeenCalled();
  });

  it('forwards an AbortSignal to fetch so the in-flight request can be cancelled', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ ok: true })));
    vi.stubGlobal('fetch', fetchSpy);
    const controller = new AbortController();

    await apiClient.get('/patients', { signal: controller.signal });

    expect(fetchSpy.mock.calls[0][1].signal).toBe(controller.signal);
  });
});
