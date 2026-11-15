import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ref } from 'vue';
import { mount } from '@vue/test-utils';
import PwaUpdatePrompt from './PwaUpdatePrompt.vue';

// Sustituye el mock genérico de src/test/setup.js por uno controlable:
// necesitamos poder forzar needRefresh/offlineReady/un error de registro
// para probar cada rama de la UI.
const mockState = {
  offlineReady: ref(false),
  needRefresh: ref(false),
  updateServiceWorker: vi.fn(),
  registerError: null, // callback-driven, ver factory abajo
};

vi.mock('virtual:pwa-register/vue', () => ({
  useRegisterSW: (options) => {
    if (mockState.registerError) {
      options?.onRegisterError?.(new Error(mockState.registerError));
    }
    return {
      offlineReady: mockState.offlineReady,
      needRefresh: mockState.needRefresh,
      updateServiceWorker: mockState.updateServiceWorker,
    };
  },
}));

describe('PwaUpdatePrompt (registro y actualización controlada, sección 10)', () => {
  beforeEach(() => {
    mockState.offlineReady.value = false;
    mockState.needRefresh.value = false;
    mockState.registerError = null;
    mockState.updateServiceWorker.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows nothing when there is no update, no offline-ready notice and no error', () => {
    const wrapper = mount(PwaUpdatePrompt);
    expect(wrapper.text()).toBe('');
  });

  it('shows an "offline ready" notice once the Service Worker finished precaching', () => {
    mockState.offlineReady.value = true;
    const wrapper = mount(PwaUpdatePrompt);
    expect(wrapper.text()).toContain('lista para abrirse sin conexión');
  });

  it('shows an update notice with a button, and never reloads without the user confirming', async () => {
    mockState.needRefresh.value = true;
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    const wrapper = mount(PwaUpdatePrompt);

    expect(wrapper.text()).toContain('nueva versión');
    const updateButton = wrapper.findAll('button').find((b) => b.text().includes('Actualizar'));
    await updateButton.trigger('click');

    expect(window.confirm).toHaveBeenCalled();
    expect(mockState.updateServiceWorker).not.toHaveBeenCalled(); // el usuario canceló
  });

  it('applies the update (reloading) only after the user confirms', async () => {
    mockState.needRefresh.value = true;
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const wrapper = mount(PwaUpdatePrompt);

    const updateButton = wrapper.findAll('button').find((b) => b.text().includes('Actualizar'));
    await updateButton.trigger('click');

    expect(mockState.updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('surfaces a registration error instead of failing silently', () => {
    mockState.registerError = 'boom';
    const wrapper = mount(PwaUpdatePrompt);
    expect(wrapper.text()).toContain('No se pudo preparar el modo sin conexión');
    expect(wrapper.text()).toContain('boom');
  });
});
