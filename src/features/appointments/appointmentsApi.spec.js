import { afterEach, describe, expect, it, vi } from 'vitest';
import * as appointmentsApi from './appointmentsApi';
import { jsonResponse } from '../../test/mockFetch';

describe('appointmentsApi', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('listAppointments builds the query string from status/from/to/page/limit', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ appointments: [], page: 1, limit: 10, total: 0, totalPages: 0 })));
    vi.stubGlobal('fetch', fetchSpy);

    await appointmentsApi.listAppointments({ status: 'scheduled', from: '2026-11-01', to: '2026-11-30', page: 1, limit: 10 });

    expect(fetchSpy.mock.calls[0][0]).toBe('/api/appointments?status=scheduled&from=2026-11-01&to=2026-11-30&page=1&limit=10');
  });

  it('listDoctors reads { doctors: [{ id, name }] } from GET /api/appointments/doctors', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({ doctors: [{ id: 1, name: 'Dra. Demo' }] }))));
    const result = await appointmentsApi.listDoctors();
    expect(result).toEqual({ doctors: [{ id: 1, name: 'Dra. Demo' }] });
  });

  it('createAppointment POSTs to /api/appointments', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ id: 1 }, 201)));
    vi.stubGlobal('fetch', fetchSpy);

    await appointmentsApi.createAppointment({ patient_id: 1, doctor_id: 1, starts_at: 'a', ends_at: 'b' });

    expect(fetchSpy.mock.calls[0][1].method).toBe('POST');
  });

  it('updateAppointment PATCHes /api/appointments/:id (reschedule or status change)', async () => {
    const fetchSpy = vi.fn(() => Promise.resolve(jsonResponse({ id: 1, status: 'confirmed' })));
    vi.stubGlobal('fetch', fetchSpy);

    await appointmentsApi.updateAppointment(1, { status: 'confirmed' });

    expect(fetchSpy.mock.calls[0][0]).toBe('/api/appointments/1');
    expect(fetchSpy.mock.calls[0][1].method).toBe('PATCH');
  });

  it('cancelAppointment DELETEs /api/appointments/:id and returns null on 204', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))));
    const result = await appointmentsApi.cancelAppointment(1);
    expect(result).toBeNull();
  });
});
