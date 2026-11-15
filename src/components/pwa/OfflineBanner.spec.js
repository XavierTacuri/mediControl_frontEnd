import { afterEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import OfflineBanner from './OfflineBanner.vue';

describe('OfflineBanner (sección 8/9)', () => {
  afterEach(() => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    vi.unstubAllGlobals();
  });

  it('is hidden while online', () => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    const wrapper = mount(OfflineBanner);
    expect(wrapper.find('.offline-banner').exists()).toBe(false);
  });

  it('shows the exact proposed message when offline', () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    const wrapper = mount(OfflineBanner);
    expect(wrapper.text()).toContain(
      'Sin conexión a internet. MediControl necesita conexión para consultar pacientes y gestionar citas médicas. Comprueba tu conexión e inténtalo nuevamente.',
    );
  });

  it('never mentions specific patient/appointment records while offline', () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    const wrapper = mount(OfflineBanner);
    expect(wrapper.text().toLowerCase()).not.toMatch(/paciente\s+\d|cita\s+#/);
  });

  it('reappears live when the connection drops (reacts to the "offline" event)', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    const wrapper = mount(OfflineBanner);
    expect(wrapper.find('.offline-banner').exists()).toBe(false);

    window.dispatchEvent(new Event('offline'));
    await wrapper.vm.$nextTick();

    expect(wrapper.find('.offline-banner').exists()).toBe(true);
  });

  it('"Reintentar conexión" reloads the page (the honest way to re-check, not a fake success)', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    const reloadSpy = vi.fn();
    // jsdom no permite redefinir window.location.reload directamente
    // (no es configurable); se sustituye `location` entero.
    vi.stubGlobal('location', { ...window.location, reload: reloadSpy });
    const wrapper = mount(OfflineBanner);

    await wrapper.find('button').trigger('click');

    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });
});
