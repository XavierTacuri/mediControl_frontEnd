<script setup>
// Vive en App.vue (fuera de cualquier layout) para que una notificación
// disparada ANTES de que haya sesión (p. ej. "no se pudo verificar tu
// sesión" durante el arranque, ver authStore.bootstrap) también se vea en
// /login, no solo dentro del área autenticada.
import { useNotificationStore } from '../../stores/notificationStore';
import BaseAlert from '../ui/BaseAlert.vue';

const notificationStore = useNotificationStore();
</script>

<template>
  <div class="notifications-tray" aria-live="polite">
    <BaseAlert
      v-for="notification in notificationStore.notifications"
      :key="notification.id"
      :type="notification.type"
      :message="notification.message"
      dismissible
      @dismiss="notificationStore.dismiss(notification.id)"
    />
  </div>
</template>

<style scoped>
.notifications-tray {
  position: fixed;
  top: var(--space-4);
  right: var(--space-4);
  left: var(--space-4);
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  max-width: 420px;
  margin-left: auto;
}

.notifications-tray:empty {
  display: none;
}
</style>
