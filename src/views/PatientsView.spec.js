import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import PatientsView from './PatientsView.vue';
import { useClinicStore } from '../stores/clinicStore';
import { useNotificationStore } from '../stores/notificationStore';
import { createFetchMock, jsonResponse, errorResponse } from '../test/mockFetch';

function patientsPage(patients, overrides = {}) {
  return { patients, page: 1, limit: 10, total: patients.length, totalPages: 1, ...overrides };
}

function asSecretary() {
  useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['secretary'] }], 1);
}

function asNurse() {
  useClinicStore().setClinics([{ clinic_id: 1, clinic_name: 'Consultorio Demo', roles: ['nurse'] }], 1);
}

// BaseModal usa <Teleport to="body">: su contenido se renderiza fuera del
// árbol del wrapper montado, directamente en document.body. find()/findAll()
// del wrapper del componente no lo ven — hay que buscarlo con un
// DOMWrapper sobre document.body.
function body() {
  return new DOMWrapper(document.body);
}

describe('PatientsView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('loads and renders patients from GET /api/patients (loading -> success)', async () => {
    asSecretary();
    let resolveFetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise((resolve) => { resolveFetch = resolve; })),
    );
    const wrapper = mount(PatientsView);
    await flushPromises();

    expect(wrapper.text()).toContain('Cargando pacientes');

    resolveFetch(jsonResponse(patientsPage([{ id: 1, first_name: 'Ana', last_name: 'Torres', phone: '', email: '' }])));
    await flushPromises();

    expect(wrapper.text()).toContain('Ana Torres');
    expect(wrapper.text()).not.toContain('Cargando pacientes');
  });

  it('shows an empty state when there are no matches', async () => {
    asSecretary();
    vi.stubGlobal('fetch', createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(patientsPage([])) },
    ]));
    const wrapper = mount(PatientsView);
    await flushPromises();

    expect(wrapper.text()).toContain('No se encontraron pacientes');
  });

  it('shows a clear, non-technical message on a 403 and does not retry automatically', async () => {
    asNurse(); // sin patients:read
    const fetchSpy = createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => errorResponse('Insufficient permissions for this operation', 403) },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(PatientsView);
    await flushPromises();

    expect(wrapper.text()).toContain('No tienes permiso');
    expect(fetchSpy).toHaveBeenCalledTimes(1); // no reintenta solo
  });

  it('shows a generic error (never a raw SQLite message) on a 500 and allows retrying', async () => {
    asSecretary();
    let callCount = 0;
    vi.stubGlobal('fetch', createFetchMock([
      {
        method: 'GET',
        test: (url) => url.startsWith('/api/patients'),
        handler: () => {
          callCount += 1;
          return callCount === 1 ? errorResponse('Internal server error', 500) : jsonResponse(patientsPage([]));
        },
      },
    ]));
    const wrapper = mount(PatientsView);
    await flushPromises();
    expect(wrapper.text()).toContain('Ocurrió un error en el servidor');

    const retryButton = wrapper.findAll('button').find((b) => b.text().includes('Reintentar'));
    await retryButton.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('No se encontraron pacientes');
  });

  it('debounces search: typing fast only triggers one request for the final value', async () => {
    asSecretary();
    const fetchSpy = createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(patientsPage([])) },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(PatientsView);
    await flushPromises();
    fetchSpy.mockClear();

    const input = wrapper.find('#patient-search');
    await input.setValue('A');
    await input.setValue('An');
    await input.setValue('Ana');

    // Todavía nada bastante antes de los 300ms que exige el debounce
    // (margen amplio a propósito: un chequeo pegado a los 300ms es frágil
    // ante el jitter normal de un entorno de CI/test).
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(fetchSpy).not.toHaveBeenCalled();

    await new Promise((resolve) => setTimeout(resolve, 200));
    await flushPromises();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.calls[0].url).toContain('search=Ana');
  }, 10000);

  it('discards a stale (out-of-order) response instead of overwriting the latest one', async () => {
    asSecretary();
    const slow = { promise: null, resolve: null };
    slow.promise = new Promise((resolve) => { slow.resolve = resolve; });
    let call = 0;
    vi.stubGlobal('fetch', createFetchMock([
      {
        method: 'GET',
        test: (url) => url.startsWith('/api/patients'),
        handler: async () => {
          call += 1;
          if (call === 1) {
            await slow.promise; // la primera petición ("Ana") tarda más que la segunda
            return jsonResponse(patientsPage([{ id: 1, first_name: 'STALE', last_name: 'Ana', phone: '', email: '' }]));
          }
          return jsonResponse(patientsPage([{ id: 2, first_name: 'FRESH', last_name: 'Luis', phone: '', email: '' }]));
        },
      },
    ]));
    const wrapper = mount(PatientsView);
    await flushPromises();

    await wrapper.find('#patient-search').setValue('Ana');
    await new Promise((resolve) => setTimeout(resolve, 320));
    await wrapper.find('#patient-search').setValue('Luis');
    await new Promise((resolve) => setTimeout(resolve, 320));
    await flushPromises();

    // La respuesta "fresca" ya llegó; ahora resolvemos la vieja ("stale"),
    // que nunca debe pisar lo que ya se mostró.
    slow.resolve();
    await flushPromises();

    expect(wrapper.text()).toContain('FRESH Luis');
    expect(wrapper.text()).not.toContain('STALE');
  }, 10000);

  it('paginates using the page returned by the backend, not a client-side slice', async () => {
    asSecretary();
    const fetchSpy = createFetchMock([
      {
        method: 'GET',
        test: (url) => url.startsWith('/api/patients'),
        handler: (url) => {
          const page = new URL(url, 'http://x').searchParams.get('page') || '1';
          return jsonResponse(patientsPage([{ id: Number(page), first_name: `Page${page}`, last_name: 'X', phone: '', email: '' }], { page: Number(page), total: 20, totalPages: 2 }));
        },
      },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(PatientsView);
    await flushPromises();
    expect(wrapper.text()).toContain('Page1 X');

    const nextButton = wrapper.findAll('button').find((b) => b.text() === 'Siguiente');
    await nextButton.trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('Page2 X');
    expect(fetchSpy.calls.at(-1).url).toContain('page=2');
  });

  it('creates a patient via POST and refreshes the list, without ever sending a clinic_id', async () => {
    asSecretary();
    const fetchSpy = createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(patientsPage([])) },
      { method: 'POST', test: (url) => url === '/api/patients', handler: () => jsonResponse({ id: 9 }, 201) },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(PatientsView);
    await flushPromises();

    await wrapper.find('button').trigger('click'); // "Nuevo paciente"
    await flushPromises();
    const inputs = body().findAll('input');
    await inputs[0].setValue('Luis');
    await inputs[1].setValue('Mendoza');
    await body().find('form').trigger('submit');
    await flushPromises();

    const postCall = fetchSpy.calls.find((c) => c.method === 'POST');
    expect(postCall.url).toBe('/api/patients');
    expect(JSON.parse(postCall.options.body)).not.toHaveProperty('clinic_id');
    expect(fetchSpy.calls.filter((c) => c.method === 'GET')).toHaveLength(2); // carga inicial + recarga tras crear
  });

  it('prevents a duplicate submit while the first create request is still in flight', async () => {
    asSecretary();
    let resolvePost;
    const fetchSpy = createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(patientsPage([])) },
      { method: 'POST', test: (url) => url === '/api/patients', handler: () => new Promise((resolve) => { resolvePost = resolve; }) },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(PatientsView);
    await flushPromises();

    await wrapper.find('button').trigger('click');
    await flushPromises();
    const inputs = body().findAll('input');
    await inputs[0].setValue('Luis');
    await inputs[1].setValue('Mendoza');
    const form = body().find('form');
    await form.trigger('submit');
    await form.trigger('submit'); // segundo envío mientras el primero sigue pendiente
    await flushPromises();

    expect(fetchSpy.calls.filter((c) => c.method === 'POST')).toHaveLength(1);
    resolvePost(jsonResponse({ id: 1 }, 201));
    await flushPromises();
  });

  it('edits a patient via PATCH', async () => {
    asSecretary();
    const fetchSpy = createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(patientsPage([{ id: 1, first_name: 'Ana', last_name: 'Torres', phone: '', email: '' }])) },
      { method: 'PATCH', test: (url) => url === '/api/patients/1', handler: () => jsonResponse({ id: 1 }) },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(PatientsView);
    await flushPromises();

    const editButton = wrapper.findAll('button').find((b) => b.text().includes('Editar'));
    await editButton.trigger('click');
    await flushPromises();
    await body().find('form').trigger('submit');
    await flushPromises();

    expect(fetchSpy.calls.some((c) => c.method === 'PATCH' && c.url === '/api/patients/1')).toBe(true);
  });

  it('deletes a patient via DELETE after confirmation', async () => {
    asSecretary();
    window.confirm = vi.fn(() => true);
    const fetchSpy = createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(patientsPage([{ id: 1, first_name: 'Ana', last_name: 'Torres', phone: '', email: '' }])) },
      { method: 'DELETE', test: (url) => url === '/api/patients/1', handler: () => new Response(null, { status: 204 }) },
    ]);
    vi.stubGlobal('fetch', fetchSpy);
    const wrapper = mount(PatientsView);
    await flushPromises();

    const deleteButton = wrapper.findAll('button').find((b) => b.text().includes('Eliminar'));
    await deleteButton.trigger('click');
    await flushPromises();

    expect(window.confirm).toHaveBeenCalled();
    expect(fetchSpy.calls.some((c) => c.method === 'DELETE')).toBe(true);
  });

  it('shows a clear conflict message (409) when deleting a patient with appointments on record', async () => {
    asSecretary();
    window.confirm = vi.fn(() => true);
    vi.stubGlobal('fetch', createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => jsonResponse(patientsPage([{ id: 1, first_name: 'Ana', last_name: 'Torres', phone: '', email: '' }])) },
      { method: 'DELETE', test: (url) => url === '/api/patients/1', handler: () => errorResponse('Cannot delete a patient with appointments on record', 409) },
    ]));
    const wrapper = mount(PatientsView);
    await flushPromises();

    const deleteButton = wrapper.findAll('button').find((b) => b.text().includes('Eliminar'));
    await deleteButton.trigger('click');
    await flushPromises();

    // El error se muestra como notificación (NotificationsTray vive en
    // App.vue, fuera de esta vista) — se verifica en el store.
    const notifications = useNotificationStore().notifications;
    expect(notifications.some((n) => n.message.includes('No se puede eliminar un paciente con citas registradas'))).toBe(true);
  });

  it('hides the "Nuevo paciente" action for a role without patients:create (nurse)', async () => {
    asNurse();
    vi.stubGlobal('fetch', createFetchMock([
      { method: 'GET', test: (url) => url.startsWith('/api/patients'), handler: () => errorResponse('Insufficient permissions for this operation', 403) },
    ]));
    const wrapper = mount(PatientsView);
    await flushPromises();

    expect(wrapper.findAll('button').some((b) => b.text().includes('Nuevo paciente'))).toBe(false);
  });
});
