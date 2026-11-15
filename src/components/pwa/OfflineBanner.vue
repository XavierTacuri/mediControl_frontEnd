<script setup>
// Experiencia offline (sección 8). Mensaje exacto pedido por la
// actividad: deja claro que pacientes/citas necesitan conexión real —
// nunca se muestran registros ni se simula un guardado offline.
import { useNetworkStatus } from '../../composables/useNetworkStatus';
import BaseAlert from '../ui/BaseAlert.vue';
import BaseButton from '../ui/BaseButton.vue';

const { isOnline } = useNetworkStatus();

function retry() {
  // La forma más honesta de "reintentar": una recarga real vuelve a
  // ejecutar authStore.bootstrap() y cualquier carga de datos desde
  // cero, en vez de fingir una reconexión que no se puede verificar
  // solo con navigator.onLine (sección 9: esa señal no garantiza que el
  // backend responda).
  window.location.reload();
}
</script>

<template>
  <div v-if="!isOnline" class="offline-banner" role="status" aria-live="assertive">
    <BaseAlert type="warning" message="Sin conexión a internet. MediControl necesita conexión para consultar pacientes y gestionar citas médicas. Comprueba tu conexión e inténtalo nuevamente.">
      <template #actions>
        <BaseButton variant="secondary" size="sm" @click="retry">Reintentar conexión</BaseButton>
      </template>
    </BaseAlert>
  </div>
</template>

<style scoped>
.offline-banner {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 70;
  padding: var(--space-3);
}
</style>
