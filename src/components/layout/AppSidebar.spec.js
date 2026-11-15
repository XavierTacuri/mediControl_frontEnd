import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory, createRouter } from 'vue-router';
import AppSidebar from './AppSidebar.vue';
import { useAuthStore } from '../../stores/authStore';
import { useClinicStore } from '../../stores/clinicStore';

function createTestRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', redirect: '/dashboard' },
      { path: '/dashboard', name: 'dashboard', component: { template: '<p>dashboard</p>' } },
      { path: '/patients', name: 'patients', component: { template: '<p>patients</p>' } },
      { path: '/appointments', name: 'appointments', component: { template: '<p>appointments</p>' } },
      { path: '/login', name: 'login', component: { template: '<p>login</p>' } },
    ],
  });
  router.push('/dashboard');
  return router;
}

describe('AppSidebar', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows Dashboard, Pacientes and Citas médicas for a role with full clinical access', async () => {
    const router = createTestRouter();
    await router.isReady();
    useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['secretary'] }], 1);
    const wrapper = mount(AppSidebar, { props: { open: false }, global: { plugins: [router] } });

    const linkTexts = wrapper.findAll('a').map((link) => link.text());
    expect(linkTexts).toEqual(['Dashboard', 'Pacientes', 'Citas médicas']);
  });

  it('hides Pacientes and Citas médicas for a role without clinical permissions (nurse)', async () => {
    const router = createTestRouter();
    await router.isReady();
    useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['nurse'] }], 1);
    const wrapper = mount(AppSidebar, { props: { open: false }, global: { plugins: [router] } });

    const linkTexts = wrapper.findAll('a').map((link) => link.text());
    expect(linkTexts).toEqual(['Dashboard']);
  });

  it('emits navigate when a nav link is clicked', async () => {
    const router = createTestRouter();
    await router.isReady();
    useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['secretary'] }], 1);
    const wrapper = mount(AppSidebar, { props: { open: true }, global: { plugins: [router] } });

    await wrapper.find('a').trigger('click');
    expect(wrapper.emitted('navigate')).toHaveLength(1);
  });

  it('logs out and redirects to /login when "Cerrar sesión" is clicked', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))));
    const router = createTestRouter();
    await router.isReady();
    useAuthStore().user = { id: 1, name: 'Ana Torres' };
    const wrapper = mount(AppSidebar, { props: { open: false }, global: { plugins: [router] } });

    await wrapper.find('button').trigger('click');
    await flushPromises();

    expect(useAuthStore().isAuthenticated).toBe(false);
    expect(router.currentRoute.value.name).toBe('login');
  });
});
