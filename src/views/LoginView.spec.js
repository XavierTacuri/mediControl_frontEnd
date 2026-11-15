import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import LoginView from './LoginView.vue';

function createTestRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', redirect: '/login' },
      { path: '/login', name: 'login', component: LoginView },
      { path: '/dashboard', name: 'dashboard', component: { template: '<p>dashboard</p>' } },
    ],
  });
  router.push('/login');
  return router;
}

function jsonResponse(body, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

describe('LoginView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows a visual validation error without calling the API for an invalid form', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const router = createTestRouter();
    await router.isReady();
    const wrapper = mount(LoginView, { global: { plugins: [router] } });

    await wrapper.find('form').trigger('submit');

    expect(wrapper.text()).toContain('correo válido');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('shows a loading state while the login request is in flight', async () => {
    let resolveFetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise((resolve) => { resolveFetch = resolve; })),
    );
    const router = createTestRouter();
    await router.isReady();
    const wrapper = mount(LoginView, { global: { plugins: [router] } });

    await wrapper.find('input[type="email"]').setValue('ana@example.com');
    await wrapper.find('input[type="password"]').setValue('secret123');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.find('button[type="submit"]').attributes('aria-busy')).toBe('true');

    resolveFetch(new Response(JSON.stringify({ message: 'Credenciales inválidas' }), { status: 401 }));
    await flushPromises();
  });

  it('shows an error alert when the backend rejects the credentials', async () => {
    vi.stubGlobal('fetch', vi.fn(() => jsonResponse({ status: 'error', message: 'Credenciales inválidas' }, 401)));
    const router = createTestRouter();
    await router.isReady();
    const wrapper = mount(LoginView, { global: { plugins: [router] } });

    await wrapper.find('input[type="email"]').setValue('ana@example.com');
    await wrapper.find('input[type="password"]').setValue('wrong-password');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.text()).toContain('Credenciales inválidas');
    expect(router.currentRoute.value.name).toBe('login');
  });

  it('shows a connection error (not a crash) when the backend is unreachable', async () => {
    // Simula el backend apagado: fetch rechaza (ECONNREFUSED), no hay
    // respuesta HTTP que parsear. apiClient.js debe convertir esto en un
    // ApiError con mensaje genérico — nunca dejarlo sin capturar.
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('fetch failed'))));
    const router = createTestRouter();
    await router.isReady();
    const wrapper = mount(LoginView, { global: { plugins: [router] } });

    await wrapper.find('input[type="email"]').setValue('ana@example.com');
    await wrapper.find('input[type="password"]').setValue('secret123');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(wrapper.text()).toContain('No se pudo conectar con el servidor');
    expect(router.currentRoute.value.name).toBe('login');
  });

  it('navigates to /dashboard after a successful login', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        jsonResponse({
          user: { id: 1, first_name: 'Ana', last_name: 'Torres' },
          clinics: [],
          activeClinicId: null,
          csrfToken: 'token-123',
        }),
      ),
    );
    const router = createTestRouter();
    await router.isReady();
    const wrapper = mount(LoginView, { global: { plugins: [router] } });

    await wrapper.find('input[type="email"]').setValue('ana@example.com');
    await wrapper.find('input[type="password"]').setValue('secret123');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('dashboard');
  });
});
