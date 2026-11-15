<script setup>
// Registro/actualización del Service Worker (sección 10), visible desde
// cualquier pantalla (se monta en App.vue, como NotificationsTray).
import { usePwaUpdate } from '../../composables/usePwaUpdate';
import BaseAlert from '../ui/BaseAlert.vue';
import BaseButton from '../ui/BaseButton.vue';

const { offlineReady, needRefresh, registerError, applyUpdate, dismissOfflineReady, dismissUpdate } = usePwaUpdate();
</script>

<template>
  <div class="pwa-update-prompt">
    <BaseAlert
      v-if="registerError"
      type="warning"
      :message="`No se pudo preparar el modo sin conexión: ${registerError}`"
      dismissible
      @dismiss="registerError = null"
    />
    <BaseAlert
      v-if="offlineReady"
      type="success"
      message="MediControl ya está lista para abrirse sin conexión (solo la aplicación; tus pacientes y citas siguen necesitando internet)."
      dismissible
      @dismiss="dismissOfflineReady"
    />
    <BaseAlert v-if="needRefresh" type="info" message="Hay una nueva versión de MediControl disponible." dismissible @dismiss="dismissUpdate">
      <template #actions>
        <BaseButton size="sm" @click="applyUpdate">Actualizar ahora</BaseButton>
      </template>
    </BaseAlert>
  </div>
</template>

<style scoped>
.pwa-update-prompt {
  position: fixed;
  bottom: var(--space-4);
  left: var(--space-4);
  right: var(--space-4);
  z-index: 65;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-width: 420px;
  margin-right: auto;
}

.pwa-update-prompt:empty {
  display: none;
}
</style>
