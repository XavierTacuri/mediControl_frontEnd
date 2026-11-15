import { ref } from 'vue';
import { vi } from 'vitest';
import { config } from '@vue/test-utils';

// 'virtual:pwa-register/vue' lo resuelve vite-plugin-pwa durante un build
// real (dev o producción); en Vitest ese módulo virtual no existe, así
// que CUALQUIER test que monte App.vue (y por tanto PwaUpdatePrompt.vue)
// fallaría al intentar resolverlo. Este mock por defecto (sin
// actualización pendiente, sin error) basta para que el resto de la
// suite no sepa que existe — las pruebas específicas de PwaUpdatePrompt
// sustituyen esto por su propio `vi.mock` con refs controlables.
vi.mock('virtual:pwa-register/vue', () => ({
  useRegisterSW: () => ({
    offlineReady: ref(false),
    needRefresh: ref(false),
    updateServiceWorker: vi.fn(),
  }),
}));

// Las pruebas de componentes no necesitan transiciones/animaciones reales
// ni iconos SVG completos; esto mantiene los snapshots del DOM legibles.
config.global.config.warnHandler = () => {};

// jsdom no implementa EventSource. clinicStore.syncAppointmentEvents()
// puede intentar abrir una conexión SSE en CUALQUIER prueba que llame
// setClinics()/selectClinic() con un rol que tenga appointments:read,
// aunque esa prueba no esté probando SSE — sin este stub, esas pruebas
// fallarían con "EventSource is not defined" por una razón que no tiene
// nada que ver con lo que están verificando. Las pruebas que SÍ necesitan
// simular mensajes reales sustituyen esto por FakeEventSource (ver
// src/test/fakeEventSource.js) con vi.stubGlobal.
if (typeof globalThis.EventSource === 'undefined') {
  globalThis.EventSource = class NoopEventSource {
    addEventListener() {}
    removeEventListener() {}
    close() {}
  };
}
