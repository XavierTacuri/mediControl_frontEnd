import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import PatientForm from './PatientForm.vue';

describe('PatientForm', () => {
  it('pre-fills fields from the patient prop without mutating it', async () => {
    const patient = { id: 1, first_name: 'Ana', last_name: 'Torres', phone: '', email: '' };
    const wrapper = mount(PatientForm, { props: { patient } });
    const inputs = wrapper.findAll('input');
    expect(inputs[0].element.value).toBe('Ana');
    expect(inputs[1].element.value).toBe('Torres');

    await inputs[0].setValue('Ana María');
    expect(patient.first_name).toBe('Ana'); // la prop original no cambia
  });

  it('shows validation errors and does not emit submit for an empty form', async () => {
    const wrapper = mount(PatientForm, { props: { patient: null } });
    await wrapper.find('form').trigger('submit');
    expect(wrapper.text()).toContain('al menos 2 caracteres');
    expect(wrapper.emitted('submit')).toBeUndefined();
  });

  it('emits submit with the trimmed payload when valid', async () => {
    const wrapper = mount(PatientForm, { props: { patient: null } });
    const inputs = wrapper.findAll('input');
    await inputs[0].setValue('Luis');
    await inputs[1].setValue('Mendoza');
    await wrapper.find('form').trigger('submit');

    const emitted = wrapper.emitted('submit');
    expect(emitted).toHaveLength(1);
    expect(emitted[0][0]).toMatchObject({ first_name: 'Luis', last_name: 'Mendoza' });
  });

  it('emits cancel when the cancel button is clicked', async () => {
    const wrapper = mount(PatientForm, { props: { patient: null } });
    await wrapper.findAll('button')[0].trigger('click');
    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });
});
