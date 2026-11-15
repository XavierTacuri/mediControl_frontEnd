import { describe, expect, it } from 'vitest';
import { API_PATH_PATTERN, workboxConfig } from './workboxConfig';

describe('workboxConfig (estrategia de caché, secciones 4/6/7)', () => {
  it('registers NO runtime caching rules at all — /api is never intercepted by the Service Worker', () => {
    expect(workboxConfig.workbox.runtimeCaching).toEqual([]);
  });

  it('excludes /api from the SPA navigation fallback (never serves the HTML shell for an API path)', () => {
    expect(workboxConfig.workbox.navigateFallbackDenylist).toContain(API_PATH_PATTERN);
    expect(API_PATH_PATTERN.test('/api/patients')).toBe(true);
    expect(API_PATH_PATTERN.test('/api/appointments/events')).toBe(true);
    expect(API_PATH_PATTERN.test('/api/auth/login')).toBe(true);
    expect(API_PATH_PATTERN.test('/dashboard')).toBe(false);
  });

  it('updates are controlled by the user, never applied automatically', () => {
    expect(workboxConfig.registerType).toBe('prompt');
  });

  it('does not let the plugin auto-inject a second SW registration (the app registers it itself via usePwaUpdate)', () => {
    expect(workboxConfig.injectRegister).toBe(false);
  });

  it('only precaches the public, unauthenticated favicon as an extra asset (no data file)', () => {
    expect(workboxConfig.includeAssets).toEqual(['icons/favicon.svg']);
  });

  it('removes outdated caches so a previous SW version never lingers with stale assets', () => {
    expect(workboxConfig.workbox.cleanupOutdatedCaches).toBe(true);
  });
});
