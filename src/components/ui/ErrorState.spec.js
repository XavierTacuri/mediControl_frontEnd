import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ErrorState from './ErrorState.vue';

describe('ErrorState', () => {
  it('renders the error message', () => {
    const wrapper = mount(ErrorState, { props: { message: 'No se pudo conectar con el servidor.' } });
    expect(wrapper.text()).toContain('No se pudo conectar con el servidor.');
  });

  it('emits retry when the retry button is clicked', async () => {
    const wrapper = mount(ErrorState, { props: { message: 'Error' } });
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('retry')).toHaveLength(1);
  });
});
