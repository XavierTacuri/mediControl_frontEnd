<script setup>
import { onUnmounted } from 'vue';
import { useDisclosure } from '../../composables/useDisclosure';
import { useAppointmentEventsStore } from '../../stores/appointmentEventsStore';
import AppSidebar from './AppSidebar.vue';
import AppHeader from './AppHeader.vue';

// Shell de la app autenticada: header + sidebar + contenido de la ruta
// activa (<router-view>). El estado de "sidebar móvil abierta" es local
// a este layout (no se comparte con nada más), por eso usa el composable
// y no un store.
const sidebar = useDisclosure(false);

// Red de seguridad (sección 11: "cerrar al desmontar el proveedor"): la
// conexión SSE ya se cierra explícitamente en authStore.logout() y en
// clinicStore.selectClinic()/reset(), pero si el usuario sale del área
// autenticada por cualquier otra vía, este layout deja de estar montado
// y esto garantiza que no quede una conexión abierta sin que nadie la
// esté usando.
onUnmounted(() => {
  useAppointmentEventsStore().disconnect();
});
</script>

<template>
  <div class="app-shell">
    <AppHeader :sidebar-open="sidebar.isOpen.value" @toggle-sidebar="sidebar.toggle" />
    <div class="app-body">
      <AppSidebar id="app-sidebar" :open="sidebar.isOpen.value" @navigate="sidebar.close" />
      <div
        v-if="sidebar.isOpen.value"
        class="app-body__scrim"
        aria-hidden="true"
        @click="sidebar.close"
      ></div>
      <main class="app-main" id="main-content">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.app-body__scrim {
  position: fixed;
  /* Debajo del header, igual que AppSidebar (ver su comentario): si
     cubriera el header también, bloquearía el propio botón de menú que
     debería poder cerrarlo. */
  top: var(--header-height);
  right: 0;
  bottom: 0;
  left: 0;
  background: rgb(15 23 42 / 0.35);
  z-index: 30;
}

@media (min-width: 768px) {
  .app-body__scrim {
    display: none;
  }
}
</style>
