import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import EmptyState from './EmptyState.vue';

describe('EmptyState', () => {
  it('renders the required title prop', () => {
    const wrapper = mount(EmptyState, { props: { title: 'Sin pacientes' } });
    expect(wrapper.text()).toContain('Sin pacientes');
  });

  it('renders an optional message', () => {
    const wrapper = mount(EmptyState, { props: { title: 'Sin citas', message: 'Agenda tu primera cita.' } });
    expect(wrapper.text()).toContain('Agenda tu primera cita.');
  });

  it('renders the action slot when provided', () => {
    const wrapper = mount(EmptyState, {
      props: { title: 'Sin pacientes' },
      slots: { action: '<button>Registrar</button>' },
    });
    expect(wrapper.text()).toContain('Registrar');
  });
});
