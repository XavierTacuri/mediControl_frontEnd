import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import AppointmentForm from './AppointmentForm.vue';

// Unidad 4: el backend rechaza PATCH /api/appointments/:id con 400
// "Unrecognized keys: patient_id, doctor_id" porque updateAppointmentSchema
// (appointments.schema.js) es .strict() y SOLO admite starts_at/ends_at/
// status — a diferencia de createAppointmentSchema (POST), que sí exige
// patient_id/doctor_id. Estas pruebas fijan ese contrato a nivel de
// componente: agendar y reprogramar NUNCA emiten la misma forma de payload.

const PATIENTS = [{ id: 1, first_name: 'Ana', last_name: 'Torres' }];
const DOCTORS = [{ id: 1, name: 'Dra. Demo' }];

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

function mountForm(props = {}) {
  return mount(AppointmentForm, {
    props: { patients: PATIENTS, doctors: DOCTORS, loading: false, serverError: '', appointment: null, ...props },
  });
}

describe('AppointmentForm', () => {
  it('creating an appointment emits exactly the four fields the POST contract expects', async () => {
    const wrapper = mountForm({ appointment: null });

    await wrapper.find('#appointment-patient').setValue('1');
    await wrapper.find('#appointment-doctor').setValue('1');
    await wrapper.find('#appointment-date').setValue('2027-01-15');
    await wrapper.find('#appointment-time').setValue('10:00');
    await wrapper.find('#appointment-duration').setValue(30);
    await wrapper.find('form').trigger('submit');

    const [payload] = wrapper.emitted('submit')[0];
    expect(Object.keys(payload).sort()).toEqual(['doctor_id', 'ends_at', 'patient_id', 'starts_at']);
    expect(payload.patient_id).toBe(1);
    expect(payload.doctor_id).toBe(1);
  });

  it('rescheduling emits ONLY starts_at and ends_at (never patient_id/doctor_id)', async () => {
    const wrapper = mountForm({ appointment: baseAppointment() });

    await wrapper.find('#appointment-date').setValue('2027-01-15');
    await wrapper.find('#appointment-time').setValue('10:00');
    await wrapper.find('form').trigger('submit');

    const [payload] = wrapper.emitted('submit')[0];
    expect(Object.keys(payload).sort()).toEqual(['ends_at', 'starts_at']);
  });

  it('never includes patient_id when rescheduling', async () => {
    const wrapper = mountForm({ appointment: baseAppointment() });

    await wrapper.find('#appointment-date').setValue('2027-01-15');
    await wrapper.find('#appointment-time').setValue('10:00');
    await wrapper.find('form').trigger('submit');

    const [payload] = wrapper.emitted('submit')[0];
    expect(payload).not.toHaveProperty('patient_id');
  });

  it('never includes doctor_id when rescheduling', async () => {
    const wrapper = mountForm({ appointment: baseAppointment() });

    await wrapper.find('#appointment-date').setValue('2027-01-15');
    await wrapper.find('#appointment-time').setValue('10:00');
    await wrapper.find('form').trigger('submit');

    const [payload] = wrapper.emitted('submit')[0];
    expect(payload).not.toHaveProperty('doctor_id');
  });

  it('shows the current patient and doctor as read-only text when rescheduling, not as editable selects', () => {
    const wrapper = mountForm({ appointment: baseAppointment() });

    expect(wrapper.find('#appointment-patient').exists()).toBe(false);
    expect(wrapper.find('#appointment-doctor').exists()).toBe(false);
    expect(wrapper.find('#appointment-patient-readonly').text()).toBe('Ana Torres');
    expect(wrapper.find('#appointment-doctor-readonly').text()).toBe('Dra. Demo');
  });

  it('does not require selecting a patient/doctor when rescheduling (they are fixed, not form fields)', async () => {
    const wrapper = mountForm({ appointment: baseAppointment() });

    await wrapper.find('#appointment-date').setValue('2027-01-15');
    await wrapper.find('#appointment-time').setValue('10:00');
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toHaveLength(1);
    expect(wrapper.text()).not.toContain('Selecciona un paciente');
    expect(wrapper.text()).not.toContain('Selecciona un médico');
  });

  it('prevents a second submission while the first one is still in flight (loading=true)', async () => {
    const wrapper = mountForm({ appointment: baseAppointment() });

    await wrapper.find('#appointment-date').setValue('2027-01-15');
    await wrapper.find('#appointment-time').setValue('10:00');
    await wrapper.find('form').trigger('submit');
    expect(wrapper.emitted('submit')).toHaveLength(1);

    // El primer envío ya está "en vuelo": AppointmentsView pasaría
    // loading=true mientras espera la respuesta del backend.
    await wrapper.setProps({ loading: true });
    await wrapper.find('form').trigger('submit');

    expect(wrapper.emitted('submit')).toHaveLength(1); // sigue en 1, no en 2
  });
});
