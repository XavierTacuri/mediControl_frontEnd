import { onMounted, onUnmounted, ref } from 'vue';

// Detección de conectividad (sección 9). `navigator.onLine` es SOLO un
// indicador de si el dispositivo tiene una interfaz de red activa — un
// `true` no garantiza que el backend de MediControl esté alcanzable (una
// red Wi-Fi conectada a un router sin salida a internet, o el propio
// servidor Express caído, bastan para que sea `true` igual). Por eso este
// composable expone `isOnline` (la señal del navegador) como lo que es,
// y NO pretende saber si /api responde — esa comprobación ya existe en
// apiClient.js (cada ApiError de red, sin `.status`, es la señal real de
// "no se pudo hablar con el servidor") y en authStore.bootstrap(); este
// composable no la duplica, solo la complementa.
export function useNetworkStatus() {
  const isOnline = ref(navigator.onLine);

  function handleOnline() {
    isOnline.value = true;
  }

  function handleOffline() {
    isOnline.value = false;
  }

  onMounted(() => {
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
  });

  onUnmounted(() => {
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
  });

  return { isOnline };
}
