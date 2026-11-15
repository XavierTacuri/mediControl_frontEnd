import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import BaseButton from './BaseButton.vue';

describe('BaseButton', () => {
  it('renders its slot content', () => {
    const wrapper = mount(BaseButton, { slots: { default: 'Guardar' } });
    expect(wrapper.text()).toContain('Guardar');
  });

  it('is a real <button> element', () => {
    const wrapper = mount(BaseButton);
    expect(wrapper.element.tagName).toBe('BUTTON');
  });

  it('emits click when enabled', async () => {
    const wrapper = mount(BaseButton);
    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  it('is disabled and does not emit click while loading', async () => {
    const wrapper = mount(BaseButton, { props: { loading: true } });
    expect(wrapper.attributes('disabled')).toBeDefined();
    await wrapper.trigger('click');
    expect(wrapper.emitted('click')).toBeUndefined();
  });
});
