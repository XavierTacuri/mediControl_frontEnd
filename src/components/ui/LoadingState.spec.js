import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import LoadingState from './LoadingState.vue';

describe('LoadingState', () => {
  it('exposes role="status" so screen readers announce it', () => {
    const wrapper = mount(LoadingState);
    expect(wrapper.attributes('role')).toBe('status');
  });

  it('renders a custom label', () => {
    const wrapper = mount(LoadingState, { props: { label: 'Cargando pacientes…' } });
    expect(wrapper.text()).toContain('Cargando pacientes…');
  });
});
