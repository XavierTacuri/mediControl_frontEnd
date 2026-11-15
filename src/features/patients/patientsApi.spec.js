import { afterEach, describe, expect, it, vi } from 'vitest';
import * as patientsApi from './patientsApi';
import { jsonResponse } from '../../test/mockFetch';

describe('patientsApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('listPatients builds the query string and never sends a clinic_id (sección 6)', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ patients: [], page: 1, limit: 10, total: 0, totalPages: 0 })));
    vi.stubGlobal('fetch', fetchSpy);

    await patientsApi.listPatients({ search: 'Ana', page: 2, limit: 10 });

    const [url] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/patients?search=Ana&page=2&limit=10');
    expect(url).not.toMatch(/clinic_id/);
  });

  it('listPatients omits empty/undefined filters from the query string', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ patients: [], page: 1, limit: 20, total: 0, totalPages: 0 })));
    vi.stubGlobal('fetch', fetchSpy);

    await patientsApi.listPatients({ search: '' });

    expect(fetchSpy.mock.calls[0][0]).toBe('/api/patients');
  });

  it('createPatient POSTs to /api/patients', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ id: 1 }, 201)));
    vi.stubGlobal('fetch', fetchSpy);

    await patientsApi.createPatient({ first_name: 'Ana', last_name: 'Torres' });

    expect(fetchSpy.mock.calls[0][0]).toBe('/api/patients');
    expect(fetchSpy.mock.calls[0][1].method).toBe('POST');
  });

  it('updatePatient PATCHes /api/patients/:id', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ id: 5 })));
    vi.stubGlobal('fetch', fetchSpy);

    await patientsApi.updatePatient(5, { phone: '123' });

    expect(fetchSpy.mock.calls[0][0]).toBe('/api/patients/5');
    expect(fetchSpy.mock.calls[0][1].method).toBe('PATCH');
  });

  it('deletePatient DELETEs /api/patients/:id and returns null on 204', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))));
    const result = await patientsApi.deletePatient(5);
    expect(result).toBeNull();
  });
});
