import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useAppointmentEventsStore } from './appointmentEventsStore';
import { useNotificationStore } from './notificationStore';
import { FakeEventSource } from '../test/fakeEventSource';

describe('appointmentEventsStore (SSE)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('connects once to GET /api/appointments/events with credentials', () => {
    const store = useAppointmentEventsStore();
    store.connect();

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(FakeEventSource.instances[0].url).toBe('/api/appointments/events');
    expect(FakeEventSource.instances[0].options).toEqual({ withCredentials: true });
  });

  it('never opens a second connection while already connected (no duplicates)', () => {
    const store = useAppointmentEventsStore();
    store.connect();
    store.connect();
    store.connect();

    expect(FakeEventSource.instances).toHaveLength(1);
  });

  it.each(['appointment.created', 'appointment.updated', 'appointment.cancelled', 'appointment.completed'])(
    'records %s as lastEvent and pushes a discreet notification with no sensitive data',
    (type) => {
      const store = useAppointmentEventsStore();
      store.connect();
      const source = FakeEventSource.instances[0];

      source.emit(type, { appointment_id: 42, patient_id: 7, doctor_id: 3, status: 'x', occurred_at: 'now' });

      expect(store.lastEvent.type).toBe(type);
      expect(store.lastEvent.data.appointment_id).toBe(42);

      const notifications = useNotificationStore().notifications;
      expect(notifications).toHaveLength(1);
      // La notificación es discreta: ningún nombre, ni siquiera el id de
      // la cita o del paciente (sección 11: "no mostrar datos sensibles").
      expect(notifications[0].message).not.toMatch(/42|7|3/);
    },
  );

  it('disconnects and allows reconnecting afterwards', () => {
    const store = useAppointmentEventsStore();
    store.connect();
    const firstConnection = FakeEventSource.instances[0];

    store.disconnect();
    expect(firstConnection.closed).toBe(true);
    expect(store.isConnected).toBe(false);

    store.connect();
    expect(FakeEventSource.instances).toHaveLength(2);
  });

  it('disconnect() is a no-op when there is nothing to close', () => {
    const store = useAppointmentEventsStore();
    expect(() => store.disconnect()).not.toThrow();
  });
});
