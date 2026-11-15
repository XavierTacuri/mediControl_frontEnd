import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useAuthStore } from '../../stores/authStore';
import { routes, authGuard } from './index.js';

// Router de prueba con historia en memoria (no requiere jsdom/location),
// pero montado sobre la MISMA tabla `routes` y el MISMO `authGuard` que
// usa la app real (src/app/router/index.js) — no una reimplementación.
// Esto es deliberado: una versión anterior de esta prueba retipeaba las
// rutas a mano, con una tabla más corta que nunca llegaba a navegar a
// '/', y por eso no detectó que '/' y el redirect a /dashboard quedaban
// en registros de ruta distintos con el mismo path (pantalla blanca en
// la raíz — ver el comentario en index.js). Probar la tabla real cierra
// ese hueco de cobertura.
function createTestRouter() {
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.beforeEach(authGuard);
  return router;
}

// authGuard ahora es async y espera authStore.bootstrap() (GET
// /api/auth/me) antes de decidir — ver index.js. Para simular "ya hay
// sesión" en una prueba, hay que marcar isBootstrapped = true a mano
// (si no, el guard dispara un fetch real de verdad y lo pisa).
function authenticateAs(user) {
  const authStore = useAuthStore();
  authStore.user = user;
  authStore.isBootstrapped = true;
}

describe('router (tabla de rutas real)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    // Por defecto, sin sesión (401): así los tests que NO llaman
    // authenticateAs() ejercitan el bootstrap real sin tocar la red.
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 401 }))));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('la raíz "/" redirige a /login cuando no hay sesión, sin pantalla en blanco', async () => {
    const router = createTestRouter();
    router.push('/');
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('login');
    // matched no debe incluir un registro de ruta sin componente (eso es
    // justo lo que producía la pantalla en blanco: un <router-view> con
    // nada que mostrar dentro).
    for (const record of router.currentRoute.value.matched) {
      expect(Object.keys(record.components || {}).length).toBeGreaterThan(0);
    }
  });

  it('la raíz "/" redirige a /dashboard cuando ya hay sesión', async () => {
    const router = createTestRouter();
    authenticateAs({ id: 1, name: 'Ana' });
    router.push('/');
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('dashboard');
  });

  it('redirects an unauthenticated visitor from a protected route to /login', async () => {
    const router = createTestRouter();
    router.push('/patients');
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('login');
    expect(router.currentRoute.value.query.redirect).toBe('/patients');
  });

  it('allows navigation to a protected route once authenticated', async () => {
    const router = createTestRouter();
    authenticateAs({ id: 1, name: 'Ana' });
    router.push('/dashboard');
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('dashboard');
  });

  it('redirects an authenticated user away from /login', async () => {
    const router = createTestRouter();
    authenticateAs({ id: 1, name: 'Ana' });
    router.push('/login');
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('dashboard');
  });

  it('renders NotFoundView (not a blank public shell) for an unknown path', async () => {
    const router = createTestRouter();
    router.push('/esto-no-existe');
    await router.isReady();
    expect(router.currentRoute.value.name).toBe('not-found');
    for (const record of router.currentRoute.value.matched) {
      expect(Object.keys(record.components || {}).length).toBeGreaterThan(0);
    }
  });

  it('espera authStore.bootstrap() (GET /api/auth/me) antes de decidir, para no expulsar a un usuario con sesión válida tras recargar', async () => {
    // fetch tarda (una macrotarea) antes de responder con una sesión
    // válida. Si el guard decidiera SIN esperar bootstrap(), vería
    // isAuthenticated === false en ese instante y terminaría en 'login'
    // sin importar qué responda fetch después — por eso basta con
    // comprobar el resultado final para confirmar que sí esperó.
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise((resolve) => {
            setTimeout(
              () =>
                resolve(
                  new Response(
                    JSON.stringify({ user: { id: 1, name: 'Ana' }, clinics: [], activeClinicId: null, csrfToken: 't' }),
                    { status: 200 },
                  ),
                ),
              0,
            );
          }),
      ),
    );
    const router = createTestRouter();
    router.push('/dashboard');
    await router.isReady();

    expect(router.currentRoute.value.name).toBe('dashboard');
  });
});
