import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import InstallPrompt from './InstallPrompt.vue';

function fakeBeforeInstallPromptEvent(outcome = 'accepted') {
  const event = new Event('beforeinstallprompt');
  event.preventDefault = vi.fn();
  event.prompt = vi.fn();
  event.userChoice = Promise.resolve({ outcome });
  return event;
}

describe('InstallPrompt (sección 11)', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows nothing until the browser fires beforeinstallprompt', () => {
    const wrapper = mount(InstallPrompt);
    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('shows the install button once beforeinstallprompt fires, and calls preventDefault (we offer our own UI)', async () => {
    const wrapper = mount(InstallPrompt);
    const event = fakeBeforeInstallPromptEvent();
    window.dispatchEvent(event);
    await wrapper.vm.$nextTick();

    expect(event.preventDefault).toHaveBeenCalled();
    expect(wrapper.find('button').exists()).toBe(true);
  });

  it('clicking the button triggers the real native prompt(), not a fake install message', async () => {
    const wrapper = mount(InstallPrompt);
    const event = fakeBeforeInstallPromptEvent('accepted');
    window.dispatchEvent(event);
    await wrapper.vm.$nextTick();

    await wrapper.find('button').trigger('click');
    await wrapper.vm.$nextTick();

    expect(event.prompt).toHaveBeenCalled();
  });

  it('hides the button again after the prompt is used (a deferred prompt can only be used once)', async () => {
    const wrapper = mount(InstallPrompt);
    const event = fakeBeforeInstallPromptEvent('dismissed');
    window.dispatchEvent(event);
    await wrapper.vm.$nextTick();

    await wrapper.find('button').trigger('click');
    await wrapper.vm.$nextTick();

    expect(wrapper.find('button').exists()).toBe(false);
  });

  it('never shows the install button once the app is already installed (standalone display-mode)', () => {
    // jsdom no implementa matchMedia; se provee un stub mínimo.
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
    const wrapper = mount(InstallPrompt);
    window.dispatchEvent(fakeBeforeInstallPromptEvent());
    expect(wrapper.find('button').exists()).toBe(false);
  });
});
