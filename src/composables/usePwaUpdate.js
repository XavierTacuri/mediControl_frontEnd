import { ref } from 'vue';
import { useRegisterSW } from 'virtual:pwa-register/vue';

// Registro y actualización del Service Worker (sección 10). Envuelve
// `virtual:pwa-register/vue` (generado por vite-plugin-pwa) en un único
// composable para que:
//   - El registro ocurra UNA sola vez (Pinia-free: `useRegisterSW` ya es
//     un singleton interno del plugin, así que montar este composable en
//     varios componentes nunca registra el SW dos veces).
//   - La actualización sea SIEMPRE una decisión del usuario
//     (`registerType: 'prompt'` en vite.config.js: el SW nuevo queda en
//     espera hasta que `applyUpdate()` lo active) — nunca se recarga la
//     página sola, y se pide confirmación explícita antes de hacerlo,
//     para no cortar un formulario que el usuario tenga a medio llenar.
//   - Un error de registro (navegador sin soporte, HTTPS ausente, etc.)
//     quede visible en vez de fallar en silencio.
export function usePwaUpdate() {
  const registerError = ref(null);

  const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW({
    immediate: true,
    onRegisterError(error) {
      registerError.value = error?.message || 'No se pudo registrar el Service Worker en este navegador.';
    },
  });

  async function applyUpdate() {
    const confirmed = window.confirm(
      'Hay una nueva versión de MediControl disponible. Se recargará la página para aplicarla — guarda cualquier formulario abierto antes de continuar. ¿Actualizar ahora?',
    );
    if (!confirmed) return;
    await updateServiceWorker(true);
  }

  function dismissOfflineReady() {
    offlineReady.value = false;
  }

  function dismissUpdate() {
    needRefresh.value = false;
  }

  return { offlineReady, needRefresh, registerError, applyUpdate, dismissOfflineReady, dismissUpdate };
}
