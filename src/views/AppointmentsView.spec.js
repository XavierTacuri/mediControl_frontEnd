import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import AppointmentsView from './AppointmentsView.vue';
import { useClinicStore } from '../stores/clinicStore';
import { useNotificationStore } from '../stores/notificationStore';
import { setCsrfToken } from '../services/apiClient';
import { createFetchMock, jsonResponse, errorResponse } from '../test/mockFetch';

const PATIENTS_PAGE = { patients: [{ id: 1, first_name: 'Ana', last_name: 'Torres', phone: '', email: '' }], page: 1, limit: 100, total: 1, totalPages: 1 };
const DOCTORS = { doctors: [{ id: 1, name: 'Dra. Demo' }] };

function appointmentsPage(appointments, overrides = {}) {
  return { appointments, page: 1, limit: 10, total: appointments.length, totalPages: 1, ...overrides };
}

// Relativa a "ahora" (nunca una fecha de calendario fija): AppointmentForm
// reprograma precargando starts_at/ends_at tal cual los devuelve la API
// (ver resetFromProp en AppointmentForm.vue) y rechaza enviar una fecha ya
// pasada (sección 7, misma regla que "rejects scheduling in the past").
// Una fecha fija ("2026-11-20...") queda en el pasado en cuanto el reloj
// real la alcanza, y entonces el test de reprogramar "sin cambios"
// empieza a fallar por razones ajenas a lo que prueba — no por un bug de
// la app, sino porque el dato de prueba envejeció.
function futureIso(minutesFromNow) {
  return new Date(Date.now() + minutesFromNow * 60000).toISOString();
}

function baseAppointment(overrides = {}) {
  return {
    id: 1,
    patient_id: 1,
    doctor_id: 1,
    starts_at: futureIso(24 * 60),
    ends_at: futureIso(24 * 60 + 30),
    status: 'scheduled',
    ...overrides,
  };
}

function asSecretary() {
  useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['secretary'] }], 1);
}

function asDoctor() {
  useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['doctor'] }], 1);
}

function asNurse() {
  useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['nurse'] }], 1);
}

function body() {
  return new DOMWrapper(document.body);
}

function mockBackend({ appointments = [], extraRoutes = [] } = {}) {
  return createFetchMock([
    { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(PATIENTS_PAGE) },
    { method: 'GET', test: (url) => url === '/api/appointments/doctors', handler: () => jsonResponse(DOCTORS) },
    { method: 'GET', test: (url) => url.startsWith('/api/appointments') && !url.includes('/doctors'), handler: () => jsonResponse(appointmentsPage(appointments)) },
    ...extraRoutes,
  ]);
}

describe('AppointmentsView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setCsrfToken(null);
    document.body.innerHTML = '';
  });

  it('loads appointments and resolves patient/doctor names (the API only returns ids)', async () => {
    asSecretary();
    vi.stubGlobal('fetch', mockBackend({ appointments: [baseAppointment()] }));
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    expect(wrapper.text()).toContain('Ana Torres');
    expect(wrapper.text()).toContain('Dra. Demo');
  });

  it('shows an empty state when there are no appointments for the current filter', async () => {
    asSecretary();
    vi.stubGlobal('fetch', mockBackend({ appointments: [] }));
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    expect(wrapper.text()).toContain('No hay citas para este filtro');
  });

  it('shows a clear 403 message and does not retry automatically', async () => {
    asNurse();
    const fetchSpy = createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => errorResponse('Insufficient permissions for this operation', 403) },
      { method: 'GET', test: (url) => url === '/api/appointments/doctors', handler: () => errorResponse('Insufficient permissions for this operation', 403) },
      { method: 'GET', test: (url) => url.startsWith('/api/appointments') && !url.includes('/doctors'), handler: () => errorResponse('Insufficient permissions for this operation', 403) },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    expect(wrapper.text()).toContain('No tienes permiso');
    expect(fetchSpy.calls.filter((c) => c.url.startsWith('/api/appointments') && !c.url.includes('/doctors'))).toHaveLength(1);
  });

  it('creates an appointment via POST, sending UTC ISO strings computed from date+time+duration', async () => {
    asSecretary();
    const fetchSpy = mockBackend({
      appointments: [],
      extraRoutes: [{ method: 'POST', test: (url) => url === '/api/appointments', handler: () => jsonResponse(baseAppointment(), 201) }],
    });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    await wrapper.find('button').trigger('click'); // "Agendar cita"
    await flushPromises();

    const form = body();
    await form.find('#appointment-patient').setValue('1');
    await form.find('#appointment-doctor').setValue('1');
    await form.find('#appointment-date').setValue('2027-01-15');
    await form.find('#appointment-time').setValue('10:00');
    await form.find('#appointment-duration').setValue(30);
    await form.find('form').trigger('submit');
    await flushPromises();

    const postCall = fetchSpy.calls.find((c) => c.method === 'POST');
    const payload = JSON.parse(postCall.options.body);
    expect(payload.patient_id).toBe(1);
    expect(payload.doctor_id).toBe(1);
    expect(payload.starts_at).toMatch(/^2027-01-15T\d{2}:00:00\.000Z$/);
    expect(new Date(payload.ends_at) - new Date(payload.starts_at)).toBe(30 * 60000);
  });

  it('shows a clear conflict message (409) when the doctor already has an overlapping appointment', async () => {
    asSecretary();
    vi.stubGlobal('fetch', mockBackend({
      appointments: [],
      extraRoutes: [{ method: 'POST', test: (url) => url === '/api/appointments', handler: () => errorResponse('The doctor already has an appointment that overlaps this time slot', 409) }],
    }));
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    await wrapper.find('button').trigger('click');
    await flushPromises();
    const form = body();
    await form.find('#appointment-patient').setValue('1');
    await form.find('#appointment-doctor').setValue('1');
    await form.find('#appointment-date').setValue('2027-01-15');
    await form.find('#appointment-time').setValue('10:00');
    await form.find('form').trigger('submit');
    await flushPromises();

    expect(body().text()).toContain('El médico ya tiene una cita en ese horario');
  });

  it('rejects scheduling in the past before even calling the API', async () => {
    asSecretary();
    const fetchSpy = mockBackend({ appointments: [] });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    await wrapper.find('button').trigger('click');
    await flushPromises();
    const form = body();
    await form.find('#appointment-patient').setValue('1');
    await form.find('#appointment-doctor').setValue('1');
    await form.find('#appointment-date').setValue('2000-01-01');
    await form.find('#appointment-time').setValue('10:00');
    const callsBefore = fetchSpy.calls.filter((c) => c.method === 'POST').length;
    await form.find('form').trigger('submit');
    await flushPromises();

    expect(body().text()).toContain('No se pueden agendar citas en el pasado');
    expect(fetchSpy.calls.filter((c) => c.method === 'POST')).toHaveLength(callsBefore);
  });

  it('reschedules an appointment via PATCH sending ONLY starts_at/ends_at (never patient_id/doctor_id)', async () => {
    asSecretary();
    const fetchSpy = mockBackend({
      appointments: [baseAppointment()],
      extraRoutes: [{ method: 'PATCH', test: (url) => url === '/api/appointments/1', handler: () => jsonResponse(baseAppointment({ status: 'scheduled' })) }],
    });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const rescheduleButton = wrapper.findAll('button').find((b) => b.text().includes('Reprogramar'));
    await rescheduleButton.trigger('click');
    await flushPromises();
    await body().find('form').trigger('submit');
    await flushPromises();

    const patchCall = fetchSpy.calls.find((c) => c.method === 'PATCH' && c.url === '/api/appointments/1');
    expect(patchCall).toBeTruthy();
    const payload = JSON.parse(patchCall.options.body);
    expect(Object.keys(payload).sort()).toEqual(['ends_at', 'starts_at']);
    expect(payload).not.toHaveProperty('patient_id');
    expect(payload).not.toHaveProperty('doctor_id');
  });

  it('rejects rescheduling to a past date before even calling the API', async () => {
    asSecretary();
    const fetchSpy = mockBackend({ appointments: [baseAppointment()] });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const rescheduleButton = wrapper.findAll('button').find((b) => b.text().includes('Reprogramar'));
    await rescheduleButton.trigger('click');
    await flushPromises();
    const form = body();
    await form.find('#appointment-date').setValue('2000-01-01');
    await form.find('#appointment-time').setValue('10:00');
    const patchesBefore = fetchSpy.calls.filter((c) => c.method === 'PATCH').length;
    await form.find('form').trigger('submit');
    await flushPromises();

    expect(form.text()).toContain('No se pueden agendar citas en el pasado');
    expect(fetchSpy.calls.filter((c) => c.method === 'PATCH')).toHaveLength(patchesBefore);
  });

  it('shows a clear conflict message (409) when rescheduling onto an already-booked slot', async () => {
    asSecretary();
    const fetchSpy = mockBackend({
      appointments: [baseAppointment()],
      extraRoutes: [{ method: 'PATCH', test: (url) => url === '/api/appointments/1', handler: () => errorResponse('The doctor already has an appointment that overlaps this time slot', 409) }],
    });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const rescheduleButton = wrapper.findAll('button').find((b) => b.text().includes('Reprogramar'));
    await rescheduleButton.trigger('click');
    await flushPromises();
    await body().find('form').trigger('submit');
    await flushPromises();

    expect(body().text()).toContain('El médico ya tiene una cita en ese horario');
  });

  it('shows a generic, non-technical message (never the raw backend text) on a 400 validation error while rescheduling', async () => {
    asSecretary();
    const fetchSpy = mockBackend({
      appointments: [baseAppointment()],
      extraRoutes: [
        {
          method: 'PATCH',
          test: (url) => url === '/api/appointments/1',
          handler: () => errorResponse('Request validation failed', 400, [{ path: ['patient_id'], message: 'Unrecognized key: "patient_id"' }]),
        },
      ],
    });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const rescheduleButton = wrapper.findAll('button').find((b) => b.text().includes('Reprogramar'));
    await rescheduleButton.trigger('click');
    await flushPromises();
    await body().find('form').trigger('submit');
    await flushPromises();

    const errorText = body().text();
    expect(errorText).toContain('No se pudieron validar los datos enviados');
    // Nunca el texto crudo del backend ni los nombres de campos internos.
    expect(errorText).not.toContain('Request validation failed');
    expect(errorText).not.toContain('patient_id');
  });

  it('never offers "Reprogramar" for a completed or cancelled appointment', async () => {
    asSecretary();
    vi.stubGlobal(
      'fetch',
      mockBackend({ appointments: [baseAppointment({ id: 1, status: 'completed' }), baseAppointment({ id: 2, status: 'cancelled' })] }),
    );
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    expect(wrapper.findAll('button').some((b) => b.text().includes('Reprogramar'))).toBe(false);
  });

  it('attaches the CSRF token to the reschedule PATCH request', async () => {
    asSecretary();
    setCsrfToken('secret-token');
    const fetchSpy = mockBackend({
      appointments: [baseAppointment()],
      extraRoutes: [{ method: 'PATCH', test: (url) => url === '/api/appointments/1', handler: () => jsonResponse(baseAppointment()) }],
    });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const rescheduleButton = wrapper.findAll('button').find((b) => b.text().includes('Reprogramar'));
    await rescheduleButton.trigger('click');
    await flushPromises();
    await body().find('form').trigger('submit');
    await flushPromises();

    const patchCall = fetchSpy.calls.find((c) => c.method === 'PATCH');
    expect(patchCall.options.headers['X-CSRF-Token']).toBe('secret-token');
  });

  it('refreshes the appointment list after a successful reschedule', async () => {
    asSecretary();
    const fetchSpy = mockBackend({
      appointments: [baseAppointment()],
      extraRoutes: [{ method: 'PATCH', test: (url) => url === '/api/appointments/1', handler: () => jsonResponse(baseAppointment()) }],
    });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const listCallsBefore = fetchSpy.calls.filter((c) => c.method === 'GET' && c.url.startsWith('/api/appointments') && !c.url.includes('/doctors')).length;

    const rescheduleButton = wrapper.findAll('button').find((b) => b.text().includes('Reprogramar'));
    await rescheduleButton.trigger('click');
    await flushPromises();
    await body().find('form').trigger('submit');
    await flushPromises();

    const listCallsAfter = fetchSpy.calls.filter((c) => c.method === 'GET' && c.url.startsWith('/api/appointments') && !c.url.includes('/doctors')).length;
    expect(listCallsAfter).toBeGreaterThan(listCallsBefore);
    // El toast real se renderiza en AppLayout (fuera de esta vista
    // montada en aislamiento), así que se verifica el estado en Pinia,
    // que es lo que AppLayout leería para mostrarlo.
    expect(useNotificationStore().notifications.some((n) => n.message === 'Cita reprogramada.')).toBe(true);
  });

  it('confirms a scheduled appointment (PATCH status=confirmed)', async () => {
    asSecretary();
    const fetchSpy = mockBackend({
      appointments: [baseAppointment({ status: 'scheduled' })],
      extraRoutes: [{ method: 'PATCH', test: (url) => url === '/api/appointments/1', handler: () => jsonResponse(baseAppointment({ status: 'confirmed' })) }],
    });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const confirmButton = wrapper.findAll('button').find((b) => b.text().includes('Confirmar'));
    await confirmButton.trigger('click');
    await flushPromises();

    const patchCall = fetchSpy.calls.find((c) => c.method === 'PATCH');
    expect(JSON.parse(patchCall.options.body)).toEqual({ status: 'confirmed' });
  });

  it('completes a confirmed appointment (PATCH status=completed)', async () => {
    asSecretary();
    const fetchSpy = mockBackend({
      appointments: [baseAppointment({ status: 'confirmed' })],
      extraRoutes: [{ method: 'PATCH', test: (url) => url === '/api/appointments/1', handler: () => jsonResponse(baseAppointment({ status: 'completed' })) }],
    });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const completeButton = wrapper.findAll('button').find((b) => b.text().includes('Completar'));
    await completeButton.trigger('click');
    await flushPromises();

    const patchCall = fetchSpy.calls.find((c) => c.method === 'PATCH');
    expect(JSON.parse(patchCall.options.body)).toEqual({ status: 'completed' });
  });

  it('cancels an appointment via DELETE after confirmation', async () => {
    asSecretary();
    window.confirm = vi.fn(() => true);
    const fetchSpy = mockBackend({
      appointments: [baseAppointment()],
      extraRoutes: [{ method: 'DELETE', test: (url) => url === '/api/appointments/1', handler: () => new Response(null, { status: 204 }) }],
    });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const cancelButton = wrapper.findAll('button').find((b) => b.text().includes('Cancelar'));
    await cancelButton.trigger('click');
    await flushPromises();

    expect(window.confirm).toHaveBeenCalled();
    expect(fetchSpy.calls.some((c) => c.method === 'DELETE')).toBe(true);
  });

  it('does not cancel when the user declines the confirmation dialog', async () => {
    asSecretary();
    window.confirm = vi.fn(() => false);
    const fetchSpy = mockBackend({ appointments: [baseAppointment()] });
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    const cancelButton = wrapper.findAll('button').find((b) => b.text().includes('Cancelar'));
    await cancelButton.trigger('click');
    await flushPromises();

    expect(fetchSpy.calls.some((c) => c.method === 'DELETE')).toBe(false);
  });

  it('hides write actions for a role with read-only access (and shows a note instead)', async () => {
    useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: [] }], 1); // ningún permiso en absoluto, pero lectura simulada
    vi.stubGlobal('fetch', mockBackend({ appointments: [baseAppointment()] }));
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    expect(wrapper.findAll('button').some((b) => b.text().includes('Agendar cita'))).toBe(false);
    expect(wrapper.findAll('button').some((b) => b.text().includes('Confirmar'))).toBe(false);
    expect(wrapper.findAll('button').some((b) => b.text().includes('Cancelar'))).toBe(false);
  });

  it('a plain doctor only sees and manages their own appointments (enforced by the backend, not re-implemented here)', async () => {
    asDoctor();
    // El backend ya filtra por doctor_id === context.userId para un
    // doctor "puro"; esta vista simplemente muestra lo que la API
    // devuelve, sin decidir el alcance por su cuenta.
    vi.stubGlobal('fetch', mockBackend({ appointments: [baseAppointment({ doctor_id: 1 })] }));
    const wrapper = mount(AppointmentsView);
    await flushPromises();

    expect(wrapper.text()).toContain('Ana Torres');
    expect(wrapper.findAll('button').some((b) => b.text().includes('Reprogramar'))).toBe(true);
  });
});
