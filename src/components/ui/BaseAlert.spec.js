import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import BaseAlert from './BaseAlert.vue';

describe('BaseAlert', () => {
  it('renders the message prop', () => {
    const wrapper = mount(BaseAlert, { props: { type: 'info', message: 'Operación exitosa' } });
    expect(wrapper.text()).toContain('Operación exitosa');
  });

  it('announces errors assertively via aria-live', () => {
    const wrapper = mount(BaseAlert, { props: { type: 'error', message: 'Algo falló' } });
    expect(wrapper.attributes('aria-live')).toBe('assertive');
  });

  it('emits dismiss when the close button is clicked', async () => {
    const wrapper = mount(BaseAlert, { props: { type: 'info', message: 'Aviso', dismissible: true } });
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('dismiss')).toHaveLength(1);
  });

  it('does not render a close button when dismissible is false', () => {
    const wrapper = mount(BaseAlert, { props: { type: 'info', message: 'Aviso' } });
    expect(wrapper.find('button').exists()).toBe(false);
  });
});
