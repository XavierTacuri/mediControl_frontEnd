import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import DashboardView from './DashboardView.vue';
import { useClinicStore } from '../stores/clinicStore';
import { useAppointmentEventsStore } from '../stores/appointmentEventsStore';
import { createFetchMock, jsonResponse, errorResponse } from '../test/mockFetch';

const PATIENTS_PAGE = (total) => ({ patients: [], page: 1, limit: 1, total, totalPages: total });
const DOCTORS = { doctors: [{ id: 1, name: 'Dra. Demo' }] };

function mockBackend({ totalPatients = 0, scheduled = 0, confirmed = 0, completed = 0, upcoming = [] } = {}) {
  return createFetchMock([
    { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(PATIENTS_PAGE(totalPatients)) },
    {
      method: 'GET',
      test: (url) => url.startsWith('/api/appointments') && url.includes('status=scheduled') && url.includes('limit=1'),
      handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: scheduled, totalPages: scheduled }),
    },
    {
      method: 'GET',
      test: (url) => url.startsWith('/api/appointments') && url.includes('status=confirmed') && url.includes('limit=1'),
      handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: confirmed, totalPages: confirmed }),
    },
    {
      method: 'GET',
      test: (url) => url.startsWith('/api/appointments') && url.includes('status=completed') && url.includes('limit=1'),
      handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: completed, totalPages: completed }),
    },
    {
      method: 'GET',
      test: (url) => url.startsWith('/api/appointments') && url.includes('status=scheduled') && url.includes('limit=5'),
      handler: () => jsonResponse({ appointments: upcoming.filter((a) => a.status === 'scheduled'), page: 1, limit: 5, total: 0, totalPages: 0 }),
    },
    {
      method: 'GET',
      test: (url) => url.startsWith('/api/appointments') && url.includes('status=confirmed') && url.includes('limit=5'),
      handler: () => jsonResponse({ appointments: upcoming.filter((a) => a.status === 'confirmed'), page: 1, limit: 5, total: 0, totalPages: 0 }),
    },
    { method: 'GET', test: (url) => url === '/api/appointments/doctors', handler: () => jsonResponse(DOCTORS) },
  ]);
}

function asSecretary() {
  useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['secretary'] }], 1);
}

describe('DashboardView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows real counts derived from GET /api/patients and GET /api/appointments (no invented numbers)', async () => {
    asSecretary();
    vi.stubGlobal('fetch', mockBackend({ totalPatients: 4, scheduled: 2, confirmed: 1, completed: 3 }));
    const wrapper = mount(DashboardView);
    await flushPromises();

    expect(wrapper.text()).toContain('4');
    expect(wrapper.text()).toContain('Pacientes');
    expect(wrapper.text()).toContain('2');
    expect(wrapper.text()).toContain('Citas programadas');
  });

  it('shows "Sin acceso" instead of a number for a resource the role cannot read', async () => {
    useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['admin'] }], 1); // sin acceso clínico
    vi.stubGlobal('fetch', createFetchMock([]));
    const wrapper = mount(DashboardView);
    await flushPromises();

    expect(wrapper.text()).toContain('Sin acceso');
    expect(wrapper.text()).toContain('no tiene acceso a pacientes ni citas');
  });

  it('shows an error state (not a crash) if a count request fails unexpectedly', async () => {
    asSecretary();
    // Todas las demás llamadas que fetchSummary dispara en paralelo
    // responden con normalidad; solo /api/patients falla con un 500 real.
    vi.stubGlobal('fetch', createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => errorResponse('Internal server error', 500) },
      { method: 'GET', test: (url) => url.startsWith('/api/appointments') && url.includes('limit=1'), handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: 0, totalPages: 0 }) },
      { method: 'GET', test: (url) => url.startsWith('/api/appointments') && url.includes('limit=5'), handler: () => jsonResponse({ appointments: [], page: 1, limit: 5, total: 0, totalPages: 0 }) },
      { method: 'GET', test: (url) => url === '/api/appointments/doctors', handler: () => jsonResponse(DOCTORS) },
    ]));
    const wrapper = mount(DashboardView);
    await flushPromises();

    expect(wrapper.text()).toContain('Ocurrió un error en el servidor');
  });

  it('lists upcoming (scheduled + confirmed) appointments sorted by date, with resolved names', async () => {
    asSecretary();
    vi.stubGlobal(
      'fetch',
      createFetchMock([
        { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse({ patients: [
          { id: 1, first_name: 'Carlos', last_name: 'Later', phone: '', email: '' },
          { id: 2, first_name: 'Beatriz', last_name: 'Sooner', phone: '', email: '' },
        ], page: 1, limit: 100, total: 2, totalPages: 1 }) },
        { method: 'GET', test: (url) => url === '/api/appointments/doctors', handler: () => jsonResponse(DOCTORS) },
        { method: 'GET', test: (url) => url.startsWith('/api/appointments') && url.includes('status=scheduled') && url.includes('limit=1'), handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: 0, totalPages: 0 }) },
        { method: 'GET', test: (url) => url.startsWith('/api/appointments') && url.includes('status=confirmed') && url.includes('limit=1'), handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: 0, totalPages: 0 }) },
        { method: 'GET', test: (url) => url.startsWith('/api/appointments') && url.includes('status=completed') && url.includes('limit=1'), handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: 0, totalPages: 0 }) },
        {
          method: 'GET',
          test: (url) => url.startsWith('/api/appointments') && url.includes('status=scheduled') && url.includes('limit=5'),
          // La cita "Sooner" (20-nov) es la más próxima, pero el backend
          // la devuelve en SEGUNDO lugar dentro de este status — el
          // ordenamiento final por fecha lo hace la vista, no el backend.
          handler: () => jsonResponse({ appointments: [
            { id: 1, patient_id: 1, doctor_id: 1, starts_at: '2026-12-01T10:00:00.000Z', status: 'scheduled' },
            { id: 2, patient_id: 2, doctor_id: 1, starts_at: '2026-11-20T10:00:00.000Z', status: 'scheduled' },
          ], page: 1, limit: 5, total: 2, totalPages: 1 }) },
        { method: 'GET', test: (url) => url.startsWith('/api/appointments') && url.includes('status=confirmed') && url.includes('limit=5'), handler: () => jsonResponse({ appointments: [], page: 1, limit: 5, total: 0, totalPages: 0 }) },
      ]),
    );
    const wrapper = mount(DashboardView);
    await flushPromises();

    const text = wrapper.text();
    expect(text).toContain('Beatriz Sooner');
    expect(text).toContain('Carlos Later');
    // La cita más próxima (Sooner, 20-nov) aparece ANTES que la más
    // lejana (Later, 1-dic), sin importar en qué orden la devolvió la API.
    expect(text.indexOf('Beatriz Sooner')).toBeLessThan(text.indexOf('Carlos Later'));
  });

  it('refreshes indicators when an SSE event arrives (sección 11)', async () => {
    asSecretary();
    let scheduledCount = 1;
    const fetchSpy = createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(PATIENTS_PAGE(1)) },
      {
        method: 'GET',
        test: (url) => url.startsWith('/api/appointments') && url.includes('status=scheduled') && url.includes('limit=1'),
        handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: scheduledCount, totalPages: 1 }),
      },
      { method: 'GET', test: (url) => url.startsWith('/api/appointments') && url.includes('status=confirmed') && url.includes('limit=1'), handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: 0, totalPages: 0 }) },
      { method: 'GET', test: (url) => url.startsWith('/api/appointments') && url.includes('status=completed') && url.includes('limit=1'), handler: () => jsonResponse({ appointments: [], page: 1, limit: 1, total: 0, totalPages: 0 }) },
      { method: 'GET', test: (url) => url.startsWith('/api/appointments') && url.includes('limit=5'), handler: () => jsonResponse({ appointments: [], page: 1, limit: 5, total: 0, totalPages: 0 }) },
      { method: 'GET', test: (url) => url === '/api/appointments/doctors', handler: () => jsonResponse(DOCTORS) },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(DashboardView);
    await flushPromises();
    expect(wrapper.text()).toContain('1');

    scheduledCount = 5;
    useAppointmentEventsStore().lastEvent = { type: 'appointment.created', data: {}, receivedAt: Date.now() };
    await flushPromises();

    expect(wrapper.text()).toContain('5');
  });
});
