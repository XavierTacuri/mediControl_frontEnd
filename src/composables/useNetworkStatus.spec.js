import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { mount } from '@vue/test-utils';
import { useNetworkStatus } from './useNetworkStatus';

function mountWithComposable() {
  let exposed;
  const wrapper = mount(
    defineComponent({
      setup() {
        exposed = useNetworkStatus();
        return () => null;
      },
    }),
  );
  return { wrapper, exposed };
}

describe('useNetworkStatus', () => {
  let originalOnLine;

  beforeEach(() => {
    originalOnLine = Object.getOwnPropertyDescriptor(window.navigator, 'onLine');
  });

  afterEach(() => {
    if (originalOnLine) Object.defineProperty(window.navigator, 'onLine', originalOnLine);
    vi.restoreAllMocks();
  });

  it('uses navigator.onLine as the initial value', () => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    const { exposed } = mountWithComposable();
    expect(exposed.isOnline.value).toBe(true);
  });

  it('reacts to the "offline" event', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
    const { exposed } = mountWithComposable();

    window.dispatchEvent(new Event('offline'));
    expect(exposed.isOnline.value).toBe(false);
  });

  it('reacts to the "online" event', async () => {
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    const { exposed } = mountWithComposable();

    window.dispatchEvent(new Event('online'));
    expect(exposed.isOnline.value).toBe(true);
  });

  it('removes its listeners on unmount (no memory leaks)', () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    const { wrapper } = mountWithComposable();

    const addedTypes = addSpy.mock.calls.filter((call) => ['online', 'offline'].includes(call[0])).map((call) => call[0]);
    expect(addedTypes.sort()).toEqual(['offline', 'online']);

    wrapper.unmount();

    const removedTypes = removeSpy.mock.calls.filter((call) => ['online', 'offline'].includes(call[0])).map((call) => call[0]);
    expect(removedTypes.sort()).toEqual(['offline', 'online']);
  });
});
