import { onMounted, onUnmounted, ref } from 'vue';

// Instalación de la PWA (sección 11). El navegador decide por su cuenta
// si dispara `beforeinstallprompt` (criterios propios: manifest válido,
// Service Worker registrado, heurísticas de "engagement", etc.) — este
// composable solo escucha ese evento real y lo reutiliza; nunca simula
// una instalación ni afirma haber instalado algo que no confirmó el
// propio navegador con `appinstalled`.
export function useInstallPrompt() {
  const canInstall = ref(false);
  const isInstalled = ref(detectStandalone());
  let deferredPrompt = null;

  function detectStandalone() {
    return (
      window.matchMedia?.('(display-mode: standalone)').matches === true ||
      // Safari/iOS no soporta beforeinstallprompt ni display-mode de la
      // misma forma; expone esta propiedad no estándar en su lugar.
      window.navigator.standalone === true
    );
  }

  function handleBeforeInstallPrompt(event) {
    event.preventDefault(); // evita el mini-banner nativo; lo ofrecemos nosotros
    deferredPrompt = event;
    canInstall.value = true;
  }

  function handleAppInstalled() {
    isInstalled.value = true;
    canInstall.value = false;
    deferredPrompt = null;
  }

  async function promptInstall() {
    if (!deferredPrompt) return null;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    // Se haya aceptado o no, el prompt real ya se gastó: el navegador no
    // deja repetirlo con el mismo evento.
    deferredPrompt = null;
    canInstall.value = false;
    return choice.outcome; // 'accepted' | 'dismissed'
  }

  onMounted(() => {
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
  });

  onUnmounted(() => {
    window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.removeEventListener('appinstalled', handleAppInstalled);
  });

  return { canInstall, isInstalled, promptInstall };
}
