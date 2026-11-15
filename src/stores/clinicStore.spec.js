import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useClinicStore } from './clinicStore';
import { useAppointmentEventsStore } from './appointmentEventsStore';
import { jsonResponse } from '../test/mockFetch';
import { FakeEventSource } from '../test/fakeEventSource';

describe('clinicStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('computes permissions from the roles of the ACTIVE clinic only (RBAC)', () => {
    const clinicStore = useClinicStore();
    clinicStore.setClinics(
      [
        { clinic_id: 1, clinic_name: 'A', roles: ['nurse'] },
        { clinic_id: 2, clinic_name: 'B', roles: ['secretary'] },
      ],
      1,
    );
    expect(clinicStore.permissions.has('patients:read')).toBe(false);

    clinicStore.activeClinicId = 2;
    expect(clinicStore.permissions.has('patients:read')).toBe(true);
    expect(clinicStore.permissions.has('patients:delete')).toBe(true);
  });

  it('opens a single SSE connection when the active clinic grants appointments:read', () => {
    const clinicStore = useClinicStore();
    clinicStore.setClinics([{ clinic_id: 1, clinic_name: 'A', roles: ['secretary'] }], 1);

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(useAppointmentEventsStore().isConnected).toBe(false); // open() aún no disparó
  });

  it('does NOT open an SSE connection for a role without appointments:read (nurse)', () => {
    const clinicStore = useClinicStore();
    clinicStore.setClinics([{ clinic_id: 1, clinic_name: 'A', roles: ['nurse'] }], 1);

    expect(FakeEventSource.instances).toHaveLength(0);
  });

  it('reconnects SSE when switching to a different clinic (sección 11: reiniciar al cambiar de consultorio)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ activeClinicId: 2 }))),
    );
    const clinicStore = useClinicStore();
    clinicStore.setClinics(
      [
        { clinic_id: 1, clinic_name: 'A', roles: ['secretary'] },
        { clinic_id: 2, clinic_name: 'B', roles: ['doctor'] },
      ],
      1,
    );
    expect(FakeEventSource.instances).toHaveLength(1);
    const firstConnection = FakeEventSource.instances[0];

    await clinicStore.selectClinic(2);

    expect(firstConnection.closed).toBe(true);
    expect(FakeEventSource.instances).toHaveLength(2);
  });

  it('bumps `version` on every clinic change, so views know to discard stale data', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(jsonResponse({ activeClinicId: 2 }))));
    const clinicStore = useClinicStore();
    clinicStore.setClinics(
      [
        { clinic_id: 1, clinic_name: 'A', roles: ['secretary'] },
        { clinic_id: 2, clinic_name: 'B', roles: ['doctor'] },
      ],
      1,
    );
    const versionAfterLogin = clinicStore.version;

    await clinicStore.selectClinic(2);

    expect(clinicStore.version).toBeGreaterThan(versionAfterLogin);
  });

  it('reset() clears clinics/activeClinicId and closes the SSE connection', () => {
    const clinicStore = useClinicStore();
    clinicStore.setClinics([{ clinic_id: 1, clinic_name: 'A', roles: ['secretary'] }], 1);
    const connection = FakeEventSource.instances[0];

    clinicStore.reset();

    expect(clinicStore.clinics).toEqual([]);
    expect(clinicStore.activeClinicId).toBeNull();
    expect(connection.closed).toBe(true);
  });
});
