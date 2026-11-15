import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useAuthStore } from './authStore';
import { useClinicStore } from './clinicStore';
import { useNotificationStore } from './notificationStore';
import { getCsrfToken } from '../services/apiClient';
import { jsonResponse, errorResponse } from '../test/mockFetch';

const ME_RESPONSE = {
  user: { id: 1, name: 'Ana Torres', email: 'ana@example.test' },
  clinics: [{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['secretary'] }],
  activeClinicId: 1,
  csrfToken: 'csrf-123',
};

describe('authStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('bootstrap (restauración de sesión)', () => {
    it('restores the session from GET /api/auth/me when a valid cookie exists', async () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse(ME_RESPONSE))));
      const authStore = useAuthStore();

      await authStore.bootstrap();

      expect(authStore.isAuthenticated).toBe(true);
      expect(authStore.user).toEqual(ME_RESPONSE.user);
      expect(getCsrfToken()).toBe('csrf-123');
      expect(useClinicStore().activeClinicId).toBe(1);
      expect(authStore.isBootstrapped).toBe(true);
    });

    it('leaves the user unauthenticated (no error) when there is no session (401)', async () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(errorResponse('Authentication required', 401))));
      const authStore = useAuthStore();

      await authStore.bootstrap();

      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.isBootstrapped).toBe(true);
      expect(useNotificationStore().notifications).toHaveLength(0);
    });

    it('notifies (but still ends up unauthenticated) when the backend is unreachable', async () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))));
      const authStore = useAuthStore();

      await authStore.bootstrap();

      expect(authStore.isAuthenticated).toBe(false);
      expect(useNotificationStore().notifications).toHaveLength(1);
      expect(useNotificationStore().notifications[0].type).toBe('warning');
    });

    it('is idempotent: a second call while the first is in flight does not call fetch twice', async () => {
      const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse(ME_RESPONSE)));
      vi.stubGlobal('fetch', fetchSpy);
      const authStore = useAuthStore();

      await Promise.all([authStore.bootstrap(), authStore.bootstrap()]);

      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('handleSessionExpired (sesión expirada a mitad de uso)', () => {
    it('clears user, csrf token and clinic state when there was an active session', async () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse(ME_RESPONSE))));
      const authStore = useAuthStore();
      await authStore.login({ email: 'ana@example.test', password: 'secret' });
      expect(authStore.isAuthenticated).toBe(true);

      authStore.handleSessionExpired();

      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.user).toBeNull();
      expect(getCsrfToken()).toBeNull();
      expect(useClinicStore().clinics).toEqual([]);
    });

    it('is a no-op when there was no session to begin with', () => {
      const authStore = useAuthStore();
      authStore.handleSessionExpired();
      expect(authStore.isAuthenticated).toBe(false);
    });
  });

  describe('login / logout', () => {
    it('logs in against the real endpoint and stores user + csrf + clinics', async () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse(ME_RESPONSE))));
      const authStore = useAuthStore();

      await authStore.login({ email: 'ana@example.test', password: 'secret' });

      expect(authStore.isAuthenticated).toBe(true);
      expect(authStore.status).toBe('success');
      expect(getCsrfToken()).toBe('csrf-123');
    });

    it('sets a visible error and keeps the user logged out on invalid credentials', async () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(errorResponse('Invalid email or password', 401))));
      const authStore = useAuthStore();

      await expect(authStore.login({ email: 'ana@example.test', password: 'wrong' })).rejects.toThrow();

      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.status).toBe('error');
      expect(authStore.error).toBe('Invalid email or password');
    });

    it('logout clears user, csrf token and clinic state even if the request fails', async () => {
      vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse(ME_RESPONSE))));
      const authStore = useAuthStore();
      await authStore.login({ email: 'ana@example.test', password: 'secret' });

      vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))));
      await authStore.logout();

      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.user).toBeNull();
      expect(getCsrfToken()).toBeNull();
      expect(useClinicStore().clinics).toEqual([]);
      expect(useClinicStore().activeClinicId).toBeNull();
    });
  });
});
