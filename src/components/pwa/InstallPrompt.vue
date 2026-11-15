<script setup>
// Instalación de la PWA (sección 11). Solo se muestra cuando el propio
// navegador disparó `beforeinstallprompt` de verdad — nunca aparenta
// ofrecer una instalación que el navegador actual no soporta, y nunca
// confirma éxito sin que el navegador lo confirme primero (`appinstalled`).
import { Download } from 'lucide-vue-next';
import { useInstallPrompt } from '../../composables/useInstallPrompt';
import { useNotificationStore } from '../../stores/notificationStore';
import BaseButton from '../ui/BaseButton.vue';

const { canInstall, isInstalled, promptInstall } = useInstallPrompt();
const notificationStore = useNotificationStore();

async function handleInstallClick() {
  const outcome = await promptInstall();
  if (outcome === 'accepted') {
    notificationStore.push({ type: 'success', message: 'Instalando MediControl…' });
  }
  // 'dismissed' (el usuario cerró el diálogo nativo) no se anuncia como
  // error: es una elección válida, no un fallo.
}
</script>

<template>
  <BaseButton
    v-if="canInstall && !isInstalled"
    variant="secondary"
    size="sm"
    aria-label="Instalar MediControl"
    @click="handleInstallClick"
  >
    <Download :size="16" aria-hidden="true" />
    <span class="install-prompt__label">Instalar</span>
  </BaseButton>
</template>
